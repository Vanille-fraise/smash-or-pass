import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const isolated = process.env.DATABASE_URL === 'postgresql://research_qa@localhost/research_test';

test('SEO storage: guarded captions, leases, retries, metadata freshness and cascading cleanup', { skip: !isolated }, async () => {
    const { db } = await import('../src/db');
    const { users, lists, cards, deckSeoJobs } = await import('../src/db/schema');
    const { eq } = await import('drizzle-orm');
    const repo = await import('../src/db/repositories/deckSeo');
    const { getListByIdWithVerifiedCards, updateCardVerified } = await import('../src/db/repositories/lists');
    const { getListWithVerifiedCards } = await import('../src/lib/smashLists');
    const { deckSeoFingerprint, captionFingerprint } = await import('../src/lib/deckSeo/content');
    const id = `seo-test-${randomUUID()}`;
    const imageURL = 'https://example.test/image.webp';
    try {
        await db.insert(users).values({ id, username: 'SEO fixture' });
        await db.insert(lists).values({ id, creatorId: id, name: 'Fixture', privacy: 'public', verified: 'verified' });
        await db.insert(cards).values([
            { id, listId: id, creatorId: id, name: 'Approved', imageURL, verified: 'verified' },
            { id: `${id}-pending`, listId: id, creatorId: id, name: 'Pending', imageURL },
        ]);
        assert.equal((await getListByIdWithVerifiedCards(id))!.cards.length, 1);
        assert.equal(await updateCardVerified(id, 'verified', { imageURL: 'old.webp', description: 'Stale image' }), false);
        assert.equal(await updateCardVerified(id, 'verified', { imageURL, description: 'A fantasy character.' }), true);
        const deck = (await getListByIdWithVerifiedCards(id))!;
        assert.equal(deck.cards[0].captionFingerprint, captionFingerprint(imageURL));
        const hash = deckSeoFingerprint(deck, deck.cards);
        await repo.prepareSeoJob(id, hash);
        const lease = (await repo.acquireSeoJob(id, hash))!;
        assert.ok(lease);
        assert.equal(await repo.acquireSeoJob(id, hash), null);
        await db.update(deckSeoJobs).set({ leaseUntil: new Date(0) }).where(eq(deckSeoJobs.listId, id));
        const replacement = (await repo.acquireSeoJob(id, hash))!;
        assert.notEqual(lease.token, replacement.token);
        await repo.finishSeoJob(id, hash, lease.token);
        assert.equal((await db.select().from(deckSeoJobs).where(eq(deckSeoJobs.listId, id)))[0].leaseToken, replacement.token);
        await repo.finishSeoJob(id, hash, replacement.token, 'quota');
        for (const attempt of [2, 3]) {
            await db.update(deckSeoJobs).set({ nextAttemptAt: new Date(0) }).where(eq(deckSeoJobs.listId, id));
            const retry = (await repo.acquireSeoJob(id, hash))!;
            await repo.finishSeoJob(id, hash, retry.token, 'quota');
            assert.equal((await db.select().from(deckSeoJobs).where(eq(deckSeoJobs.listId, id)))[0].attempts, attempt);
        }
        assert.equal(await repo.acquireSeoJob(id, hash), null);
        await repo.prepareSeoJob(id, hash, true);
        const retried = (await repo.acquireSeoJob(id, hash))!;
        assert.ok(retried);
        await repo.prepareSeoJob(id, 'new hash');
        await repo.finishSeoJob(id, hash, retried.token, 'old failure');
        const changed = (await repo.acquireSeoJob(id, 'new hash'))!;
        assert.ok(changed);
        await repo.finishSeoJob(id, 'new hash', changed.token);
        const descriptions = { en: 'English fixture.', fr: 'Texte français.', es: 'Texto español.', pt: 'Texto português.' };
        await repo.saveDeckDescriptions(id, hash, descriptions);
        assert.deepEqual((await getListWithVerifiedCards(id))!.list.seoDescriptions, descriptions);
        await db.update(cards).set({ name: 'New subject' }).where(eq(cards.id, id));
        assert.equal((await getListWithVerifiedCards(id))!.list.seoDescriptions, undefined);
        assert.equal(await repo.saveImageDescription({ id, imageURL: 'old.webp' }, 'Stale'), false);
        const { runDeckSeoBatch, seoWorkerDependencies } = await import('../src/lib/deckSeo/service');
        const originalCaption = seoWorkerDependencies.caption;
        const originalGenerate = seoWorkerDependencies.generate;
        let captionCalls = 0;
        let generations = 0;
        try {
            seoWorkerDependencies.caption = async () => { captionCalls++; return 'A new character image.'; };
            seoWorkerDependencies.generate = async () => { generations++; return descriptions; };
            assert.equal((await runDeckSeoBatch({ ids: [id] }))[id], 'ready');
            assert.equal((await runDeckSeoBatch({ ids: [id] }))[id], 'cached');
            assert.equal(generations, 1);
            assert.equal(captionCalls, 0);
            await db.update(cards).set({ imageURL: 'new.webp' }).where(eq(cards.id, id));
            assert.equal((await runDeckSeoBatch({ ids: [id] }))[id], 'ready');
            assert.equal(captionCalls, 1);
            assert.equal((await runDeckSeoBatch({ ids: [id] }))[id], 'cached');
        } finally {
            seoWorkerDependencies.caption = originalCaption;
            seoWorkerDependencies.generate = originalGenerate;
        }
        await db.delete(lists).where(eq(lists.id, id));
        assert.equal((await db.select().from(deckSeoJobs).where(eq(deckSeoJobs.listId, id))).length, 0);
    } finally {
        await db.delete(lists).where(eq(lists.id, id));
        await db.delete(users).where(eq(users.id, id));
    }
});

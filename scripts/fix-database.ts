import { config } from 'dotenv';
config({ path: '.env.local' });

import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

async function fixDatabase() {
    console.log('Starting database fix...');

    // 1. Update any cards/lists with 'inappropriate' status to 'not_checked'
    console.log('Updating inappropriate statuses to not_checked...');
    await sql`UPDATE cards SET verified = 'not_checked' WHERE verified = 'inappropriate'`;
    await sql`UPDATE lists SET verified = 'not_checked' WHERE verified = 'inappropriate'`;

    // 2. Delete cards without a creatorId (since we're making it NOT NULL)
    console.log('Deleting cards without creatorId...');
    // First, we need to add the column as nullable
    try {
        await sql`ALTER TABLE cards ADD COLUMN IF NOT EXISTS creator_id TEXT REFERENCES users(id)`;
    } catch (e) {
        console.log('Column might already exist, continuing...');
    }

    // Set creatorId for existing cards using the list's creatorId
    console.log('Backfilling creatorId from list creators...');
    await sql`
        UPDATE cards c 
        SET creator_id = l.creator_id 
        FROM lists l 
        WHERE c.list_id = l.id AND c.creator_id IS NULL
    `;

    // Delete any cards that still don't have a creatorId (orphaned)
    console.log('Deleting orphaned cards...');
    await sql`DELETE FROM cards WHERE creator_id IS NULL`;

    // Now make the column NOT NULL
    console.log('Making creator_id NOT NULL...');
    await sql`ALTER TABLE cards ALTER COLUMN creator_id SET NOT NULL`;

    // 3. Add inappropriateCardPublishAttempts to users if not exists
    console.log('Adding inappropriateCardPublishAttempts to users...');
    try {
        await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS inappropriate_card_publish_attempts INTEGER NOT NULL DEFAULT 0`;
    } catch (e) {
        console.log('Column might already exist, continuing...');
    }

    // 4. Now we can safely remove 'inappropriate' from the enum
    // PostgreSQL doesn't allow removing enum values directly, so we need to:
    // - Create a new enum type
    // - Convert columns to text
    // - Drop old enum
    // - Create new enum
    // - Convert columns back
    console.log('Updating verified enum to remove inappropriate...');

    // Drop defaults first
    await sql`ALTER TABLE cards ALTER COLUMN verified DROP DEFAULT`;
    await sql`ALTER TABLE lists ALTER COLUMN verified DROP DEFAULT`;

    // Convert columns to text temporarily
    await sql`ALTER TABLE cards ALTER COLUMN verified TYPE TEXT`;
    await sql`ALTER TABLE lists ALTER COLUMN verified TYPE TEXT`;

    // Drop old enum and create new one
    await sql`DROP TYPE IF EXISTS verified_new`;
    await sql`CREATE TYPE verified_new AS ENUM ('not_checked', 'under_verification', 'verified')`;

    // Convert columns back to enum
    await sql`ALTER TABLE cards ALTER COLUMN verified TYPE verified_new USING verified::verified_new`;
    await sql`ALTER TABLE lists ALTER COLUMN verified TYPE verified_new USING verified::verified_new`;

    // Drop old enum and rename new one
    await sql`DROP TYPE verified`;
    await sql`ALTER TYPE verified_new RENAME TO verified`;

    // Restore defaults
    await sql`ALTER TABLE cards ALTER COLUMN verified SET DEFAULT 'not_checked'`;
    await sql`ALTER TABLE lists ALTER COLUMN verified SET DEFAULT 'not_checked'`;

    console.log('Database fix complete!');
    process.exit(0);
}

fixDatabase().catch(e => {
    console.error('Error:', e);
    process.exit(1);
});

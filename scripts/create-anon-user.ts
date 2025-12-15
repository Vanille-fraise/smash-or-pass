import { config } from 'dotenv';

config({ path: '.env.local' });

// Dynamic imports to ensure env vars are present
const { db } = require('../src/db/index');
const { users } = require('../src/db/schema');

async function createAnonymousUser() {
    console.log('Ensuring anonymous user exists...');
    try {
        await db.insert(users).values({
            id: "anonymous",
            username: "Anonymous User",
            email: "anonymous@smashorpass.app",
            photoURL: "",
            language: "en",
            createdAt: new Date(),
        }).onConflictDoNothing();
        console.log('Anonymous user check complete.');
    } catch (e) {
        console.error('Error creating anonymous user:', e);
    }
    process.exit(0);
}

createAnonymousUser();

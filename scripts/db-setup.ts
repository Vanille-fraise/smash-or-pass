/**
 * Database Setup Script
 * Creates all tables/enums if they don't exist, or applies schema changes if needed.
 * Safe to run on every deployment - idempotent operation.
 */
import { config } from 'dotenv';
config({ path: '.env.local' });

import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import { neon } from '@neondatabase/serverless';

async function setup() {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        console.error('DATABASE_URL is not set');
        process.exit(1);
    }

    console.log('🔧 Running database setup...');

    const sql = neon(databaseUrl);
    const db = drizzle(sql);

    try {
        await migrate(db, { migrationsFolder: './drizzle' });
        console.log('✅ Database setup complete');
    } catch (error: unknown) {
        // Handle "already exists" errors gracefully - database is already set up
        const isAlreadyExists = error instanceof Error &&
            (error.message.includes('already exists') ||
                (error.cause instanceof Error && error.cause.message.includes('already exists')));

        if (isAlreadyExists) {
            console.log('✅ Database already set up, skipping migrations');
        } else {
            console.error('❌ Database setup failed:', error);
            process.exit(1);
        }
    }
}

setup();

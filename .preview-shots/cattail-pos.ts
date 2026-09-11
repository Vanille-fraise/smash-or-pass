import { config } from "dotenv";
import { sql } from "drizzle-orm";
config({ path: ".env.local" });
async function main() {
    const { db } = await import("../src/db");
    const rows = await db.execute(sql`
        SELECT c.id, c.list_id, c.position, c.verified, l.name AS list_name
        FROM cards c JOIN lists l ON l.id = c.list_id
        WHERE c.name = 'Cattail' LIMIT 5`);
    console.log(JSON.stringify(rows.rows, null, 2));
}
main().then(() => process.exit(0));

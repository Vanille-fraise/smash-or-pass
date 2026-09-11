import { config } from "dotenv";
import { sql } from "drizzle-orm";
config({ path: ".env.local" });

async function main() {
    const { db } = await import("../src/db");
    const rows = await db.execute(sql`
        SELECT c.name, c.image_url, ci.kind, ci.width, ci.height, ci.foreground_url, ci.depth_url
        FROM cards c JOIN card_images ci ON ci.id = c.card_image_id
        WHERE c.name ILIKE 'Cattail' AND ci.status = 'ready' LIMIT 3`);
    console.log(JSON.stringify(rows.rows, null, 2));
}
main().then(() => process.exit(0));

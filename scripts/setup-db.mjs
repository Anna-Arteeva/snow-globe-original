// Creates the database table. Run once: npm run db:setup
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
await sql`
  CREATE TABLE IF NOT EXISTS generations (
    id uuid PRIMARY KEY,
    subject text NOT NULL,
    from_photo boolean NOT NULL,
    model text NOT NULL,
    prompt text NOT NULL,
    pathname text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
await sql`CREATE INDEX IF NOT EXISTS generations_created_at ON generations (created_at DESC)`;
console.log("The generations table is ready.");

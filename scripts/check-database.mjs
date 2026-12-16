// Connection check: asks the Neon database on Vercel what time it is.
// Run with: node --env-file=.env.local scripts/check-database.mjs
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const [row] = await sql`select now() as now, version() as version`;

console.log('now:', row.now.toISOString?.() ?? String(row.now));
console.log('server:', row.version.split(' on ')[0]);

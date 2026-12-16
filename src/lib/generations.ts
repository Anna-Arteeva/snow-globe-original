import { get, put } from "@vercel/blob";
import { neon } from "@neondatabase/serverless";

/** A saved picture. The image itself is in Blob; this row says where. */
export type Generation = {
  id: string;
  subject: string;
  fromPhoto: boolean;
  createdAt: string;
};

// Connects on first use, so that building doesn't need the database.
const db = () => neon(process.env.DATABASE_URL!);

export async function saveGeneration(
  picture: { png: Buffer; subject: string; fromPhoto: boolean; model: string; prompt: string },
): Promise<Generation> {
  const id = crypto.randomUUID();
  const pathname = `generations/${id}.png`;
  await put(pathname, picture.png, { access: "private", contentType: "image/png" });
  const [row] = await db()`
    INSERT INTO generations (id, subject, from_photo, model, prompt, pathname)
    VALUES (${id}, ${picture.subject}, ${picture.fromPhoto}, ${picture.model}, ${picture.prompt}, ${pathname})
    RETURNING id, subject, from_photo AS "fromPhoto", created_at AS "createdAt"`;
  return row as Generation;
}

export async function listGenerations() {
  const rows = await db()`
    SELECT id, subject, from_photo AS "fromPhoto", created_at AS "createdAt"
    FROM generations ORDER BY created_at DESC LIMIT 50`;
  return rows as Generation[];
}

/** The stored PNG, or null if there is no such picture. */
export async function readGeneration(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await db()`SELECT pathname FROM generations WHERE id = ${id}`;
  if (!row) return null;
  const result = await get(row.pathname as string, { access: "private" });
  return result?.statusCode === 200 ? result.stream : null;
}

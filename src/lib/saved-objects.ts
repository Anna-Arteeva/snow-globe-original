import { put } from "@vercel/blob";
import { neon } from "@neondatabase/serverless";

/** Every painting is kept: the picture file in Blob, its details in Postgres. */
export type SavedObject = {
  id: string;
  description: string;
  imageUrl: string;
  createdAt: string;
};

let tableReady: Promise<unknown> | null = null;

function sql() {
  return neon(process.env.DATABASE_URL!);
}

/** Creates the table the first time it is needed. */
function ensureTable() {
  tableReady ??= sql()`
    create table if not exists snow_globe_objects (
      id uuid primary key,
      description text not null,
      image_url text not null,
      created_at timestamptz not null default now()
    )
  `;
  return tableReady;
}

/** Stores a painted picture and returns where it lives. */
export async function saveObject(
  description: string,
  png: Uint8Array,
): Promise<SavedObject> {
  const id = crypto.randomUUID();
  const blob = await put(`objects/${id}.png`, new Blob([new Uint8Array(png)], { type: "image/png" }), {
    access: "public",
    contentType: "image/png",
  });

  await ensureTable();
  const db = sql();
  const [row] = await db`
    insert into snow_globe_objects (id, description, image_url)
    values (${id}, ${description}, ${blob.url})
    returning id, description, image_url, created_at
  `;
  return toSaved(row);
}

/** The most recent pictures first. */
export async function listObjects(limit = 60): Promise<SavedObject[]> {
  await ensureTable();
  const rows = await sql()`
    select id, description, image_url, created_at
    from snow_globe_objects
    order by created_at desc
    limit ${limit}
  `;
  return rows.map(toSaved);
}

function toSaved(row: Record<string, unknown>): SavedObject {
  return {
    id: String(row.id),
    description: String(row.description),
    imageUrl: String(row.image_url),
    createdAt: new Date(row.created_at as string | Date).toISOString(),
  };
}

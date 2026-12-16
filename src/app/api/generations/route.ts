import { connection } from "next/server";
import { listGenerations } from "@/lib/generations";

export async function GET() {
  await connection(); // Read the database on each request, never at build time.
  try {
    return Response.json({ generations: await listGenerations() });
  } catch (error) {
    console.error("Listing pictures failed", error);
    return Response.json({ error: "Earlier pictures couldn't be loaded." }, { status: 502 });
  }
}

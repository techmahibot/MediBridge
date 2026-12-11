import { readFile } from "node:fs/promises";
import { join } from "node:path";

const samples = ["01-standard.pdf", "02-missing-range.pdf", "03-typo.pdf"];

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name");
  if (!name || !samples.includes(name)) return new Response(null, { status: 404 });

  const pdf = await readFile(join(process.cwd(), "..", "samples", name));
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf" },
  });
}


const samples = ["01-standard.pdf", "02-missing-range.pdf", "03-typo.pdf", "04-scanned-cbc.pdf", "05-lipid-table.pdf"];

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name");
  if (!name || !samples.includes(name)) return new Response(null, { status: 404 });

  return new Response(null, { status: 307, headers: { Location: "/samples/" + name } });
}

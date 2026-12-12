
const samples = ["01-standard.pdf", "02-missing-range.pdf", "03-typo.pdf"];

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("name");
  if (!name || !samples.includes(name)) return new Response(null, { status: 404 });

  return Response.redirect(new URL("/samples/" + name, request.url), 307);
}

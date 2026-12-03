// Forwards the backend's Gemini requests to Google from Vercel's servers.
// Used when Google rejects the backend host's location ("User location is not supported").
// Only requests carrying the shared secret are forwarded, so the API key can't be misused.

export const runtime = "nodejs";
export const maxDuration = 60; // reading a prescription can take a while

const GOOGLE = "https://generativelanguage.googleapis.com";

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const secret = process.env.GEMINI_PROXY_SECRET;
  if (!secret || req.headers.get("x-pco-secret") !== secret) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const { path } = await ctx.params;
  const url = new URL(req.url);
  url.searchParams.delete("key"); // the key comes from Vercel, never from the caller

  const res = await fetch(`${GOOGLE}/${path.join("/")}${url.search}`, {
    method: req.method,
    headers: {
      "content-type": req.headers.get("content-type") ?? "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY ?? "",
    },
    body: req.method === "GET" ? undefined : await req.arrayBuffer(),
  });

  return new Response(res.body, {
    status: res.status,
    headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
  });
}

export { forward as GET, forward as POST };

// Title and cover art for a pasted Spotify link. Spotify's oEmbed endpoint is public but not
// readable from the browser (no CORS), so the showcase asks here. Only open.spotify.com links.
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") ?? "";
  if (!/^https:\/\/open\.spotify\.com\/(track|album|playlist|episode)\/[A-Za-z0-9]{22}$/.test(url)) {
    return Response.json({ error: "not a Spotify link" }, { status: 400 });
  }
  try {
    const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, { next: { revalidate: 86400 } });
    if (!r.ok) return Response.json({ error: "not found" }, { status: 404 });
    const o = (await r.json()) as { title?: string; thumbnail_url?: string };
    return Response.json({ title: o.title ?? null, thumbnail: o.thumbnail_url ?? null });
  } catch {
    return Response.json({ error: "spotify unreachable" }, { status: 502 });
  }
}

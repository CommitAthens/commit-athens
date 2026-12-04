// Public settings for the static showcase (public/showcase). Only values that are safe in a browser:
// the Spotify client id is public by design (the PKCE flow uses no secret).
export function GET() {
  return Response.json({
    spotifyClientId: process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID || process.env.SPOTIFY_CLIENT_ID || null,
  });
}

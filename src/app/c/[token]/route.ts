import { NextResponse, type NextRequest } from "next/server";
import { CLUB_COOKIE, CLUB_COOKIE_OPTIONS, getClubProfile, isTokenShape } from "@/lib/club";

export const dynamic = "force-dynamic";

/** Link pessoal do clube: valida o token, grava o cookie httpOnly e leva para /clube. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = isTokenShape(token) && (await getClubProfile(token)) !== null;

  const res = NextResponse.redirect(new URL(valid ? "/clube" : "/clube?erro=link", request.url), 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Robots-Tag", "noindex");
  if (valid) res.cookies.set(CLUB_COOKIE, token, CLUB_COOKIE_OPTIONS);
  return res;
}

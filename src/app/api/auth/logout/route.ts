import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  destroySession,
  getUserFromRequest,
  logAudit,
  verifySameOrigin,
} from "@/lib/auth";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const user = await getUserFromRequest(req);
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  await destroySession(token);
  if (user) {
    await logAudit(user.id, "AUTH_LOGOUT", `Signed out ${user.email}`);
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}

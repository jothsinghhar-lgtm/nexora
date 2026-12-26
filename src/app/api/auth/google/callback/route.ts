import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  attachSessionCookie,
  createSession,
  hashPassword,
  logAudit,
} from "@/lib/auth";

const OAUTH_STATE_COOKIE = "nexora_google_state";

function getBaseUrl(req: NextRequest): string {
  const configured = (process.env.NEXORA_PUBLIC_URL || "").trim().replace(/\/$/, "");
  if (configured) return configured;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    "localhost:3000";
  return `${proto}://${host}`;
}

function redirectWithError(baseUrl: string, code: string): NextResponse {
  const res = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(code)}`, baseUrl));
  res.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.COOKIE_SECURE === "true",
  });
  return res;
}

export async function GET(req: NextRequest) {
  const baseUrl = getBaseUrl(req);
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();

  if (!clientId || !clientSecret) {
    return redirectWithError(baseUrl, "google_not_configured");
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");
  const savedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (errorParam) {
    return redirectWithError(baseUrl, "google_cancelled");
  }
  if (!code || !state || !savedState || state !== savedState) {
    return redirectWithError(baseUrl, "google_invalid_state");
  }

  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!tokenRes.ok) {
      return redirectWithError(baseUrl, "google_token_failed");
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectWithError(baseUrl, "google_token_failed");
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(15_000),
    });

    if (!profileRes.ok) {
      return redirectWithError(baseUrl, "google_profile_failed");
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    const email = (profile.email || "").trim().toLowerCase();
    if (!email || !profile.email_verified) {
      return redirectWithError(baseUrl, "google_unverified_email");
    }

    // Link automatically by email so signing in on any device accesses the same chats/data.
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      const randomPassword = crypto.randomBytes(32).toString("base64url");
      const passwordHash = await hashPassword(randomPassword);
      user = await prisma.user.create({
        data: {
          email,
          name: (profile.name || email.split("@")[0] || "Nexora User").slice(0, 80),
          passwordHash,
          role: "USER",
          active: true,
        },
      });
      await logAudit(user.id, "auth.google_register", `Created account via Google: ${email}`);
    } else if (!user.active) {
      return redirectWithError(baseUrl, "account_disabled");
    } else {
      await logAudit(user.id, "auth.google_login", `Signed in via Google: ${email}`);
    }

    const { token, expiresAt } = await createSession(user.id);
    const res = NextResponse.redirect(new URL("/chat", baseUrl));
    res.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      secure: process.env.COOKIE_SECURE === "true",
    });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch {
    return redirectWithError(baseUrl, "google_failed");
  }
}

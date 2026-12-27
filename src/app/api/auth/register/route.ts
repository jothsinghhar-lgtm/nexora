import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import {
  attachSessionCookie,
  createSession,
  hashPassword,
  logAudit,
  verifySameOrigin,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { OWNER_EMAIL } from "@/lib/constants";
import { registerSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const config = await getRuntimeConfig();
  if (!config.allowRegistration) {
    return NextResponse.json(
      { error: "Self-registration is disabled by the administrator." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const userCount = await prisma.user.count();
  const role = email === OWNER_EMAIL || userCount === 0 ? "ADMIN" : "USER";
  const passwordHash = await hashPassword(parsed.data.password);

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash,
      role,
    },
    select: { id: true, email: true, name: true, role: true },
  });

  const { token, expiresAt } = await createSession(user.id);
  await logAudit(user.id, "AUTH_REGISTER", `Registered ${user.email} (${role})`);

  const res = NextResponse.json({ user }, { status: 201 });
  attachSessionCookie(res, token, expiresAt);
  return res;
}

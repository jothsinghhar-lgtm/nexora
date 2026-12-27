import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSession,
  logAudit,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { OWNER_EMAIL } from "@/lib/constants";
import { loginSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.active) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  let role = user.role;
  if (email === OWNER_EMAIL && role !== "ADMIN") {
    await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
    role = "ADMIN";
  }

  const { token, expiresAt } = await createSession(user.id);
  await logAudit(user.id, "AUTH_LOGIN", `Signed in as ${user.email}`);

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
    },
  });
  attachSessionCookie(res, token, expiresAt);
  return res;
}

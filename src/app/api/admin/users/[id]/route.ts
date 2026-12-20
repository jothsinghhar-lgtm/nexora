import { NextRequest, NextResponse } from "next/server";
import { logAudit, requireApiAdmin, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { adminUpdateUserSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiAdmin(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminUpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (id === auth.user.id && parsed.data.active === false) {
    return NextResponse.json(
      { error: "You cannot deactivate your own active admin account." },
      { status: 400 }
    );
  }

  if (id === auth.user.id && parsed.data.role === "USER") {
    return NextResponse.json(
      { error: "You cannot demote your own admin account." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: parsed.data,
    select: { id: true, email: true, name: true, role: true, active: true },
  });

  if (parsed.data.active === false) {
    await prisma.session.deleteMany({ where: { userId: id } });
  }

  await logAudit(auth.user.id, "ADMIN_USER_UPDATE", `Updated ${updated.email}: ${JSON.stringify(parsed.data)}`);
  return NextResponse.json({ user: updated });
}

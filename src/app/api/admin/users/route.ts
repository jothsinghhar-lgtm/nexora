import { NextRequest, NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await requireApiAdmin(req);
  if ("response" in auth) return auth.response;

  const [users, logs] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        createdAt: true,
        _count: {
          select: {
            conversations: true,
            projects: true,
            documents: true,
            videoProjects: true,
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        user: { select: { email: true } },
      },
    }),
  ]);

  return NextResponse.json({ users, logs });
}

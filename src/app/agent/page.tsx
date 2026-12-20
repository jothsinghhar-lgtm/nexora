import { redirect } from "next/navigation";
import { getRuntimeConfig } from "@/lib/ai/config";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AgentWorkspace } from "@/components/AgentWorkspace";

export const dynamic = "force-dynamic";

export default async function AgentPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [config, projects] = await Promise.all([
    getRuntimeConfig(),
    prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <AgentWorkspace
      user={user}
      projects={projects}
      defaultModel={config.defaultChatModel}
    />
  );
}

import { redirect } from "next/navigation";
import { getRuntimeConfig } from "@/lib/ai/config";
import { getCurrentUser } from "@/lib/auth";
import { BuilderWorkspace } from "@/components/BuilderWorkspace";

export const dynamic = "force-dynamic";

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const config = await getRuntimeConfig();

  return (
    <BuilderWorkspace
      user={user}
      initialProjectId={params.projectId || null}
      defaultCodeModel={config.defaultCodeModel}
    />
  );
}

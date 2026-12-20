import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { KnowledgeWorkspace } from "@/components/KnowledgeWorkspace";

export const dynamic = "force-dynamic";

export default async function KnowledgePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <KnowledgeWorkspace user={user} />;
}

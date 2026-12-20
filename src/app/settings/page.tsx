import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SettingsWorkspace } from "@/components/SettingsWorkspace";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <SettingsWorkspace user={user} />;
}

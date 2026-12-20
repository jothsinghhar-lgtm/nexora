import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig, updateRuntimeConfig } from "@/lib/ai/config";
import { logAudit, requireApiAdmin, requireApiUser, verifySameOrigin } from "@/lib/auth";
import { updateSettingsSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const config = await getRuntimeConfig();
  if (auth.user.role !== "ADMIN") {
    return NextResponse.json({
      settings: {
        defaultChatModel: config.defaultChatModel,
        defaultCodeModel: config.defaultCodeModel,
        defaultEmbedModel: config.defaultEmbedModel,
        allowRegistration: config.allowRegistration,
        demoFallbackEnabled: config.demoFallbackEnabled,
      },
    });
  }

  return NextResponse.json({ settings: config });
}

export async function PATCH(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiAdmin(req);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const updated = await updateRuntimeConfig(parsed.data);
    await logAudit(auth.user.id, "SETTINGS_UPDATE", Object.keys(parsed.data).join(", "));
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings." },
      { status: 400 }
    );
  }
}

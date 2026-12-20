import { NextResponse } from "next/server";
import { NEXORA_MODEL_PRESETS, getOpenRouterServerKey } from "@/lib/ai/nexora-cloud";

export async function GET() {
  const configured = getOpenRouterServerKey().length > 0;
  return NextResponse.json({
    configured,
    models: NEXORA_MODEL_PRESETS.map(({ id, label, subtitle }) => ({
      id,
      label,
      subtitle,
    })),
  });
}

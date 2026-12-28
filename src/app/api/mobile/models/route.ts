import { NextResponse } from "next/server";
import { NEXORA_MODEL_PRESETS } from "@/lib/ai/nexora-cloud";

export async function GET() {
  return NextResponse.json({
    configured: false,
    models: NEXORA_MODEL_PRESETS.map(({ id, label, subtitle, origin }) => ({
      id,
      label,
      subtitle,
      origin,
    })),
  });
}

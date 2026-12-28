import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Third-party AI providers (OpenRouter) have been removed. NEXORA-1 local inference is not yet deployed on this server.",
    },
    { status: 503 }
  );
}

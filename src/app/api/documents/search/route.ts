import { NextRequest, NextResponse } from "next/server";
import { searchUserDocuments } from "@/lib/ai/rag";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { ragQuerySchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ragQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const matches = await searchUserDocuments(auth.user.id, parsed.data.query, parsed.data.topK);
  return NextResponse.json({ matches });
}

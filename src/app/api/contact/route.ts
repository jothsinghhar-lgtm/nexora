import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logAudit } from "@/lib/auth";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  company: z.string().trim().min(1, "Please enter your company or organization.").max(120),
  email: z.string().trim().email("Please enter a valid business email.").max(160),
  topic: z
    .enum(["Technology partnership", "Product feedback", "Software collaboration", "Business enquiry"])
    .optional()
    .default("Business enquiry"),
  message: z
    .string()
    .trim()
    .min(10, "Please include a short message (at least 10 characters).")
    .max(2000),
  // Honeypot field — bots fill it, humans leave it blank.
  website: z.string().max(200).optional(),
});

// Simple per-IP rate limiter (5 submissions / 10 minutes).
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (entry.count >= 5) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Too many enquiries sent recently. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your form details.",
        fields: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  // Silently accept honeypot triggers without storing spam.
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  // Store summary safely in server audit log for parent/guardian-managed review.
  await logAudit(
    null,
    "CONTACT_ENQUIRY",
    `[${parsed.data.topic}] ${parsed.data.name} (${parsed.data.company}) <${parsed.data.email}>: ${parsed.data.message.slice(0, 320)}`
  );

  return NextResponse.json({
    ok: true,
    message:
      "Thank you for reaching out. Your enquiry has been logged for review through our parent/guardian-managed contact channel.",
  });
}

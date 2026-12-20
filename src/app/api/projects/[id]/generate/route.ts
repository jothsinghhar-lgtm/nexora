import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import { buildDemoGeneratedFiles } from "@/lib/ai/demo-fallback";
import { checkOllamaHealth, ollamaChatOnce } from "@/lib/ai/ollama";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { inferLanguageFromPath, normalizeProjectPath } from "@/lib/safe-path";
import { generateCodeSchema } from "@/lib/validators";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, userId: auth.user.id },
    include: { files: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = generateCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const config = await getRuntimeConfig();
  const model = parsed.data.model || config.defaultCodeModel;
  const ollama = await checkOllamaHealth(config.ollamaBaseUrl, 2000);

  let generated: { summary: string; files: Array<{ path: string; content: string }> };
  let providerSource: "ollama" | "demo";

  if (ollama.online) {
    providerSource = "ollama";
    const existingList = project.files
      .map((f) => `--- ${f.path} ---\n${f.content.slice(0, 1600)}`)
      .join("\n\n");

    const raw = await ollamaChatOnce({
      baseUrl: config.ollamaBaseUrl,
      model,
      format: "json",
      timeoutMs: 90_000,
      messages: [
        {
          role: "system",
          content:
            'You are a senior frontend engineer inside Nexora App Builder. Return ONLY valid JSON: {"summary":"...","files":[{"path":"index.html","content":"..."},{"path":"styles.css","content":"..."},{"path":"app.js","content":"..."}]}. Build clean, accessible, responsive HTML/CSS/JS without external CDN dependencies.',
        },
        {
          role: "user",
          content: `Existing project "${project.name}":\n${existingList}\n\nRequest: ${parsed.data.prompt}`,
        },
      ],
    });

    try {
      const json = JSON.parse(raw) as {
        summary?: string;
        files?: Array<{ path?: string; content?: string }>;
      };
      const files = (json.files || []).filter(
        (f): f is { path: string; content: string } =>
          typeof f.path === "string" && typeof f.content === "string"
      );
      if (files.length === 0) {
        throw new Error("Model returned no files.");
      }
      generated = {
        summary: json.summary || "Generated updated project files via Ollama.",
        files,
      };
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? `Could not parse model output: ${err.message}`
              : "Model did not return valid JSON files.",
        },
        { status: 502 }
      );
    }
  } else if (config.demoFallbackEnabled) {
    providerSource = "demo";
    generated = buildDemoGeneratedFiles(parsed.data.prompt);
  } else {
    return NextResponse.json(
      { error: "Ollama is offline and Demo Fallback Mode is disabled." },
      { status: 503 }
    );
  }

  const savedPaths: string[] = [];
  for (const file of generated.files.slice(0, 12)) {
    try {
      const safePath = normalizeProjectPath(file.path);
      await prisma.projectFile.upsert({
        where: { projectId_path: { projectId: id, path: safePath } },
        update: { content: file.content, language: inferLanguageFromPath(safePath) },
        create: {
          projectId: id,
          path: safePath,
          content: file.content,
          language: inferLanguageFromPath(safePath),
        },
      });
      savedPaths.push(safePath);
    } catch {
      // Skip unsafe generated file paths.
    }
  }

  const updatedProject = await prisma.project.update({
    where: { id },
    data: { updatedAt: new Date() },
    include: { files: { orderBy: { path: "asc" } } },
  });

  return NextResponse.json({
    providerSource,
    model,
    summary: generated.summary,
    savedPaths,
    project: updatedProject,
  });
}

import { prisma } from "../db";
import { inferLanguageFromPath, normalizeProjectPath } from "../safe-path";
import { getRuntimeConfig } from "./config";
import { buildDemoSearchResults, buildDemoStoryboard } from "./demo-fallback";
import { checkOllamaHealth, ollamaChatOnce } from "./ollama";
import { searchUserDocuments } from "./rag";
import { checkSearxngHealth, fetchAndExtractPage, searxngSearch } from "./searxng";

export interface AgentStep {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  output: unknown;
  source: "live" | "local" | "demo";
  ok: boolean;
  timestamp: string;
}

interface ParsedToolDecision {
  thought?: string;
  action:
    | "web_search"
    | "fetch_url"
    | "rag_search"
    | "list_project_files"
    | "read_project_file"
    | "write_project_file"
    | "create_video_storyboard"
    | "finish";
  input?: Record<string, unknown>;
  finalAnswer?: string;
}

const SYSTEM_INSTRUCTIONS = `You are Nexora Autonomous Agent. You solve user goals step-by-step using safe tools.
Respond with ONLY valid JSON matching one of these shapes:
{"thought":"...","action":"web_search","input":{"query":"..."}}
{"thought":"...","action":"fetch_url","input":{"url":"https://..."}}
{"thought":"...","action":"rag_search","input":{"query":"..."}}
{"thought":"...","action":"list_project_files","input":{}}
{"thought":"...","action":"read_project_file","input":{"path":"index.html"}}
{"thought":"...","action":"write_project_file","input":{"path":"notes.md","content":"..."}}
{"thought":"...","action":"create_video_storyboard","input":{"title":"...","prompt":"..."}}
{"thought":"...","action":"finish","finalAnswer":"concise markdown answer"}
Never attempt shell execution. Keep finalAnswer accurate to observed tool outputs.`;

async function executeSafeTool(params: {
  userId: string;
  projectId: string | null;
  action: ParsedToolDecision["action"];
  input: Record<string, unknown>;
  config: Awaited<ReturnType<typeof getRuntimeConfig>>;
  searxngOnline: boolean;
}): Promise<{ output: unknown; source: "live" | "local" | "demo"; ok: boolean }> {
  const { userId, projectId, action, input, config, searxngOnline } = params;

  try {
    if (action === "web_search") {
      const query = String(input.query || "").trim();
      if (!query) return { output: { error: "Missing search query." }, source: "local", ok: false };
      if (searxngOnline) {
        const results = await searxngSearch(config.searxngBaseUrl, query, 4);
        return { output: { query, results }, source: "live", ok: true };
      }
      if (config.demoFallbackEnabled) {
        return { output: { query, results: buildDemoSearchResults(query), note: "Offline demo fallback" }, source: "demo", ok: true };
      }
      return { output: { error: "SearXNG is offline and demo fallback is disabled." }, source: "local", ok: false };
    }

    if (action === "fetch_url") {
      const url = String(input.url || "").trim();
      const page = await fetchAndExtractPage(url);
      return { output: { url: page.url, title: page.title, excerpt: page.text.slice(0, 1200) }, source: "live", ok: true };
    }

    if (action === "rag_search") {
      const query = String(input.query || "").trim();
      if (!query) return { output: { error: "Missing RAG query." }, source: "local", ok: false };
      const matches = await searchUserDocuments(userId, query, 4);
      return {
        output: {
          query,
          matches: matches.map((m) => ({
            title: m.title,
            score: Number(m.score.toFixed(3)),
            mode: m.matchMode,
            excerpt: m.content.slice(0, 400),
          })),
        },
        source: "local",
        ok: true,
      };
    }

    if (action === "list_project_files") {
      if (!projectId) return { output: { error: "No project linked to this agent run." }, source: "local", ok: false };
      const project = await prisma.project.findFirst({
        where: { id: projectId, userId },
        include: { files: { select: { path: true, language: true, updatedAt: true } } },
      });
      if (!project) return { output: { error: "Project not found." }, source: "local", ok: false };
      return { output: { projectName: project.name, files: project.files }, source: "local", ok: true };
    }

    if (action === "read_project_file") {
      if (!projectId) return { output: { error: "No project linked to this agent run." }, source: "local", ok: false };
      const safePath = normalizeProjectPath(String(input.path || ""));
      const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
      if (!project) return { output: { error: "Project not found." }, source: "local", ok: false };
      const file = await prisma.projectFile.findUnique({
        where: { projectId_path: { projectId, path: safePath } },
      });
      if (!file) return { output: { error: `File not found: ${safePath}` }, source: "local", ok: false };
      return { output: { path: file.path, content: file.content.slice(0, 3000) }, source: "local", ok: true };
    }

    if (action === "write_project_file") {
      if (!projectId) return { output: { error: "No project linked to this agent run." }, source: "local", ok: false };
      const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
      if (!project) return { output: { error: "Project not found." }, source: "local", ok: false };
      const safePath = normalizeProjectPath(String(input.path || ""));
      const content = String(input.content || "").slice(0, 80_000);
      const saved = await prisma.projectFile.upsert({
        where: { projectId_path: { projectId, path: safePath } },
        update: { content, language: inferLanguageFromPath(safePath) },
        create: { projectId, path: safePath, content, language: inferLanguageFromPath(safePath) },
      });
      await prisma.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
      return { output: { savedPath: saved.path, bytes: content.length }, source: "local", ok: true };
    }

    if (action === "create_video_storyboard") {
      const title = String(input.title || "Agent Storyboard").trim().slice(0, 100);
      const prompt = String(input.prompt || title).trim().slice(0, 1000);
      const scenes = buildDemoStoryboard(title, prompt);
      const video = await prisma.videoProject.create({
        data: {
          userId,
          title,
          prompt,
          aspectRatio: "16:9",
          voiceEnabled: true,
          status: "DRAFT",
          scenes: {
            create: scenes,
          },
        },
      });
      return { output: { videoProjectId: video.id, title: video.title, sceneCount: scenes.length }, source: "local", ok: true };
    }

    return { output: { error: `Unknown tool action: ${action}` }, source: "local", ok: false };
  } catch (err) {
    return {
      output: { error: err instanceof Error ? err.message : "Tool execution failed." },
      source: "local",
      ok: false,
    };
  }
}

export async function runAutonomousAgent(params: {
  userId: string;
  goal: string;
  projectId?: string | null;
  model?: string;
  maxSteps?: number;
}) {
  const config = await getRuntimeConfig();
  const maxSteps = Math.max(1, Math.min(6, params.maxSteps ?? 4));
  const selectedModel = params.model || config.defaultChatModel;
  const projectId = params.projectId || null;

  const [ollamaHealth, searxngHealth] = await Promise.all([
    checkOllamaHealth(config.ollamaBaseUrl, 2000),
    checkSearxngHealth(config.searxngBaseUrl, 2000),
  ]);

  const useLiveOllama = ollamaHealth.online;
  const providerSource: "ollama" | "demo" = useLiveOllama ? "ollama" : "demo";

  const runRecord = await prisma.agentRun.create({
    data: {
      userId: params.userId,
      projectId,
      goal: params.goal,
      status: "RUNNING",
      providerSource,
      stepsJson: "[]",
    },
  });

  if (!useLiveOllama && !config.demoFallbackEnabled) {
    return prisma.agentRun.update({
      where: { id: runRecord.id },
      data: {
        status: "FAILED",
        errorMessage: "Ollama is offline and offline demo fallback is disabled in Settings.",
      },
    });
  }

  const steps: AgentStep[] = [];
  let finalAnswer = "";

  try {
    if (useLiveOllama) {
      const history: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: SYSTEM_INSTRUCTIONS },
        {
          role: "user",
          content: `Goal: ${params.goal}\nLinked projectId: ${projectId ?? "none"}\nAvailable steps remaining: ${maxSteps}`,
        },
      ];

      for (let i = 1; i <= maxSteps; i++) {
        const raw = await ollamaChatOnce({
          baseUrl: config.ollamaBaseUrl,
          model: selectedModel,
          messages: history,
          format: "json",
          timeoutMs: 45_000,
        });

        let decision: ParsedToolDecision;
        try {
          decision = JSON.parse(raw) as ParsedToolDecision;
        } catch {
          finalAnswer = raw;
          break;
        }

        if (decision.action === "finish") {
          finalAnswer = decision.finalAnswer || decision.thought || "Completed.";
          break;
        }

        const result = await executeSafeTool({
          userId: params.userId,
          projectId,
          action: decision.action,
          input: decision.input || {},
          config,
          searxngOnline: searxngHealth.online,
        });

        steps.push({
          step: i,
          tool: decision.action,
          input: decision.input || {},
          output: result.output,
          source: result.source,
          ok: result.ok,
          timestamp: new Date().toISOString(),
        });

        history.push({ role: "assistant", content: raw });
        history.push({
          role: "user",
          content: `Tool "${decision.action}" returned: ${JSON.stringify(result.output).slice(0, 3500)}\nSteps left: ${maxSteps - i}`,
        });
      }

      if (!finalAnswer) {
        finalAnswer = `Completed ${steps.length} autonomous tool step(s) toward: "${params.goal}". Review the trace above for exact outputs.`;
      }
    } else {
      // Deterministic labeled offline workflow executing REAL local RAG / workspace / storyboard tools.
      const step1 = await executeSafeTool({
        userId: params.userId,
        projectId,
        action: "rag_search",
        input: { query: params.goal },
        config,
        searxngOnline: searxngHealth.online,
      });
      steps.push({
        step: 1,
        tool: "rag_search",
        input: { query: params.goal },
        output: step1.output,
        source: step1.source,
        ok: step1.ok,
        timestamp: new Date().toISOString(),
      });

      const step2 = await executeSafeTool({
        userId: params.userId,
        projectId,
        action: "web_search",
        input: { query: params.goal },
        config,
        searxngOnline: searxngHealth.online,
      });
      steps.push({
        step: 2,
        tool: "web_search",
        input: { query: params.goal },
        output: step2.output,
        source: step2.source,
        ok: step2.ok,
        timestamp: new Date().toISOString(),
      });

      let stepCount = 2;
      if (projectId) {
        stepCount += 1;
        const planContent = `# Agent Plan\n\nGoal: ${params.goal}\n\nGenerated in **Nexora Offline Demo Mode** (${new Date().toISOString()}).\n\n## Recommended Next Steps\n- Connect Ollama (${selectedModel}) in Settings for live autonomous planning.\n- Review matching Knowledge Base documents and refine index.html / app.js.\n`;
        const stepWrite = await executeSafeTool({
          userId: params.userId,
          projectId,
          action: "write_project_file",
          input: { path: "agent-plan.md", content: planContent },
          config,
          searxngOnline: searxngHealth.online,
        });
        steps.push({
          step: stepCount,
          tool: "write_project_file",
          input: { path: "agent-plan.md", bytes: planContent.length },
          output: stepWrite.output,
          source: stepWrite.source,
          ok: stepWrite.ok,
          timestamp: new Date().toISOString(),
        });
      }

      if (params.goal.toLowerCase().includes("video") || params.goal.toLowerCase().includes("storyboard")) {
        stepCount += 1;
        const stepVideo = await executeSafeTool({
          userId: params.userId,
          projectId,
          action: "create_video_storyboard",
          input: { title: params.goal.slice(0, 60), prompt: params.goal },
          config,
          searxngOnline: searxngHealth.online,
        });
        steps.push({
          step: stepCount,
          tool: "create_video_storyboard",
          input: { title: params.goal.slice(0, 60) },
          output: stepVideo.output,
          source: stepVideo.source,
          ok: stepVideo.ok,
          timestamp: new Date().toISOString(),
        });
      }

      finalAnswer =
        `> **Offline Demo Mode** — Ollama is currently offline, so Nexora executed a deterministic tool sequence using real local database/RAG/workspace tools (and ${searxngHealth.online ? "live SearXNG" : "labeled offline demo search"}).\n\n` +
        `Executed **${steps.length} safe tool step(s)** for: **${params.goal}**.\n` +
        (projectId
          ? "\nSaved **`agent-plan.md`** into your linked App Builder project — open **Builder** to view it."
          : "\nTip: Link an App Builder project next time to let the agent inspect and write project files automatically.");
    }

    return await prisma.agentRun.update({
      where: { id: runRecord.id },
      data: {
        status: "COMPLETED",
        stepsJson: JSON.stringify(steps),
        finalAnswer,
      },
    });
  } catch (err) {
    return await prisma.agentRun.update({
      where: { id: runRecord.id },
      data: {
        status: "FAILED",
        stepsJson: JSON.stringify(steps),
        errorMessage: err instanceof Error ? err.message : "Agent run failed.",
      },
    });
  }
}

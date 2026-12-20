import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  checkOllamaHealth,
  ollamaChatOnce,
  ollamaChatStream,
  ollamaEmbedText,
} from "../src/lib/ai/ollama";
import { checkSearxngHealth, searxngSearch } from "../src/lib/ai/searxng";

test("Ollama and SearXNG clients interoperate with HTTP API contracts", async () => {
  const server = http.createServer((req, res) => {
    const url = req.url || "";
    if (url === "/api/tags") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ models: [{ name: "llama3.2:latest", size: 12345 }] }));
      return;
    }
    if (url === "/api/embeddings") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ embedding: [0.1, 0.2, 0.9] }));
      return;
    }
    if (url === "/api/chat") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        const parsed = JSON.parse(body) as { stream?: boolean };
        if (parsed.stream) {
          res.writeHead(200, { "Content-Type": "application/x-ndjson" });
          res.write(JSON.stringify({ message: { content: "Hello " }, done: false }) + "\n");
          res.write(JSON.stringify({ message: { content: "Nexora!" }, done: true }) + "\n");
          res.end();
        } else {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: { content: '{"ok":true}' } }));
        }
      });
      return;
    }
    if (url.startsWith("/search?")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          results: [
            {
              title: "Nexora Docs",
              url: "https://example.org/docs",
              content: "Self-hosted AI studio docs.",
              engine: "brave",
            },
          ],
        })
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const oHealth = await checkOllamaHealth(baseUrl);
    assert.equal(oHealth.online, true);
    assert.equal(oHealth.models[0]?.name, "llama3.2:latest");

    const once = await ollamaChatOnce({
      baseUrl,
      model: "llama3.2:latest",
      messages: [{ role: "user", content: "ping" }],
      format: "json",
    });
    assert.equal(once, '{"ok":true}');

    let streamed = "";
    for await (const chunk of ollamaChatStream({
      baseUrl,
      model: "llama3.2:latest",
      messages: [{ role: "user", content: "hi" }],
    })) {
      streamed += chunk;
    }
    assert.equal(streamed, "Hello Nexora!");

    const vec = await ollamaEmbedText({
      baseUrl,
      model: "nomic-embed-text:latest",
      text: "nexora",
    });
    assert.deepEqual(vec, [0.1, 0.2, 0.9]);

    const sHealth = await checkSearxngHealth(baseUrl);
    assert.equal(sHealth.online, true);

    const results = await searxngSearch(baseUrl, "nexora");
    assert.equal(results.length, 1);
    assert.equal(results[0].title, "Nexora Docs");
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

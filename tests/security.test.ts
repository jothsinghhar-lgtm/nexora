import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProjectPath, inferLanguageFromPath } from "../src/lib/safe-path";
import { assertSafeFetchUrl, isPrivateIp, validateServiceBaseUrl } from "../src/lib/ssrf";

test("normalizeProjectPath allows valid relative paths", () => {
  assert.equal(normalizeProjectPath("index.html"), "index.html");
  assert.equal(normalizeProjectPath("src/app.js"), "src/app.js");
  assert.equal(inferLanguageFromPath("src/styles.css"), "css");
  assert.equal(inferLanguageFromPath("src/app.ts"), "typescript");
});

test("normalizeProjectPath rejects traversal and unsafe segments", () => {
  assert.throws(() => normalizeProjectPath("../secret.txt"));
  assert.throws(() => normalizeProjectPath("/etc/passwd"));
  assert.throws(() => normalizeProjectPath("src/../../evil.js"));
  assert.throws(() => normalizeProjectPath(".git/config"));
  assert.throws(() => normalizeProjectPath("node_modules/pkg/index.js"));
  assert.throws(() => normalizeProjectPath("bad\0name.js"));
  assert.throws(() => normalizeProjectPath("space name.js"));
});

test("isPrivateIp identifies private, loopback, and link-local addresses", () => {
  assert.equal(isPrivateIp("127.0.0.1"), true);
  assert.equal(isPrivateIp("10.0.0.5"), true);
  assert.equal(isPrivateIp("172.16.0.1"), true);
  assert.equal(isPrivateIp("192.168.1.42"), true);
  assert.equal(isPrivateIp("169.254.169.254"), true);
  assert.equal(isPrivateIp("::1"), true);
  assert.equal(isPrivateIp("fe80::1"), true);
  assert.equal(isPrivateIp("::ffff:127.0.0.1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.equal(isPrivateIp("1.1.1.1"), false);
});

test("assertSafeFetchUrl blocks unsafe schemes, credentials, and loopback hosts", async () => {
  await assert.rejects(() => assertSafeFetchUrl("file:///etc/passwd"));
  await assert.rejects(() => assertSafeFetchUrl("javascript:alert(1)"));
  await assert.rejects(() => assertSafeFetchUrl("http://user:pass@example.com"));
  await assert.rejects(() => assertSafeFetchUrl("http://localhost:3000/api/health"));
  await assert.rejects(() => assertSafeFetchUrl("http://127.0.0.1:11434/api/tags"));
  await assert.rejects(() => assertSafeFetchUrl("http://169.254.169.254/latest/meta-data/"));
  await assert.rejects(() => assertSafeFetchUrl("http://nexora.internal/secret"));
});

test("validateServiceBaseUrl allows local Docker/LAN HTTP URLs and blocks invalid schemes", () => {
  assert.equal(validateServiceBaseUrl("http://localhost:11434/"), "http://localhost:11434");
  assert.equal(validateServiceBaseUrl("http://ollama:11434"), "http://ollama:11434");
  assert.throws(() => validateServiceBaseUrl("file:///tmp/socket"));
  assert.throws(() => validateServiceBaseUrl("http://admin:pass@localhost:11434"));
});

export interface TemplateFile {
  path: string;
  content: string;
  language: string;
}

export function getProjectTemplate(
  template: "blank" | "landing" | "dashboard" | "todo",
  projectName: string
): TemplateFile[] {
  const safeName = projectName.replace(/[<>&"']/g, "") || "Nexora App";

  if (template === "blank") {
    return [
      {
        path: "index.html",
        language: "html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="container">
    <h1>${safeName}</h1>
    <p>Start editing files on the left or ask Nexora AI to build features.</p>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        language: "css",
        content: `body {
  margin: 0;
  font-family: Inter, system-ui, sans-serif;
  background: #0b0f17;
  color: #f1f5f9;
  min-height: 100vh;
  display: grid;
  place-items: center;
}
.container { text-align: center; padding: 2rem; }
h1 { margin-bottom: 0.5rem; letter-spacing: -0.02em; }
p { color: #94a3b8; }
`,
      },
      {
        path: "app.js",
        language: "javascript",
        content: `console.log("${safeName} loaded inside Nexora sandbox");\n`,
      },
    ];
  }

  if (template === "dashboard") {
    return [
      {
        path: "index.html",
        language: "html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName} — Metrics</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="layout">
    <header>
      <div>
        <h1>${safeName}</h1>
        <p class="sub">Interactive local telemetry overview</p>
      </div>
      <select id="range-select" aria-label="Time range">
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
      </select>
    </header>
    <section class="kpis" id="kpi-grid"></section>
    <section class="chart-card">
      <h2>Daily Throughput</h2>
      <div class="bars" id="bar-chart"></div>
    </section>
  </div>
  <script src="app.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        language: "css",
        content: `* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #090d16; color: #f1f5f9; }
.layout { max-width: 960px; margin: 0 auto; padding: 32px 20px; }
header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
h1 { margin: 0; font-size: 24px; letter-spacing: -0.02em; }
.sub { margin: 4px 0 0; color: #94a3b8; font-size: 13px; }
select { background: #111827; color: #f1f5f9; border: 1px solid #1f2937; border-radius: 8px; padding: 8px 12px; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
.kpi { background: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 16px; }
.kpi .label { font-size: 12px; color: #94a3b8; }
.kpi .val { font-size: 26px; font-weight: 700; margin-top: 6px; color: #22d3ee; }
.chart-card { background: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 20px; }
.chart-card h2 { font-size: 14px; margin: 0 0 18px; color: #cbd5e1; }
.bars { display: flex; align-items: flex-end; gap: 10px; height: 180px; }
.bar-wrap { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
.bar { width: 100%; background: #06b6d4; border-radius: 6px 6px 2px 2px; transition: height 240ms ease; }
.bar-label { font-size: 11px; color: #64748b; }
`,
      },
      {
        path: "app.js",
        language: "javascript",
        content: `const datasets = {
  "7": {
    kpis: [
      { label: "Total Requests", val: "14,280" },
      { label: "Avg Latency", val: "184 ms" },
      { label: "Success Rate", val: "99.4%" },
      { label: "Videos Rendered", val: "42" },
    ],
    bars: [
      { label: "Mon", value: 48 }, { label: "Tue", value: 66 },
      { label: "Wed", value: 54 }, { label: "Thu", value: 82 },
      { label: "Fri", value: 91 }, { label: "Sat", value: 62 },
      { label: "Sun", value: 74 },
    ],
  },
  "30": {
    kpis: [
      { label: "Total Requests", val: "62,940" },
      { label: "Avg Latency", val: "196 ms" },
      { label: "Success Rate", val: "99.1%" },
      { label: "Videos Rendered", val: "189" },
    ],
    bars: [
      { label: "W1", value: 60 }, { label: "W2", value: 76 },
      { label: "W3", value: 84 }, { label: "W4", value: 95 },
    ],
  },
};

function render(range) {
  const data = datasets[range];
  const grid = document.getElementById("kpi-grid");
  const chart = document.getElementById("bar-chart");
  grid.innerHTML = data.kpis.map(k => '<div class="kpi"><div class="label">' + k.label + '</div><div class="val">' + k.val + '</div></div>').join("");
  chart.innerHTML = data.bars.map(b => '<div class="bar-wrap"><div class="bar" style="height:' + b.value + '%"></div><span class="bar-label">' + b.label + '</span></div>').join("");
}

document.getElementById("range-select").addEventListener("change", (e) => render(e.target.value));
render("7");
`,
      },
    ];
  }

  return [
    {
      path: "index.html",
      language: "html",
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="page">
    <nav class="nav">
      <span class="logo">${safeName}</span>
      <button id="theme-btn" class="ghost-btn">Toggle Surface</button>
    </nav>
    <section class="hero">
      <h1>Build faster on your own hardware.</h1>
      <p>A clean starter project running live inside Nexora's isolated preview sandbox. Edit any file or prompt the AI generator to transform it.</p>
      <div class="actions">
        <button id="count-btn" class="primary-btn">Interactive Counter: 0</button>
        <button id="reset-btn" class="ghost-btn">Reset</button>
      </div>
    </section>
    <section class="cards">
      <article><h3>Multi-file Editing</h3><p>Manage HTML, CSS, and JavaScript modules cleanly inside SQLite.</p></article>
      <article><h3>Sandboxed Preview</h3><p>Code renders in an isolated iframe with zero access to host cookies.</p></article>
      <article><h3>ZIP Export</h3><p>Download your finished app as a portable static bundle anytime.</p></article>
    </section>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
    },
    {
      path: "styles.css",
      language: "css",
      content: `:root {
  --bg: #080c14;
  --surface: #111827;
  --border: #1e293b;
  --text: #f8fafc;
  --muted: #94a3b8;
  --accent: #06b6d4;
}
body.light {
  --bg: #f8fafc;
  --surface: #ffffff;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #475569;
  --accent: #0891b2;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, system-ui, sans-serif; background: var(--bg); color: var(--text); transition: background 200ms, color 200ms; }
.page { max-width: 920px; margin: 0 auto; padding: 28px 20px 60px; }
.nav { display: flex; justify-content: space-between; align-items: center; margin-bottom: 56px; }
.logo { font-weight: 700; letter-spacing: -0.02em; }
.hero h1 { font-size: clamp(28px, 5vw, 48px); letter-spacing: -0.03em; max-width: 680px; margin: 0 0 14px; line-height: 1.1; }
.hero p { color: var(--muted); max-width: 560px; line-height: 1.6; margin: 0 0 24px; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; }
button { font-family: inherit; font-size: 14px; padding: 10px 18px; border-radius: 10px; cursor: pointer; }
.primary-btn { background: var(--accent); color: #041016; font-weight: 600; border: none; }
.ghost-btn { background: transparent; color: var(--text); border: 1px solid var(--border); }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 48px; }
article { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px; }
article h3 { margin: 0 0 8px; font-size: 15px; }
article p { margin: 0; font-size: 13px; color: var(--muted); line-height: 1.5; }
`,
    },
    {
      path: "app.js",
      language: "javascript",
      content: `let count = 0;
const countBtn = document.getElementById("count-btn");
const resetBtn = document.getElementById("reset-btn");
const themeBtn = document.getElementById("theme-btn");

countBtn.addEventListener("click", () => {
  count += 1;
  countBtn.textContent = "Interactive Counter: " + count;
});

resetBtn.addEventListener("click", () => {
  count = 0;
  countBtn.textContent = "Interactive Counter: 0";
});

themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("light");
});
`,
    },
  ];
}

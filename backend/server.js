const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { refineScreenplayYaml, repairScreenplayYaml, runAgentPipeline } = require("./agentPipeline");

const rootDir = path.resolve(__dirname, "..");
loadEnvFile(path.join(rootDir, ".env"));

const port = Number(process.env.PORT || 3000);
const apiBaseUrl = process.env.AI_API_BASE_URL || "https://api.openai.com/v1";
const model = process.env.AI_MODEL || "gpt-4o-mini";
const requestTimeoutMs = Number(process.env.AI_TIMEOUT_MS || 120000);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        model,
        api_base_url: apiBaseUrl,
        ai_configured: Boolean(process.env.AI_API_KEY),
        timeout_ms: requestTimeoutMs,
      });
      return;
    }

    if (req.method === "POST" && req.url === "/api/generate-script") {
      await handleGenerateScript(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/repair-yaml") {
      await handleRepairYaml(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/refine-script") {
      await handleRefineScript(req, res);
      return;
    }

    if (req.method === "GET") {
      serveStatic(req, res);
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, () => {
  console.log(`AI Novel Script Tool running at http://localhost:${port}`);
});

async function handleGenerateScript(req, res) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    sendJson(res, 500, { error: "Missing AI_API_KEY" });
    return;
  }

  const body = await readJson(req);
  const chapters = Array.isArray(body.chapters) ? body.chapters : [];
  const options = normalizeOptions(body.options);
  if (chapters.length < 3) {
    sendJson(res, 400, { error: "At least 3 chapters are required" });
    return;
  }

  const { screenplay, trace } = await runAgentPipeline({
    chapters,
    apiKey,
    apiBaseUrl,
    model,
    requestTimeoutMs,
    options,
  });

  validateScreenplay(screenplay);
  sendJson(res, 200, { screenplay, agent_trace: trace });
}

function normalizeOptions(options) {
  const input = options && typeof options === "object" ? options : {};
  const allowedStyles = new Set(["short_drama", "film", "stage_play", "audio_drama"]);
  return {
    style: allowedStyles.has(input.style) ? input.style : "short_drama",
    revision_goal: typeof input.revision_goal === "string" ? input.revision_goal.slice(0, 500) : "",
  };
}

async function handleRepairYaml(req, res) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    sendJson(res, 500, { error: "Missing AI_API_KEY" });
    return;
  }

  const body = await readJson(req);
  const yaml = typeof body.yaml === "string" ? body.yaml : "";
  const issues = Array.isArray(body.issues) ? body.issues : [];
  if (!yaml.trim()) {
    sendJson(res, 400, { error: "YAML content is required" });
    return;
  }

  const { screenplay, trace } = await repairScreenplayYaml({
    yaml,
    issues,
    apiKey,
    apiBaseUrl,
    model,
    requestTimeoutMs,
  });

  validateScreenplay(screenplay);
  sendJson(res, 200, { screenplay, agent_trace: trace });
}

async function handleRefineScript(req, res) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    sendJson(res, 500, { error: "Missing AI_API_KEY" });
    return;
  }

  const body = await readJson(req);
  const yaml = typeof body.yaml === "string" ? body.yaml : "";
  const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, 800) : "";
  const options = normalizeOptions(body.options);

  if (!yaml.trim()) {
    sendJson(res, 400, { error: "YAML content is required" });
    return;
  }

  if (!instruction) {
    sendJson(res, 400, { error: "Refinement instruction is required" });
    return;
  }

  const { screenplay, trace } = await refineScreenplayYaml({
    yaml,
    instruction,
    options,
    apiKey,
    apiBaseUrl,
    model,
    requestTimeoutMs,
  });

  validateScreenplay(screenplay);
  sendJson(res, 200, { screenplay, agent_trace: trace });
}

function validateScreenplay(screenplay) {
  if (!screenplay || typeof screenplay !== "object") {
    throw new Error("Model output is not an object");
  }
  if (!Array.isArray(screenplay.characters)) {
    throw new Error("Model output missing characters");
  }
  if (!Array.isArray(screenplay.script) || screenplay.script.length === 0) {
    throw new Error("Model output missing script scenes");
  }
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const safePath = urlPath === "/" ? "/index.html" : urlPath;
  const filePath = path.normalize(path.join(rootDir, safePath));

  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(data);
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Request body is too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return;

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    const value = rawValue.replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  });
}

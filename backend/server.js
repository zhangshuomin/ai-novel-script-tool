const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { repairScreenplayYaml, runAgentPipeline } = require("./agentPipeline");

const rootDir = path.resolve(__dirname, "..");
const port = Number(process.env.PORT || 3000);
const apiBaseUrl = process.env.AI_API_BASE_URL || "https://api.openai.com/v1";
const model = process.env.AI_MODEL || "gpt-4o-mini";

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
    if (req.method === "POST" && req.url === "/api/generate-script") {
      await handleGenerateScript(req, res);
      return;
    }

    if (req.method === "POST" && req.url === "/api/repair-yaml") {
      await handleRepairYaml(req, res);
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
  });

  validateScreenplay(screenplay);
  sendJson(res, 200, { screenplay, agent_trace: trace });
}

async function callModel(apiKey, chapters) {
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "You convert Chinese novel chapters into structured screenplay JSON. Return only valid JSON and do not wrap it in markdown.",
        },
        {
          role: "user",
          content: buildPrompt(chapters),
        },
      ],
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error?.message || "Model request failed");
  }

  return payload.choices?.[0]?.message?.content || "";
}

function buildPrompt(chapters) {
  return `请把下面 3 个以上小说章节改编为结构化剧本 JSON。

必须返回如下 JSON 结构：
{
  "title": "string",
  "source": {
    "chapter_count": number,
    "chapters": [{"index": number, "title": "string", "summary": "string"}]
  },
  "quality_report": {
    "ready": true,
    "checks": [{"name": "string", "pass": true}]
  },
  "characters": [
    {"id": "char_001", "name": "string", "role": "protagonist|supporting|antagonist|minor", "description": "string"}
  ],
  "script": [
    {
      "scene_id": "scene_001",
      "chapter_index": number,
      "title": "string",
      "location": "string",
      "time": "string",
      "summary": "string",
      "characters": ["string"],
      "beats": [
        {"type": "action|dialogue|narration", "character": "string", "content": "string"}
      ]
    }
  ]
}

改编要求：
- 每章至少生成一个 scene。
- 对白要更像剧本台词，不要照搬长段小说叙述。
- action 描述人物动作、场景调度和视觉信息。
- dialogue 必须包含 character。
- 不要输出解释，只输出 JSON。

小说章节：
${chapters
  .map((chapter) => `第 ${chapter.index} 章：${chapter.title}\n${chapter.content}`)
  .join("\n\n")}`;
}

function parseModelJson(content) {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "");
  return JSON.parse(trimmed);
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

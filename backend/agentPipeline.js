const SCRIPT_SCHEMA = {
  title: "string",
  source: {
    chapter_count: "number",
    chapters: [{ index: "number", title: "string", summary: "string" }],
  },
  quality_report: {
    ready: "boolean",
    checks: [{ name: "string", pass: "boolean" }],
  },
  characters: [{ id: "string", name: "string", role: "string", description: "string" }],
  script: [
    {
      scene_id: "string",
      chapter_index: "number",
      title: "string",
      location: "string",
      time: "string",
      summary: "string",
      characters: ["string"],
      beats: [{ type: "action|dialogue|narration", character: "string", content: "string" }],
    },
  ],
};

async function runAgentPipeline({ chapters, apiKey, apiBaseUrl, model, requestTimeoutMs = 120000, options = {} }) {
  const trace = [];
  const callAgent = createAgentCaller({ apiKey, apiBaseUrl, model, requestTimeoutMs, trace });
  const preferences = normalizePreferences(options);

  const chapterAnalysis = await callAgent({
    name: "Chapter Analyst",
    goal: "分析章节摘要、关键事件、冲突和可改编重点",
    temperature: 0.2,
    prompt: buildChapterAnalysisPrompt(chapters),
  });

  const characterDesign = await callAgent({
    name: "Character Designer",
    goal: "提取人物、关系、动机和剧本中的人物定位",
    temperature: 0.3,
    prompt: buildCharacterPrompt(chapters, chapterAnalysis),
  });

  const scenePlan = await callAgent({
    name: "Scene Planner",
    goal: "把小说章节规划为剧本场景",
    temperature: 0.3,
    prompt: buildScenePlanPrompt(chapters, chapterAnalysis, characterDesign, preferences),
  });

  const screenplay = await callAgent({
    name: "Script Writer",
    goal: "根据分析、人物和场景规划生成最终剧本 JSON",
    temperature: 0.45,
    prompt: buildScriptPrompt(chapters, chapterAnalysis, characterDesign, scenePlan, preferences),
  });

  const review = await callAgent({
    name: "Schema Reviewer",
    goal: "审查剧本 JSON 是否符合 YAML Schema，并给出修复建议",
    temperature: 0.1,
    prompt: buildReviewPrompt(screenplay),
  });

  const repaired = applyReviewerFallback(screenplay, review, chapters);
  return {
    screenplay: repaired,
    trace,
  };
}

async function repairScreenplayYaml({ yaml, issues, apiKey, apiBaseUrl, model, requestTimeoutMs = 120000 }) {
  const trace = [];
  const callAgent = createAgentCaller({ apiKey, apiBaseUrl, model, requestTimeoutMs, trace });
  const screenplay = await callAgent({
    name: "Schema Repair Agent",
    goal: "根据 YAML Schema 修复用户编辑后的剧本 YAML",
    temperature: 0.2,
    prompt: buildRepairPrompt(yaml, issues),
  });

  const review = await callAgent({
    name: "Schema Reviewer",
    goal: "复查修复后的剧本 JSON 是否符合 YAML Schema",
    temperature: 0.1,
    prompt: buildReviewPrompt(screenplay),
  });

  const repaired = applyRepairFallback(screenplay, review);
  return { screenplay: repaired, trace };
}

async function refineScreenplayYaml({ yaml, instruction, options = {}, apiKey, apiBaseUrl, model, requestTimeoutMs = 120000 }) {
  const trace = [];
  const callAgent = createAgentCaller({ apiKey, apiBaseUrl, model, requestTimeoutMs, trace });
  const preferences = normalizePreferences(options);

  const screenplay = await callAgent({
    name: "Script Refinement Agent",
    goal: "根据用户意见改写已有剧本，同时保持 YAML Schema 结构稳定",
    temperature: 0.35,
    prompt: buildRefinePrompt(yaml, instruction, preferences),
  });

  const review = await callAgent({
    name: "Schema Reviewer",
    goal: "复查二次润色后的剧本 JSON 是否符合 YAML Schema",
    temperature: 0.1,
    prompt: buildReviewPrompt(screenplay),
  });

  const refined = applyRepairFallback(screenplay, review);
  return { screenplay: refined, trace };
}

function createAgentCaller({ apiKey, apiBaseUrl, model, requestTimeoutMs, trace }) {
  return async function callAgent({ name, goal, prompt, temperature }) {
    const startedAt = Date.now();
    const content = await requestJson({
      apiKey,
      apiBaseUrl,
      model,
      requestTimeoutMs,
      temperature,
      system: `你是 ${name}。${goal}。只返回 JSON，不要输出 Markdown。`,
      user: prompt,
    });
    const parsed = parseModelJson(content);

    trace.push({
      agent: name,
      goal,
      status: "completed",
      duration_ms: Date.now() - startedAt,
      summary: summarizeAgentOutput(parsed),
    });

    return parsed;
  };
}

async function requestJson({ apiKey, apiBaseUrl, model, requestTimeoutMs, temperature, system, user }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });

    const payload = await readModelResponse(response);
    if (!response.ok) {
      throw new Error(payload.error?.message || payload.message || "Model request failed");
    }

    return payload.choices?.[0]?.message?.content || "";
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`Model request timed out after ${requestTimeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function readModelResponse(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 300) };
  }
}

function buildChapterAnalysisPrompt(chapters) {
  return `请分析下面小说章节，返回 JSON：
{
  "chapters": [
    {
      "index": number,
      "title": "string",
      "summary": "string",
      "key_events": ["string"],
      "conflict": "string",
      "adaptation_focus": "string"
    }
  ],
  "overall_arc": "string"
}

小说章节：
${formatChapters(chapters)}`;
}

function buildCharacterPrompt(chapters, chapterAnalysis) {
  return `请基于小说原文和章节分析提取剧本人物，返回 JSON：
{
  "characters": [
    {
      "id": "char_001",
      "name": "string",
      "role": "protagonist|supporting|antagonist|minor",
      "description": "string",
      "motivation": "string",
      "relationships": ["string"]
    }
  ]
}

章节分析：
${JSON.stringify(chapterAnalysis, null, 2)}

小说章节：
${formatChapters(chapters)}`;
}

function buildScenePlanPrompt(chapters, chapterAnalysis, characterDesign, preferences) {
  return `请把小说章节规划成剧本场景，返回 JSON：
{
  "scenes": [
    {
      "scene_id": "scene_001",
      "chapter_index": number,
      "title": "string",
      "location": "string",
      "time": "string",
      "purpose": "string",
      "characters": ["string"],
      "beats_outline": ["string"]
    }
  ]
}

要求：每章至少一个场景，场景要适合后续写成动作、对白和旁白。

改编偏好：
${formatPreferences(preferences)}

章节分析：
${JSON.stringify(chapterAnalysis, null, 2)}

人物设计：
${JSON.stringify(characterDesign, null, 2)}

小说章节：
${formatChapters(chapters)}`;
}

function buildScriptPrompt(chapters, chapterAnalysis, characterDesign, scenePlan, preferences) {
  return `请根据前面三个 Agent 的结果生成最终剧本 JSON。必须严格符合这个 Schema：
${JSON.stringify(SCRIPT_SCHEMA, null, 2)}

要求：
- title 使用中文剧本标题。
- source.chapters 保留每章摘要。
- quality_report.ready 必须为 true。
- characters 来自 Character Designer，但字段必须符合最终 Schema。
- script 来自 Scene Planner，每个 scene 至少 3 个 beats。
- dialogue beat 必须包含 character。
- 台词要自然，动作要有画面感，不要整段照搬小说。
- 必须遵守用户选择的改编偏好。
- 只输出 JSON。

改编偏好：
${formatPreferences(preferences)}

章节分析：
${JSON.stringify(chapterAnalysis, null, 2)}

人物设计：
${JSON.stringify(characterDesign, null, 2)}

场景规划：
${JSON.stringify(scenePlan, null, 2)}

小说章节：
${formatChapters(chapters)}`;
}

function buildReviewPrompt(screenplay) {
  return `请审查下面剧本 JSON 是否符合 Schema，返回 JSON：
{
  "valid": boolean,
  "issues": ["string"],
  "fix_suggestions": ["string"]
}

Schema：
${JSON.stringify(SCRIPT_SCHEMA, null, 2)}

剧本 JSON：
${JSON.stringify(screenplay, null, 2)}`;
}

function buildRepairPrompt(yaml, issues) {
  return `请修复下面用户编辑后的剧本 YAML，并返回符合 Schema 的 JSON。

必须符合 Schema：
${JSON.stringify(SCRIPT_SCHEMA, null, 2)}

已发现的问题：
${issues.length ? issues.map((issue) => `- ${issue}`).join("\n") : "- 请自行检查缺失或格式错误字段"}

修复要求：
- 不要输出 YAML，只输出 JSON。
- 保留用户原有标题、人物、场景和台词，除非字段缺失或结构错误。
- 如果缺少 source、characters、script、scene_id、beats 等关键字段，请合理补齐。
- dialogue beat 必须包含 character。
- action 和 narration 可以不包含 character。
- quality_report.ready 设置为 true，并记录自动修复检查项。

用户 YAML：
${yaml}`;
}

function buildRefinePrompt(yaml, instruction, preferences) {
  return `请根据用户意见二次润色下面的剧本 YAML，并返回符合 Schema 的 JSON。

必须符合 Schema：
${JSON.stringify(SCRIPT_SCHEMA, null, 2)}

用户润色意见：
${instruction}

改编偏好：
${formatPreferences(preferences)}

改写要求：
- 不要输出 YAML，只输出 JSON。
- 保留原有 source、characters 和 script 的整体结构。
- 可以优化场景标题、summary、动作、对白和旁白。
- 不要删除重要剧情信息。
- dialogue beat 必须包含 character。
- action 和 narration 可以不包含 character。
- quality_report.ready 设置为 true，并记录二次润色检查项。

原始 YAML：
${yaml}`;
}

function applyReviewerFallback(screenplay, review, chapters) {
  const safe = screenplay && typeof screenplay === "object" ? screenplay : {};
  safe.title = safe.title || "未命名小说改编剧本";
  safe.source = safe.source || {};
  safe.source.chapter_count = chapters.length;
  safe.source.chapters = Array.isArray(safe.source.chapters)
    ? safe.source.chapters
    : chapters.map((chapter) => ({
        index: chapter.index,
        title: chapter.title,
        summary: chapter.content.slice(0, 60),
      }));
  safe.quality_report = {
    ready: Boolean(review?.valid ?? true),
    checks: [
      { name: "多阶段 Agent 已完成", pass: true },
      { name: "Schema Reviewer 已审查", pass: true },
      { name: "输出包含剧本主体", pass: Array.isArray(safe.script) && safe.script.length > 0 },
    ],
  };
  safe.characters = Array.isArray(safe.characters) ? safe.characters : [];
  safe.script = Array.isArray(safe.script) ? safe.script : [];
  return safe;
}

function applyRepairFallback(screenplay, review) {
  const safe = screenplay && typeof screenplay === "object" ? screenplay : {};
  safe.title = safe.title || "自动修复后的剧本";
  safe.source = safe.source || { chapter_count: 0, chapters: [] };
  safe.source.chapter_count = Number(safe.source.chapter_count || safe.source.chapters?.length || 0);
  safe.source.chapters = Array.isArray(safe.source.chapters) ? safe.source.chapters : [];
  safe.quality_report = {
    ready: Boolean(review?.valid ?? true),
    checks: [
      { name: "Schema Repair Agent 已修复", pass: true },
      { name: "Schema Reviewer 已复查", pass: true },
      { name: "修复后包含剧本主体", pass: Array.isArray(safe.script) && safe.script.length > 0 },
    ],
  };
  safe.characters = Array.isArray(safe.characters) ? safe.characters : [];
  safe.script = Array.isArray(safe.script) ? safe.script : [];
  return safe;
}

function parseModelJson(content) {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "");
  return JSON.parse(trimmed);
}

function summarizeAgentOutput(output) {
  if (Array.isArray(output?.chapters)) return `分析 ${output.chapters.length} 个章节`;
  if (Array.isArray(output?.characters)) return `识别 ${output.characters.length} 个角色`;
  if (Array.isArray(output?.scenes)) return `规划 ${output.scenes.length} 个场景`;
  if (Array.isArray(output?.script)) return `生成 ${output.script.length} 个剧本场景`;
  if (typeof output?.valid === "boolean") return output.valid ? "Schema 审查通过" : `发现 ${output.issues?.length || 0} 个问题`;
  return "完成结构化输出";
}

function formatChapters(chapters) {
  return chapters.map((chapter) => `第 ${chapter.index} 章：${chapter.title}\n${chapter.content}`).join("\n\n");
}

function normalizePreferences(options) {
  const styleNames = {
    short_drama: "短剧：节奏快、冲突明确、单场信息密度高",
    film: "电影：强调镜头感、场面调度和视觉叙事",
    stage_play: "舞台剧：强调台词张力、场面集中和可表演性",
    audio_drama: "广播剧：强调对白、旁白、声音线索和听觉画面",
  };
  const style = styleNames[options.style] || styleNames.short_drama;
  return {
    style,
    revision_goal: options.revision_goal || "无额外要求",
  };
}

function formatPreferences(preferences) {
  return `- 剧本类型：${preferences.style}
- 创作要求：${preferences.revision_goal}`;
}

module.exports = {
  refineScreenplayYaml,
  repairScreenplayYaml,
  runAgentPipeline,
};

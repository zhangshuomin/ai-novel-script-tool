const sampleNovel = `第一章 雨夜来信
雨水敲在窗上，林舟刚结束一天的调试，门缝里滑进一只没有署名的信封。
信里只有一句话：明天的会议不要去。
他拨通沈夏的电话，电话那头沉默了很久。
沈夏说：“如果你已经看到信，就说明他们开始行动了。”

第二章 消失的会议
第二天上午，会议室空无一人，投影仪却还亮着。
林舟在桌面上发现一枚旧工牌，名字被划掉，只剩下部门编号。
沈夏推门进来，压低声音说：“这不是警告，是邀请。”
林舟问：“邀请我去哪里？”

第三章 档案室的灯
夜里十一点，档案室的灯忽然亮起。
林舟和沈夏沿着消防通道下楼，听见身后传来脚步声。
柜门自动弹开，一份十年前的项目记录落在地上。
沈夏看着封面，轻声说：“这才是整件事的开端。”`;

const novelInput = document.querySelector("#novelInput");
const yamlOutput = document.querySelector("#yamlOutput");
const preview = document.querySelector("#preview");
const qualityMessage = document.querySelector("#qualityMessage");
const chapterList = document.querySelector("#chapterList");
const qualityList = document.querySelector("#qualityList");
const editMessage = document.querySelector("#editMessage");
const schemaMessage = document.querySelector("#schemaMessage");
const schemaList = document.querySelector("#schemaList");
const agentList = document.querySelector("#agentList");
const adaptationStyle = document.querySelector("#adaptationStyle");
const revisionGoal = document.querySelector("#revisionGoal");
const aiGenerateBtn = document.querySelector("#aiGenerateBtn");
const repairYamlBtn = document.querySelector("#repairYamlBtn");
const novelFileInput = document.querySelector("#novelFileInput");
const refineInstruction = document.querySelector("#refineInstruction");
const refineScriptBtn = document.querySelector("#refineScriptBtn");

document.querySelector("#loadSampleBtn").addEventListener("click", () => {
  novelInput.value = sampleNovel;
  updateInputAnalysis();
  convertNovel();
});

document.querySelector("#convertBtn").addEventListener("click", convertNovel);
aiGenerateBtn.addEventListener("click", generateWithAi);
novelInput.addEventListener("input", updateInputAnalysis);
novelFileInput.addEventListener("change", loadNovelFile);
yamlOutput.addEventListener("input", () => {
  editMessage.textContent = "YAML 已修改，点击“刷新预览”同步剧本预览。";
  editMessage.className = "edit-message";
});

document.querySelector("#refreshPreviewBtn").addEventListener("click", refreshPreviewFromYaml);
document.querySelector("#validateSchemaBtn").addEventListener("click", validateCurrentYaml);
repairYamlBtn.addEventListener("click", repairCurrentYaml);
refineScriptBtn.addEventListener("click", refineCurrentScript);

document.querySelector("#copyBtn").addEventListener("click", async () => {
  if (!yamlOutput.value.trim()) return;
  await navigator.clipboard.writeText(yamlOutput.value);
});

document.querySelector("#downloadBtn").addEventListener("click", () => {
  if (!yamlOutput.value.trim()) return;
  const blob = new Blob([yamlOutput.value], { type: "text/yaml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "screenplay.yaml";
  anchor.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#downloadMarkdownBtn").addEventListener("click", () => {
  const yaml = yamlOutput.value.trim();
  if (!yaml) return;
  const screenplay = parseScreenplayYaml(yaml);
  const markdown = toMarkdown(screenplay);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "screenplay.md";
  anchor.click();
  URL.revokeObjectURL(url);
});

updateInputAnalysis();

function loadNovelFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    novelInput.value = String(reader.result || "");
    updateInputAnalysis();
    editMessage.textContent = `已载入文件：${file.name}`;
    editMessage.className = "edit-message success";
  };
  reader.onerror = () => {
    editMessage.textContent = "文件读取失败，请检查文件格式。";
    editMessage.className = "edit-message error";
  };
  reader.readAsText(file, "utf-8");
}

function convertNovel() {
  const text = novelInput.value.trim();
  const chapters = parseChapters(text);
  const report = analyzeChapters(chapters, text);
  updateAnalysisView(chapters, report);

  if (!report.ready) {
    yamlOutput.value = "";
    preview.className = "preview-empty warning";
    preview.textContent = report.message;
    return;
  }

  const screenplay = buildScreenplay(chapters, report);
  yamlOutput.value = toYaml(screenplay);
  editMessage.textContent = "已生成 YAML，可继续手动编辑。";
  editMessage.className = "edit-message success";
  showSchemaValidation(validateYamlSchema(yamlOutput.value));
  renderPreview(screenplay);
}

async function generateWithAi() {
  const text = novelInput.value.trim();
  const chapters = parseChapters(text);
  const report = analyzeChapters(chapters, text);
  updateAnalysisView(chapters, report);

  if (!report.ready) {
    yamlOutput.value = "";
    preview.className = "preview-empty warning";
    preview.textContent = report.message;
    return;
  }

  editMessage.textContent = "正在调用大模型生成剧本 YAML...";
  editMessage.className = "edit-message";
  setAiBusy(true);
  renderAgentTrace([
    { agent: "Chapter Analyst", status: "running", summary: "分析章节摘要与冲突" },
    { agent: "Character Designer", status: "running", summary: "等待人物设计" },
    { agent: "Scene Planner", status: "running", summary: "等待场景规划" },
    { agent: "Script Writer", status: "running", summary: "等待剧本生成" },
    { agent: "Schema Reviewer", status: "running", summary: "等待 Schema 审查" },
  ]);

  try {
    const response = await fetch("/api/generate-script", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapters, options: getAdaptationOptions() }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "AI 生成失败");
    }

    yamlOutput.value = toYaml(payload.screenplay);
    renderPreview(payload.screenplay);
    renderAgentTrace(payload.agent_trace || []);
    showSchemaValidation(validateYamlSchema(yamlOutput.value));
    editMessage.textContent = "AI 剧本已生成，可继续编辑 YAML。";
    editMessage.className = "edit-message success";
  } catch (error) {
    editMessage.textContent = `AI 生成失败：${error.message}`;
    editMessage.className = "edit-message error";
    preview.className = "preview-empty warning";
    preview.textContent = "请确认已通过 Node 后端启动项目，并配置 AI_API_KEY。";
    renderAgentTrace([{ agent: "AI Agent Pipeline", status: "failed", summary: error.message }]);
  } finally {
    setAiBusy(false);
  }
}

function getAdaptationOptions() {
  return {
    style: adaptationStyle.value,
    revision_goal: revisionGoal.value.trim(),
  };
}

function refreshPreviewFromYaml() {
  const yaml = yamlOutput.value.trim();
  if (!yaml) {
    editMessage.textContent = "请先生成或粘贴 YAML。";
    editMessage.className = "edit-message error";
    return;
  }

  try {
    const screenplay = parseScreenplayYaml(yaml);
    if (!screenplay.script.length) {
      throw new Error("未识别到 script 场景");
    }
    renderPreview(screenplay);
    editMessage.textContent = "剧本预览已根据 YAML 更新。";
    editMessage.className = "edit-message success";
  } catch (error) {
    preview.className = "preview-empty warning";
    preview.textContent = "YAML 结构暂时无法解析，请检查 script、scene_id、beats 等字段。";
    editMessage.textContent = `刷新失败：${error.message}`;
    editMessage.className = "edit-message error";
  }
}

function validateCurrentYaml() {
  const yaml = yamlOutput.value.trim();
  if (!yaml) {
    showSchemaValidation({
      valid: false,
      checks: [{ pass: false, label: "请先生成或粘贴 YAML" }],
    });
    return;
  }

  showSchemaValidation(validateYamlSchema(yaml));
}

async function repairCurrentYaml() {
  const yaml = yamlOutput.value.trim();
  if (!yaml) {
    editMessage.textContent = "请先生成或粘贴 YAML，再执行自动修复。";
    editMessage.className = "edit-message error";
    return;
  }

  const validation = validateYamlSchema(yaml);
  showSchemaValidation(validation);
  const issues = validation.checks.filter((check) => !check.pass).map((check) => check.label);

  editMessage.textContent = "正在调用 Schema Repair Agent 修复 YAML...";
  editMessage.className = "edit-message";
  setAiBusy(true);
  renderAgentTrace([{ agent: "Schema Repair Agent", status: "running", summary: "根据失败项修复 YAML 结构" }]);

  try {
    const response = await fetch("/api/repair-yaml", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ yaml, issues }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "YAML 自动修复失败");
    }

    yamlOutput.value = toYaml(payload.screenplay);
    renderPreview(payload.screenplay);
    renderAgentTrace(payload.agent_trace || []);
    showSchemaValidation(validateYamlSchema(yamlOutput.value));
    editMessage.textContent = "YAML 已自动修复，并同步刷新预览。";
    editMessage.className = "edit-message success";
  } catch (error) {
    editMessage.textContent = `自动修复失败：${error.message}`;
    editMessage.className = "edit-message error";
    renderAgentTrace([{ agent: "Schema Repair Agent", status: "failed", summary: error.message }]);
  } finally {
    setAiBusy(false);
  }
}

async function refineCurrentScript() {
  const yaml = yamlOutput.value.trim();
  const instruction = refineInstruction.value.trim();

  if (!yaml) {
    editMessage.textContent = "请先生成或粘贴 YAML，再进行二次润色。";
    editMessage.className = "edit-message error";
    return;
  }

  if (!instruction) {
    editMessage.textContent = "请先填写二次润色要求。";
    editMessage.className = "edit-message error";
    return;
  }

  editMessage.textContent = "正在根据用户意见二次润色剧本...";
  editMessage.className = "edit-message";
  setAiBusy(true);
  renderAgentTrace([{ agent: "Script Refinement Agent", status: "running", summary: "根据用户意见改写剧本" }]);

  try {
    const response = await fetch("/api/refine-script", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ yaml, instruction, options: getAdaptationOptions() }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "二次润色失败");
    }

    yamlOutput.value = toYaml(payload.screenplay);
    renderPreview(payload.screenplay);
    renderAgentTrace(payload.agent_trace || []);
    showSchemaValidation(validateYamlSchema(yamlOutput.value));
    editMessage.textContent = "二次润色完成，YAML 与预览已更新。";
    editMessage.className = "edit-message success";
  } catch (error) {
    editMessage.textContent = `二次润色失败：${error.message}`;
    editMessage.className = "edit-message error";
    renderAgentTrace([{ agent: "Script Refinement Agent", status: "failed", summary: error.message }]);
  } finally {
    setAiBusy(false);
  }
}

function setAiBusy(isBusy) {
  aiGenerateBtn.disabled = isBusy;
  repairYamlBtn.disabled = isBusy;
  refineScriptBtn.disabled = isBusy;
  aiGenerateBtn.textContent = isBusy ? "生成中..." : "AI 生成剧本";
  repairYamlBtn.textContent = isBusy ? "处理中..." : "自动修复";
  refineScriptBtn.textContent = isBusy ? "润色中..." : "二次润色";
}

function updateInputAnalysis() {
  const text = novelInput.value.trim();
  const chapters = parseChapters(text);
  const report = analyzeChapters(chapters, text);
  updateAnalysisView(chapters, report);
}

function updateAnalysisView(chapters, report) {
  qualityMessage.textContent = report.message;
  qualityMessage.className = report.ready ? "notice success" : "notice warning";

  chapterList.innerHTML = chapters.length
    ? chapters
        .map(
          (chapter) =>
            `<li><strong>${escapeHtml(chapter.title)}</strong><span>${chapter.content.length} 字</span></li>`,
        )
        .join("")
    : "<li><strong>尚未识别章节</strong><span>0 字</span></li>";

  qualityList.innerHTML = report.checks
    .map((check) => `<li class="${check.pass ? "pass" : "fail"}">${escapeHtml(check.label)}</li>`)
    .join("");
}

function parseChapters(text) {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, "\n");
  const pattern =
    /(?:^|\n)\s*((?:第[一二三四五六七八九十百千万零〇两0-9]+[章节回幕卷][^\n]*)|(?:Chapter\s+[0-9]+[^\n]*)|(?:CHAPTER\s+[0-9]+[^\n]*))\n/g;
  const matches = [...normalized.matchAll(pattern)];

  if (matches.length === 0) {
    return splitByNumberedHeadings(normalized);
  }

  return matches.map((match, i) => {
    const start = match.index + match[0].length;
    const end = matches[i + 1] ? matches[i + 1].index : normalized.length;
    return {
      index: i + 1,
      title: match[1].trim(),
      content: normalized.slice(start, end).trim(),
    };
  });
}

function splitByNumberedHeadings(text) {
  const pattern = /(?:^|\n)\s*([一二三四五六七八九十0-9]+[、.．]\s*[^\n]+)\n/g;
  const matches = [...text.matchAll(pattern)];
  if (matches.length === 0) {
    return [{ index: 1, title: "未分章文本", content: text }];
  }

  return matches.map((match, i) => {
    const start = match.index + match[0].length;
    const end = matches[i + 1] ? matches[i + 1].index : text.length;
    return {
      index: i + 1,
      title: match[1].trim(),
      content: text.slice(start, end).trim(),
    };
  });
}

function analyzeChapters(chapters, text) {
  const hasInput = text.length > 0;
  const hasThreeChapters = chapters.length >= 3;
  const hasChapterTitles = chapters.every((chapter) => chapter.title !== "未分章文本");
  const hasSubstance = chapters.every((chapter) => chapter.content.length >= 20);
  const ready = hasInput && hasThreeChapters && hasChapterTitles && hasSubstance;

  return {
    ready,
    message: ready
      ? "输入满足题目要求，可以生成结构化剧本 YAML。"
      : "请提供至少 3 个带标题且内容完整的章节，再生成剧本 YAML。",
    checks: [
      { pass: hasInput, label: "已输入小说文本" },
      { pass: hasThreeChapters, label: "章节数量不少于 3 章" },
      { pass: hasChapterTitles, label: "识别到明确章节标题" },
      { pass: hasSubstance, label: "每章包含可改编内容" },
    ],
  };
}

function buildScreenplay(chapters, report) {
  const characters = collectCharacters(chapters);
  const script = chapters.map((chapter, index) => {
    const lines = chapter.content
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    return {
      scene_id: `scene_${String(index + 1).padStart(3, "0")}`,
      chapter_index: chapter.index,
      title: chapter.title,
      location: inferLocation(chapter.content),
      time: inferTime(chapter.content),
      summary: summarize(lines),
      characters: characters.map((character) => character.name),
      beats: lines.flatMap((line) => lineToBeats(line, characters)),
    };
  });

  return {
    title: "未命名小说改编剧本",
    source: {
      chapter_count: chapters.length,
      chapters: chapters.map((chapter) => ({
        index: chapter.index,
        title: chapter.title,
        summary: summarize(chapter.content.split(/\n+/)),
      })),
    },
    quality_report: {
      ready: report.ready,
      checks: report.checks.map((check) => ({
        name: check.label,
        pass: check.pass,
      })),
    },
    characters,
    script,
  };
}

function collectCharacters(chapters) {
  const names = new Set();
  const commonNames = ["林舟", "沈夏", "周明", "许知远", "陈洛", "顾遥"];
  const fullText = chapters.map((chapter) => chapter.content).join("\n");
  commonNames.forEach((name) => {
    if (fullText.includes(name)) names.add(name);
  });

  if (names.size === 0) names.add("主角");

  return [...names].map((name, index) => ({
    id: `char_${String(index + 1).padStart(3, "0")}`,
    name,
    role: index === 0 ? "protagonist" : "supporting",
    description: "由文本线索识别出的角色，可在后续版本中由 AI 补充人物小传。",
  }));
}

function inferLocation(content) {
  const locations = ["会议室", "档案室", "咖啡馆", "办公室", "餐厅", "街道", "车站"];
  return locations.find((location) => content.includes(location)) || "未指定地点";
}

function inferTime(content) {
  const times = ["清晨", "上午", "中午", "下午", "傍晚", "夜里", "深夜"];
  return times.find((time) => content.includes(time)) || "未指定时间";
}

function summarize(lines) {
  const firstLine = lines.find((line) => line && line.trim());
  if (!firstLine) return "暂无摘要";
  return firstLine.replace(/[“”"]/g, "").slice(0, 48);
}

function lineToBeats(line, characters) {
  const dialogueMatch = line.match(/^(.{1,6})(?:说|问|喊|低声说|轻声说)：?“(.+)”$/);
  if (dialogueMatch) {
    return [{ type: "dialogue", character: dialogueMatch[1], content: dialogueMatch[2] }];
  }

  const speaker = characters.find((character) => line.startsWith(`${character.name}说`));
  if (speaker) {
    return [
      {
        type: "dialogue",
        character: speaker.name,
        content: line.replace(`${speaker.name}说`, "").replace(/^[:：]/, ""),
      },
    ];
  }

  return [{ type: "action", content: line }];
}

function toYaml(value, indent = 0) {
  const space = " ".repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value
      .map((item) => {
        if (typeof item === "object" && item !== null) {
          const objectYaml = toYaml(item, indent + 2).trimStart();
          return `${space}- ${objectYaml}`;
        }
        return `${space}- ${formatScalar(item)}`;
      })
      .join("\n");
  }

  if (typeof value === "object" && value !== null) {
    return Object.entries(value)
      .map(([key, item]) => {
        if (typeof item === "object" && item !== null) {
          return `${space}${key}:\n${toYaml(item, indent + 2)}`;
        }
        return `${space}${key}: ${formatScalar(item)}`;
      })
      .join("\n");
  }

  return `${space}${formatScalar(value)}`;
}

function formatScalar(value) {
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  const text = String(value).replace(/"/g, '\\"');
  return `"${text}"`;
}

function parseScreenplayYaml(yaml) {
  const lines = yaml.split(/\r?\n/);
  const screenplay = {
    title: "",
    source: { chapters: [] },
    quality_report: { checks: [] },
    characters: [],
    script: [],
  };
  let section = "";
  let sourceSubsection = "";
  let inBeats = false;
  let currentSourceChapter = null;
  let currentQualityCheck = null;
  let currentCharacter = null;
  let currentScene = null;
  let currentBeat = null;

  lines.forEach((line) => {
    if (/^title:\s*/.test(line) && !section) {
      screenplay.title = parseScalar(line.replace(/^title:\s*/, ""));
      return;
    }

    const topLevel = line.match(/^([a-z_]+):\s*$/);
    if (topLevel) {
      section = topLevel[1];
      sourceSubsection = "";
      inBeats = false;
      currentSourceChapter = null;
      currentQualityCheck = null;
      currentCharacter = null;
      currentScene = null;
      currentBeat = null;
      return;
    }

    if (section === "source") {
      const chapterCount = line.match(/^  chapter_count:\s*(.+)$/);
      if (chapterCount) {
        screenplay.source.chapter_count = parseScalar(chapterCount[1]);
        return;
      }

      if (/^  chapters:\s*$/.test(line)) {
        sourceSubsection = "chapters";
        return;
      }

      const sourceChapterStart = line.match(/^    - index:\s*(.+)$/);
      if (sourceSubsection === "chapters" && sourceChapterStart) {
        currentSourceChapter = { index: parseScalar(sourceChapterStart[1]) };
        screenplay.source.chapters.push(currentSourceChapter);
        return;
      }

      const sourceChapterField = line.match(/^      (title|summary):\s*(.+)$/);
      if (sourceChapterField && currentSourceChapter) {
        currentSourceChapter[sourceChapterField[1]] = parseScalar(sourceChapterField[2]);
        return;
      }
    }

    if (section === "quality_report") {
      const ready = line.match(/^  ready:\s*(.+)$/);
      if (ready) {
        screenplay.quality_report.ready = parseScalar(ready[1]);
        return;
      }

      const qualityCheckStart = line.match(/^    - name:\s*(.+)$/);
      if (qualityCheckStart) {
        currentQualityCheck = { name: parseScalar(qualityCheckStart[1]) };
        screenplay.quality_report.checks.push(currentQualityCheck);
        return;
      }

      const qualityCheckPass = line.match(/^      pass:\s*(.+)$/);
      if (qualityCheckPass && currentQualityCheck) {
        currentQualityCheck.pass = parseScalar(qualityCheckPass[1]);
        return;
      }
    }

    if (section === "characters") {
      const characterStart = line.match(/^  - id:\s*(.+)$/);
      if (characterStart) {
        currentCharacter = { id: parseScalar(characterStart[1]) };
        screenplay.characters.push(currentCharacter);
        return;
      }

      const characterField = line.match(/^    (name|role|description):\s*(.+)$/);
      if (characterField && currentCharacter) {
        currentCharacter[characterField[1]] = parseScalar(characterField[2]);
        return;
      }
    }

    if (/^script:\s*$/.test(line)) {
      section = "script";
      return;
    }

    if (section !== "script") return;

    const sceneStart = line.match(/^  - scene_id:\s*(.+)$/);
    if (sceneStart) {
      currentScene = {
        scene_id: parseScalar(sceneStart[1]),
        beats: [],
        __hasBeats: false,
      };
      screenplay.script.push(currentScene);
      currentBeat = null;
      inBeats = false;
      return;
    }

    if (!currentScene) return;

    const sceneField = line.match(/^    (chapter_index|title|location|time|summary):\s*(.+)$/);
    if (sceneField && !inBeats) {
      currentScene[sceneField[1]] = parseScalar(sceneField[2]);
      return;
    }

    if (/^    beats:\s*$/.test(line)) {
      inBeats = true;
      currentScene.__hasBeats = true;
      return;
    }

    if (!inBeats) return;

    const beatStart = line.match(/^      - type:\s*(.+)$/);
    if (beatStart) {
      currentBeat = { type: parseScalar(beatStart[1]), content: "" };
      currentScene.beats.push(currentBeat);
      return;
    }

    const beatField = line.match(/^        (character|content):\s*(.+)$/);
    if (beatField && currentBeat) {
      currentBeat[beatField[1]] = parseScalar(beatField[2]);
    }
  });

  return screenplay;
}

function parseScalar(value) {
  const trimmed = value.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  return trimmed;
}

function toMarkdown(screenplay) {
  const lines = [`# ${screenplay.title || "剧本初稿"}`, ""];
  screenplay.script.forEach((scene, index) => {
    lines.push(`## ${index + 1}. ${scene.title || scene.scene_id}`);
    lines.push("");
    lines.push(`- 场景编号：${scene.scene_id || "未指定"}`);
    lines.push(`- 地点：${scene.location || "未指定"}`);
    lines.push(`- 时间：${scene.time || "未指定"}`);
    lines.push("");

    scene.beats.forEach((beat) => {
      if (beat.type === "dialogue") {
        lines.push(`**${beat.character || "角色"}**：${beat.content}`);
      } else if (beat.type === "narration") {
        lines.push(`> ${beat.content}`);
      } else {
        lines.push(`【动作】${beat.content}`);
      }
      lines.push("");
    });
  });

  return `${lines.join("\n").trim()}\n`;
}

function validateYamlSchema(yaml) {
  const parsed = parseScreenplayYaml(yaml);
  const source = parsed.source || {};
  const qualityReport = parsed.quality_report || {};
  const characters = parsed.characters || [];
  const scenes = parsed.script;
  const validBeatTypes = new Set(["action", "dialogue", "narration"]);
  const isFilledString = (value) => typeof value === "string" && value.trim().length > 0;
  const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  const hasSourceChapters = Array.isArray(source.chapters) && source.chapters.length > 0;
  const allSourceChaptersAreComplete = hasSourceChapters
    && source.chapters.every((chapter) => isNumber(chapter.index) && isFilledString(chapter.title) && isFilledString(chapter.summary));
  const hasQualityChecks = Array.isArray(qualityReport.checks) && qualityReport.checks.length > 0;
  const allQualityChecksAreComplete = hasQualityChecks
    && qualityReport.checks.every((check) => isFilledString(check.name) && typeof check.pass === "boolean");
  const allCharactersAreComplete = characters.length > 0
    && characters.every(
      (character) =>
        isFilledString(character.id)
        && isFilledString(character.name)
        && isFilledString(character.role)
        && isFilledString(character.description),
    );
  const allScenesHaveRequiredFields = scenes.length > 0 && scenes.every(
    (scene) =>
      isFilledString(scene.scene_id)
      && isNumber(scene.chapter_index)
      && isFilledString(scene.title)
      && isFilledString(scene.location)
      && isFilledString(scene.time)
      && isFilledString(scene.summary)
      && scene.__hasBeats
      && Array.isArray(scene.beats)
      && scene.beats.length > 0,
  );
  const allBeatsHaveContent = scenes.length > 0 && scenes.every((scene) =>
    scene.beats.every((beat) => isFilledString(beat.type) && isFilledString(beat.content)),
  );
  const allBeatTypesAreValid = scenes.every((scene) => scene.beats.every((beat) => validBeatTypes.has(beat.type)));
  const dialogueHasSpeaker = scenes.every((scene) =>
    scene.beats.every((beat) => beat.type !== "dialogue" || isFilledString(beat.character)),
  );

  const checks = [
    { pass: isFilledString(parsed.title), label: "包含剧本标题 title" },
    { pass: isNumber(source.chapter_count) && source.chapter_count >= 3, label: "source 记录不少于 3 章的 chapter_count" },
    { pass: allSourceChaptersAreComplete, label: "source.chapters 每章包含 index、title、summary" },
    { pass: typeof qualityReport.ready === "boolean", label: "quality_report 包含 ready 布尔值" },
    { pass: allQualityChecksAreComplete, label: "quality_report.checks 每项包含 name 和 pass" },
    { pass: allCharactersAreComplete, label: "characters 每个人物包含 id、name、role、description" },
    { pass: scenes.length > 0, label: "解析到至少一个 script 场景" },
    { pass: allScenesHaveRequiredFields, label: "每个场景包含 scene_id、chapter_index、title、location、time、summary、beats" },
    { pass: allBeatsHaveContent, label: "每个节拍包含 type 和 content" },
    { pass: allBeatTypesAreValid, label: "节拍 type 限定为 action、dialogue 或 narration" },
    { pass: dialogueHasSpeaker, label: "dialogue 节拍包含 character" },
  ];

  return {
    valid: checks.every((check) => check.pass),
    checks,
  };
}

function showSchemaValidation(result) {
  schemaMessage.textContent = result.valid ? "Schema 校验通过，YAML 可作为剧本初稿继续编辑。" : "Schema 校验未通过，请根据失败项补充字段。";
  schemaMessage.className = result.valid ? "schema-message success" : "schema-message error";
  schemaList.innerHTML = result.checks
    .map((check) => `<li class="${check.pass ? "pass" : "fail"}">${escapeHtml(check.label)}</li>`)
    .join("");
}

function renderAgentTrace(trace) {
  if (!trace.length) {
    agentList.innerHTML = "<li>等待 AI 生成</li>";
    return;
  }

  agentList.innerHTML = trace
    .map((step) => {
      const detail = step.duration_ms ? `${step.summary}，耗时 ${step.duration_ms}ms` : step.summary;
      return `<li class="${escapeHtml(step.status || "completed")}"><strong>${escapeHtml(step.agent)}</strong><span>${escapeHtml(detail || "")}</span></li>`;
    })
    .join("");
}

function renderPreview(screenplay) {
  if (!screenplay.script.length) {
    preview.className = "preview-empty";
    preview.textContent = "请先输入小说文本";
    return;
  }

  preview.className = "preview-list";
  preview.innerHTML = screenplay.script
    .map(
      (scene) => `
        <article class="scene">
          <h3>${escapeHtml(scene.title)}</h3>
          <p class="scene-meta">${escapeHtml(scene.location)} / ${escapeHtml(scene.time)} / ${escapeHtml(scene.scene_id)}</p>
          ${scene.beats
            .slice(0, 4)
            .map((beat) => {
              if (beat.type === "dialogue") {
                return `<p class="beat"><strong>${escapeHtml(beat.character)}：</strong>${escapeHtml(beat.content)}</p>`;
              }
              return `<p class="beat">${escapeHtml(beat.content)}</p>`;
            })
            .join("")}
        </article>
      `,
    )
    .join("");
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

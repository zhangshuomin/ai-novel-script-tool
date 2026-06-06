# AI Novel Script Tool

## 页面截图

![AI Novel Script Tool 页面截图](docs/assets/app-screenshot.png)

题目三：AI 小说转剧本工具

AI Novel Script Tool 是一个面向小说作者的 AI 辅助剧本创作工具。用户可以粘贴或上传 3 个章节以上的小说文本，系统会完成章节切分、输入质量检查，并通过多阶段 AI 工作流生成可编辑、可校验、可下载的结构化剧本 YAML 初稿。

## 项目亮点

- 支持 3 个章节以上小说输入，并在生成前进行章节数量、标题和正文完整性检查。
- 支持 `.txt` 上传和粘贴输入，覆盖常见小说文本来源。
- 支持本地规则生成，便于无 API Key 时演示基础流程。
- 接入 OpenAI-compatible Chat Completions API，可使用阿里云百炼 `qwen-max`。
- 使用多阶段 AI 工作流：章节分析、人物设计、场景规划、剧本生成、Schema 审查。
- 支持短剧、电影、舞台剧、广播剧等改编类型，以及用户自定义创作要求。
- 输出 YAML 剧本初稿，并支持编辑 YAML 后自动更新预览。
- 支持 YAML Schema 校验、错误项提示和自动修复。
- 支持根据用户意见二次润色剧本。
- 支持导出 YAML 和 Markdown 剧本。

## 架构流程

```text
          小说文本上传 / 粘贴
                  ↓
       章节切分与输入质量检查
                  ↓
          改编类型与创作要求
                  ↓
           多阶段 AI 工作流
        ┌────────────────────┐
        │ Chapter Analyst    │
        │ Character Designer │
        │ Scene Planner      │
        │ Script Writer      │
        │ Schema Reviewer    │
        └────────────────────┘
                  ↓
            结构化剧本 JSON
                  ↓
              YAML 序列化
                  ↓
     Schema 校验 / 自动修复 / 二次润色
                  ↓
                剧本预览
                  ↓
          导出 YAML / Markdown
```

## 当前功能

- 支持粘贴小说文本或上传 `.txt` 文件。
- 支持中文章节、回目、卷幕和英文 `Chapter N` 等章节标题识别。
- 检查输入是否满足 3 个章节以上、章节标题明确、正文完整。
- 本地规则生成结构化剧本 YAML。
- 大模型生成角色表、场景、动作、对白和旁白。
- 多阶段 AI 工作流：章节分析、人物设计、场景规划、剧本生成、Schema 审查。
- 支持短剧、电影、舞台剧、广播剧等改编类型。
- 支持输入创作要求，控制对白、冲突、节奏和场景风格。
- 支持编辑 YAML 后自动更新剧本预览。
- 支持 YAML Schema 校验、错误项提示和自动修复。
- 支持二次润色和用户意见改写。
- 支持剧本预览、YAML 下载和 Markdown 导出。
- 提供 YAML Schema 设计文档和测试样例。

## 环境要求

- Node.js 20 或更高版本
- Chrome / Edge / Firefox 最新版
- 可选：阿里云百炼或其他 OpenAI-compatible Chat Completions API

## 本地运行

仅使用本地规则生成时，可以直接用浏览器打开 `index.html`。

如需使用“AI 生成”“自动修复”和“二次润色”，请通过 Node 后端启动项目。

```powershell
cd "D:\简历项目\七牛云实训"
copy .env.example .env
npm start
```

`.env` 示例：

```text
AI_API_KEY=你的 API Key
AI_API_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
AI_MODEL=qwen-max
AI_TIMEOUT_MS=120000
PORT=3001
```

浏览器打开：

```text
http://localhost:3001
```

健康检查：

```text
http://localhost:3001/api/health
```

## 项目结构

```text
.
├── app.js
├── index.html
├── package.json
├── styles.css
├── backend/
│   ├── agentPipeline.js
│   └── server.js
├── docs/
│   ├── assets/
│   │   └── app-screenshot.png
│   ├── test-cases.md
│   └── yaml-schema.md
└── examples/
    ├── sample-novel.txt
    ├── sample-script.yaml
    ├── test-five-chapters.txt
    ├── test-invalid-short-content.txt
    ├── test-invalid-two-chapters.txt
    ├── test-mixed-headings.txt
    └── test-standard-3chapters.txt
```

## 技术栈与依赖

- HTML / CSS / JavaScript
- Node.js 原生 `http` 服务
- OpenAI-compatible Chat Completions API
- 当前版本无 npm 第三方依赖

## 多阶段 AI 工作流

项目后端实现了一个轻量多阶段 AI Pipeline。这里的 Agent 指按职责拆分的提示词和执行步骤，不依赖复杂 Agent 框架。

1. `Chapter Analyst`：分析章节摘要、关键事件、冲突和改编重点。
2. `Character Designer`：提取人物、角色定位、人物动机和关系。
3. `Scene Planner`：把章节规划为可拍摄的剧本场景。
4. `Script Writer`：生成最终剧本 JSON，包括动作、对白和旁白。
5. `Schema Reviewer`：审查输出是否符合 YAML Schema，并给出修复建议。
6. `Schema Repair Agent`：在用户编辑 YAML 后，按失败项修复结构。
7. `Script Refinement Agent`：根据用户意见二次润色已有剧本。

前端会展示每个阶段的执行状态和摘要，便于说明大模型不是单次简单生成，而是按剧本创作流程分阶段处理。

## 原创功能说明

当前仓库中的页面结构、样式、章节识别逻辑、输入质量检查、YAML 生成逻辑、YAML 编辑预览同步、Schema 校验、Schema 自动修复、二次润色、Markdown 导出、Node 后端 API 转发、多阶段 AI Pipeline、提示词编排、Schema 文档和示例内容均为本项目开发内容。

大模型用于根据小说章节生成角色表、场景、动作和对白。项目本身负责章节校验、请求编排、结果结构校验、YAML 序列化、预览渲染、Schema 校验、二次润色和导出。

## YAML Schema

Schema 文档见 `docs/yaml-schema.md`。

## 测试用例

测试说明见 `docs/test-cases.md`。测试文本位于 `examples/` 目录。

## Demo 视频

待补充。最终提交前会上传可访问的 demo 视频链接。

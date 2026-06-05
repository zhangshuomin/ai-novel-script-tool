# AI Novel Script Tool

题目三：AI 小说转剧本工具

AI Novel Script Tool 是一个面向小说作者的剧本改编辅助工具。用户可以粘贴 3 个章节以上的小说文本，系统会识别章节、检查输入质量，并生成可编辑、可导出的结构化剧本 YAML 初稿。项目支持本地规则生成，也支持通过大模型 API 生成更自然的角色、场景和对白。

## 当前功能

- 粘贴或载入示例小说文本
- 自动识别中文章节标题
- 实时检查是否满足 3 个章节以上的输入要求
- 本地规则生成结构化剧本 YAML
- 大模型生成角色表、场景、动作和对白
- 多阶段 AI Agent 工作流：章节分析、人物设计、场景规划、剧本生成、Schema 审查
- 支持选择短剧、电影、舞台剧、广播剧等改编类型
- 支持输入创作要求，控制对白、冲突、节奏和场景风格
- 支持编辑 YAML 后刷新剧本预览
- 支持 YAML Schema 校验与错误项提示
- 支持通过 Schema Repair Agent 自动修复 YAML 结构
- 支持剧本预览与 YAML 下载
- 提供 YAML Schema 设计文档和示例输出

## 本地运行

仅使用本地规则生成时，可以直接用浏览器打开 `index.html`。

如需使用“AI 生成”，请通过 Node 后端启动项目：

```powershell
cd "D:\简历项目\七牛云实训"
$env:AI_API_KEY="你的 API Key"
$env:AI_API_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
$env:AI_MODEL="qwen-max"
$env:AI_TIMEOUT_MS="120000"
$env:PORT="3001"
node backend/server.js
```

然后在浏览器打开：

```text
http://localhost:3001
```

可以用下面的地址检查后端和模型配置是否就绪：

```text
http://localhost:3001/api/health
```

如果使用 DeepSeek、通义千问、智谱等 OpenAI-compatible 接口，可以把 `AI_API_BASE_URL` 和 `AI_MODEL` 换成对应服务的配置。

## 项目结构

```text
.
├── app.js
├── index.html
├── styles.css
├── backend/
│   ├── agentPipeline.js
│   └── server.js
├── docs/
│   └── yaml-schema.md
└── examples/
    ├── sample-novel.txt
    └── sample-script.yaml
```

## 技术栈与依赖

- HTML / CSS / JavaScript
- Node.js 原生 `http` 服务
- OpenAI-compatible Chat Completions API
- 当前版本未引入 npm 第三方依赖

## AI Agent 工作流

项目后端实现了一个轻量多阶段 Agent Pipeline：

1. `Chapter Analyst`：分析章节摘要、关键事件、冲突和改编重点。
2. `Character Designer`：提取人物、角色定位、人物动机和关系。
3. `Scene Planner`：把章节规划为可拍摄的剧本场景。
4. `Script Writer`：生成最终剧本 JSON，包括动作、对白和旁白。
5. `Schema Reviewer`：审查输出是否符合 YAML Schema，并给出修复建议。

前端会展示每个 Agent 的执行状态和摘要，便于评委看到大模型不是单次简单生成，而是按剧本创作流程分阶段协作。

## 原创功能说明

当前仓库中的页面结构、样式、章节识别逻辑、输入质量检查、YAML 生成逻辑、YAML 编辑预览同步、Node 后端 API 转发、多阶段 Agent Pipeline、AI 提示词编排、Schema 文档和示例内容均为本项目开发内容。

大模型用于根据小说章节生成角色表、场景、动作和对白。项目本身负责章节校验、请求编排、结果结构校验、YAML 序列化、预览渲染和导出。

## YAML Schema

Schema 文档见 `docs/yaml-schema.md`。

## Demo 视频

待补充。最终提交前会上传可访问的 demo 视频链接。

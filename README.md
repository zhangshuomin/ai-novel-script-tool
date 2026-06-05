# AI Novel Script Tool

题目三：AI 小说转剧本工具

AI Novel Script Tool 是一个面向小说作者的剧本改编辅助工具。用户可以粘贴 3 个章节以上的小说文本，系统会识别章节、提取基础人物线索，并生成可编辑、可导出的结构化剧本 YAML 初稿。

## 当前功能

- 粘贴或载入示例小说文本
- 自动识别中文章节标题
- 实时检查是否满足 3 个章节以上的输入要求
- 将小说段落转换为剧本场景
- 生成符合项目 Schema 的 YAML
- 支持编辑 YAML 后刷新剧本预览
- 支持剧本预览与 YAML 下载
- 提供 YAML Schema 设计文档和示例输出

## 本地运行

本项目当前为纯静态前端原型，无需安装依赖。

直接用浏览器打开 `index.html` 即可运行。

## 项目结构

```text
.
├── app.js
├── index.html
├── styles.css
├── docs/
│   └── yaml-schema.md
└── examples/
    ├── sample-novel.txt
    └── sample-script.yaml
```

## 技术栈与依赖

- HTML / CSS / JavaScript
- 当前版本未引入第三方库

## 原创功能说明

当前仓库中的页面结构、样式、章节识别逻辑、YAML 生成逻辑、Schema 文档和示例内容均为本项目开发内容。后续接入 AI API 时，会在 README 和 PR 描述中补充外部依赖、模型能力边界与原创功能说明。

## YAML Schema

Schema 文档见 `docs/yaml-schema.md`。

## Demo 视频

待补充。最终提交前会上传可访问的 demo 视频链接。

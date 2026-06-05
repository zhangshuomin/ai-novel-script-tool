# 剧本 YAML Schema 设计文档

## 设计目标

本 Schema 面向“小说转剧本”的 AI 生成结果，目标是让作者快速获得可编辑、可校验、可继续打磨的剧本初稿。结构既保留原小说章节来源，也把改编结果拆成角色、场景和节拍，便于后续局部重写、人工编辑和导出。

## 顶层结构

```yaml
title: string
source: Source
quality_report: QualityReport
characters: Character[]
script: Scene[]
```

字段说明：

- `title`：剧本标题，默认可由小说标题生成。
- `source`：原小说信息，用来追踪章节来源。
- `quality_report`：输入质量检查结果，用于确认文本是否满足题目要求。
- `characters`：人物表，用于统一角色名称和人物描述。
- `script`：剧本主体，由多个场景组成。

## QualityReport

```yaml
quality_report:
  ready: boolean
  checks:
    - name: string
      pass: boolean
```

设计原因：

- 题目要求输入 3 个章节以上的小说文本，因此生成前需要显式检查章节数量。
- `ready` 用于快速判断当前输入是否适合生成。
- `checks` 保存逐项检查结果，便于作者知道需要补充章节、标题或正文内容。

## Source

```yaml
source:
  chapter_count: number
  chapters:
    - index: number
      title: string
      summary: string
```

设计原因：

- 题目要求输入 3 个章节以上小说文本，因此需要记录章节数量。
- 每个剧本场景可通过 `chapter_index` 追溯到原始章节，方便作者核对改编结果。
- `summary` 提供章节级摘要，便于后续做长文本分段生成。

## Character

```yaml
characters:
  - id: string
    name: string
    role: protagonist | supporting | antagonist | minor
    description: string
```

设计原因：

- `id` 用于后续稳定引用角色，避免同名或改名造成混乱。
- `role` 帮助区分主角、配角、反派和小角色。
- `description` 承载人物小传、关系和性格提示，方便 AI 保持角色一致性。

## Scene

```yaml
script:
  - scene_id: string
    chapter_index: number
    title: string
    location: string
    time: string
    summary: string
    characters: string[]
    beats: Beat[]
```

设计原因：

- 剧本以场景为核心组织单位，比直接按小说段落输出更适合拍摄、排练和二次创作。
- `location` 与 `time` 是剧本中最基础的调度信息。
- `characters` 标明本场出现人物，便于生成演员表和检查人物出场连续性。
- `beats` 将场景拆成动作、对白和旁白，方便局部编辑。

## Beat

```yaml
beats:
  - type: action | dialogue | narration
    character: string
    content: string
```

字段规则：

- 当 `type` 为 `dialogue` 时，建议填写 `character`。
- 当 `type` 为 `action` 或 `narration` 时，`character` 可以省略。

设计原因：

- `action` 对应人物动作、场面调度和视觉信息。
- `dialogue` 对应角色台词。
- `narration` 对应旁白或保留的叙述性内容。
- 使用统一 `beats` 数组可以保持剧本顺序，避免动作和对白被拆散。

## 示例

```yaml
title: "未命名小说改编剧本"
source:
  chapter_count: 3
  chapters:
    - index: 1
      title: "第一章 雨夜来信"
      summary: "雨水敲在窗上，林舟刚结束一天的调试"
characters:
  - id: "char_001"
    name: "林舟"
    role: "protagonist"
    description: "由文本线索识别出的角色"
script:
  - scene_id: "scene_001"
    chapter_index: 1
    title: "第一章 雨夜来信"
    location: "未指定地点"
    time: "未指定时间"
    summary: "雨水敲在窗上，林舟刚结束一天的调试"
    characters:
      - "林舟"
    beats:
      - type: "action"
        content: "雨水敲在窗上，林舟刚结束一天的调试，门缝里滑进一只没有署名的信封。"
```

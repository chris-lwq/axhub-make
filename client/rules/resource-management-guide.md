# 资源指南

`src/resources/` 用于存放项目资料、需求说明和原型讨论中需要长期保留的上下文，方便后续生成、修改和复盘原型时读取。

常见内容包括：

- Markdown 文档，如需求说明、页面说明、调研记录、会议纪要
- 数据样例，如 JSON、CSV、TSV、表格导出文件
- 设计或业务附件，如 PDF、Office 文档、压缩包等

图片、截图、参考图等素材只在需要长期保留为项目资料时放入 `src/resources/`。原型页面素材、主题素材和画布截图按对应规则放到原型、主题或画布目录内。

## 目录结构建议

`src/resources/` 下按类型分子目录，避免文档、数据和素材混在一起难以检索：

```text
src/resources/
├── docs/        # Markdown 文档：需求说明、调研记录、会议纪要
├── data/        # 数据样例：JSON、CSV、TSV、表格导出文件
├── assets/      # 跨项目共享的图片、截图、参考图
└── archive/     # 过期或已归档的文档
```

- 子目录按需创建，没有对应内容时不必预建空目录。
- 文档、数据和素材较少时可以平铺在 `src/resources/` 根目录，量多后再分目录整理。
- `src/resources/README.md` 只说明本目录用途，不记录具体文档清单。

## 文件命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| Markdown 文档 | kebab-case + 日期或主题 | `user-research-2026.md`、`order-flow-spec.md` |
| 数据样例 | kebab-case + 扩展名 | `order-samples.json`、`user-list.csv` |
| 图片/截图/参考图 | kebab-case + 扩展名 | `dashboard-reference.png` |
| 设计或业务附件 | 保持原名 | `Q2-业务复盘.pdf`、`需求评审会.pptx` |

- 文档名建议包含日期时用 `YYYY-MM-DD` 或年份，便于按时间排序。
- 附件保持原名是为了和外部来源一致，便于追溯；如原名含空格或特殊字符，用引号或转义在引用处处理。
- 不使用中文文件名作为主文件名（附件除外），避免跨平台路径问题。

## 与原型/主题资源的去重规则

素材按「最小可见范围」放置，避免在多处重复保存：

| 素材范围 | 存放位置 | 说明 |
|----------|----------|------|
| 仅一个原型使用 | `src/prototypes/<name>/assets/` | 原型专属素材，随原型目录隔离 |
| 仅一个主题使用 | `src/themes/<slug>/assets/` | 主题专属素材，如预览图、tokens.json |
| 仅一个原型的画布使用 | `src/prototypes/<name>/canvas-assets/` | 画布导出图片，见 `prototype-development-guide.md` |
| 跨原型/主题共享 | `src/resources/assets/` | 项目级共享素材，如品牌 logo、通用图标 |

- 同一素材只在一个位置保存，其它地方用相对路径引用，不复制副本。
- 原型或主题专属素材不放入 `src/resources/assets/`，避免资源目录膨胀。
- 主题素材的本地引用必须使用主题内相对路径，禁止根路径、本机绝对路径或 `../` 逃逸到其他目录（见 `theme-guide.md`）。

## 引用路径规范

文档中引用其他文件用相对路径，从当前文档所在目录算起：

```text
# 在 src/resources/docs/order-flow-spec.md 中引用

引用同目录文档：       ./user-research-2026.md
引用 data 目录数据：   ../data/order-samples.json
引用 assets 目录图片： ../assets/dashboard-reference.png
引用原型目录：         ../../prototypes/order-review/
引用主题目录：         ../../themes/linear/
```

- 引用原型用 `../prototypes/<name>/`，引用主题用 `../themes/<slug>/`，从 `src/resources/` 出发需要向上两级回到 `src/`。
- 引用路径只用于文档和说明，不参与构建；构建入口由 `scan-entries` 扫描 `src/prototypes/` 和 `src/themes/` 决定。
- 文档中引用原型或主题时，优先指向目录而非具体文件，避免内部文件重命名后链接失效。

## 清理归档策略

| 内容 | 归档策略 |
|------|----------|
| 过期的需求文档 | 移到 `src/resources/archive/`，保留原文不删除 |
| 已完成的原型决策快照 | 保留在 `src/prototypes/<name>/.spec/`，不清理 |
| 失效的数据样例 | 移到 `src/resources/archive/` 或删除，视是否需要追溯 |
| 重复的素材副本 | 删除副本，只保留主副本 |

- `.spec/` 中的决策快照是历史决策记录，只表示当时决策，不要求跟随后续实现同步变化，因此不清理（见 `requirements-alignment-guide.md` 的「确认与记录」）。
- `archive/` 中的文档不再参与当前原型生成和审查的资料读取，但保留以备追溯。
- 清理时只移动或删除文件，不修改 `archive/` 中文档的内容。


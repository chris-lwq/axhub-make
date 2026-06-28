# 项目资源

存放项目资料、需求说明、数据样例、设计或业务附件，供后续生成、修改和复盘原型时读取。

## 目录结构

```text
src/resources/
├── docs/         # 需求文档、会议纪要、调研笔记（Markdown）
├── data/         # 数据样例（JSON/CSV/TSV），供原型演示使用
├── assets/       # 跨项目共享的图片、截图、附件
└── archive/      # 已过期但需保留的历史资料
```

## 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| 文档 | kebab-case + `.md` | `user-research-2026.md` |
| 数据样例 | kebab-case + 扩展名 | `order-samples.json` |
| 图片 | kebab-case + 扩展名 | `login-flow-screenshot.png` |
| 附件 | 保持原名 | `原型的财务报表.xlsx` |

## 与原型/主题资源的去重

| 资源范围 | 存放位置 |
|----------|----------|
| 单个原型专属素材 | `src/prototypes/<name>/assets/` |
| 单个主题专属素材 | `src/themes/<slug>/assets/` |
| 跨项目共享的文档和数据 | `src/resources/`（本目录） |
| 跨项目共享的图片附件 | `src/resources/assets/` |

## 引用路径

文档中引用其他文件用相对路径：
- 引用原型：`../prototypes/<name>/`
- 引用主题：`../themes/<slug>/`
- 引用同级文档：`./docs/<filename>.md`

## 清理归档

- 过期的需求文档移到 `archive/`，不直接删除
- 已完成的原型决策快照保留在 `src/prototypes/<name>/.spec/`，不清理
- `archive/` 每季度整理一次，超过 1 年的归档可评估删除

详见 `rules/resource-management-guide.md`。

# 工作流编排指南

本文描述 Axhub Make client 从「提出需求」到「交付原型」的端到端流程，把分散在 `AGENTS.md` 和各 `rules/*.md` 中的阶段、技能和切换条件串联成一张可执行的路线图。各阶段的细节以对应规则为准，本文只负责编排和协同。

## 概述

工作流分阶段串行推进，每个阶段有明确的目标、输入和输出。阶段之间允许回退：只要后续阶段发现影响方向的问题，都应回到对应阶段继续对齐，而不是硬推到底。

```text
读取上下文 -> 产品需求对齐 -> 设计方案对齐 -> 原型开发 -> 验收 -> 审查 -> 导出/导入
     ^              |              |             |          |         |         |
     |              v              v             v          v         v         v
     +--------------+--------------+-------------+----------+---------+---------+
                          任意阶段发现方向问题均可回退
```

核心原则（来自 `AGENTS.md`）：

1. 产品需求和设计方案分阶段对齐，先确认做什么，再确认怎么表达。
2. 优先创建和维护 task/todo，记录当前步骤、状态和下一步。
3. 设计要判断何时收敛、何时发散。
4. 不要把截图当唯一真相。
5. 早展示，早反馈。
6. 讲人话，用户不懂技术。

## 各阶段说明

| 阶段 | 目标 | 输入 | 输出 | 参与技能/规则 | 切换条件（进入下一阶段） | 回退条件 |
|------|------|------|------|---------------|--------------------------|----------|
| ① 读取上下文 | 不把项目里能找到的问题抛给用户 | 用户消息、附件、截图、链接 | 已读取的资料清单和待确认假设 | `requirements-alignment-guide.md` 的「上下文读取」 | 已扫描 `src/prototypes/`、`src/themes/`、`src/resources/` 和相关原型，能回答「是否已有同类资源」 | 发现目标、边界、素材或参考不清，回到本阶段补读 |
| ② 产品需求对齐 | 收敛「做什么」 | 上下文清单、用户约束 | 目标用户、核心任务、范围、功能清单、内容来源、验收重点 | `requirements-alignment-guide.md` | 用户确认产品需求，或能从上下文推断且不改变范围 | 出现不同目标用户、功能范围、内容来源或验收标准 |
| ③ 设计方案对齐 | 收敛「怎么表达」 | 已确认产品需求 | 确认的 `DESIGN.md`、关键设计决策、设计假设 | `requirements-alignment-guide.md`、`theme-guide.md` | 用户从 3-4 个候选中确认一个 `DESIGN.md` 作为设计基底 | 出现不同信息架构、交互路径、视觉方向或设计基底 |
| ④ 原型开发 | 按已确认方案实现可运行原型 | 已确认需求和设计决策 | 原型代码、`index.tsx`、`style.css`、内部组件和素材 | `prototype-development-guide.md`、`theme-guide.md`、`axure-api-guide.md` | 原型目录代码完整，`@name` 清晰，依赖写入 `package.json` | 实现过程发现需求或设计缺口，回到 ② 或 ③ |
| ⑤ 验收 | 确认原型可运行、可预览 | 原型代码 | `check-app-ready.mjs` 返回 `READY` | `prototype-development-guide.md` 的「验收流程」 | `status === 'READY'`，页面正常渲染，无控制台错误 | `ERROR` 按错误信息修复后重新验收；`TIMEOUT` 排查 dev server |
| ⑥ 审查 | 从业务和 UI 两个维度挑问题 | 已验收原型、`DESIGN.md`、用户资料 | `.spec/ui-review.md`、`.spec/prototype-review.md` | `ui-review-guide.md`、`prototype-review-guide.md`、impeccable critique | 两份 review 写入 `.spec/`，P0-P3 问题已记录 | 审查发现需求或设计方向偏差，回到 ② 或 ③ |
| ⑦ 导出/导入 | 把原型接入 Axure 或导入外部项目 | 已审查原型 | 通过导出检测的代码、转换后的原型目录 | `axure-export-workflow.md`、`axure-api-guide.md`、`ai-studio-project-converter.md`、`v0-project-converter.md` | 导出检测通过，或转换后的原型通过 `check-app-ready.mjs` | 导出检测失败按 `axure-export-workflow.md` 修复；转换失败回到 ④ |

## 技能激活时机

下表列出项目中各 `rules/*.md` 和技能的激活时机与协同顺序。同一阶段可能激活多个规则，按「先约束流程，再约束产物」的顺序协同。

| 规则/技能 | 激活时机 | 协同顺序 | 主要约束 |
|-----------|----------|----------|----------|
| `requirements-alignment-guide.md` | 新建原型、明显重构或需求模糊时最先激活 | ①②③ 阶段的主线 | 先收敛产品需求，再确认 `DESIGN.md` |
| `theme-guide.md` | 涉及主题创建、派生、更新或主题页验收时 | ③④ 阶段，与 `requirements-alignment-guide.md` 协同 | `DESIGN.md` 是主题事实源，派生文件必须同步 |
| `prototype-development-guide.md` | 进入原型实现阶段 | ④⑤ 阶段的主线 | 一个原型目录就是一个隔离边界 |
| `axure-api-guide.md` | 原型需要配置面板、外部数据、事件或动作时 | ④ 阶段，按需激活，不强行引入 | `AxureHandle` 五个列表与实现一致，payload 必须是字符串 |
| `ui-review-guide.md` | 用户说「UI review」「审查页面」「检查设计质量」时 | ⑥ 阶段，UI 维度审查 | 只用 `DESIGN.md` 作为审查依据，调用 `/impeccable critique` |
| `prototype-review-guide.md` | 用户说「原型评审」「业务逻辑评审」「看看缺漏」时 | ⑥ 阶段，业务维度审查 | 关注业务完整性，不评价视觉美观 |
| impeccable critique | `ui-review-guide.md` 激活时作为审查方法 | ⑥ 阶段，被 `ui-review-guide.md` 约束 | 产物按 Axhub Markdown 模板重组，写入 `.spec/ui-review.md` |
| `axure-export-workflow.md` | 导出到 Axure 前的代码检查失败 | ⑦ 阶段导出场景 | 只修复报错目标文件，补齐 `@mode axure` |
| `ai-studio-project-converter.md` | 导入 Google AI Studio 项目时 | ⑦ 阶段导入场景 | 移除 AI Studio 入口，Import Map 转 npm 依赖 |
| `v0-project-converter.md` | 导入 V0 生成的 Next.js 项目时 | ⑦ 阶段导入场景 | 移除 Next.js 特有实现，`@/` 转相对路径 |
| `resource-management-guide.md` | 涉及项目资料、文档、数据样例的存取时 | ① 阶段读取资料、② 阶段归档决策时 | 文档 kebab-case，跨项目共享素材才放 `src/resources/assets/` |
| canvas-workspace 技能 | 涉及画布、Excalidraw 文件、批注或画布截图时 | ③④ 阶段设计探索、⑥ 阶段审查画布证据时 | 优先直接编辑 `.excalidraw` JSON |

## 关键决策点

### 何时收敛

- 产品需求阶段：方向应以收敛为主，只问会影响范围、成本或验收的问题。
- 设计方案阶段：`DESIGN.md` 确定后，零散的颜色、字体、布局需求都作为基于该基底的调整，不另起一套视觉系统。
- 验收阶段：按 `check-app-ready.mjs` 的 `READY`/`ERROR`/`TIMEOUT` 收敛，一次只修一个明确问题。

### 何时发散

- 设计方案阶段：用户未指定 `DESIGN.md` 时，从项目默认主题、已有同类原型和 `src/themes/` 整理 3-4 个候选，让用户选择。
- 审查阶段：有子代理能力时，拆成两个独立评估（设计评估 + 证据评估，或业务完整性评估 + 原型证据评估），两个评估完成前不互相暴露结论。
- 审查 3 个以上独立页面或流程时，按目标拆分并行审查，最后统一综合。

### 何时回退

| 当前阶段 | 回退触发条件 | 回退到 |
|----------|--------------|--------|
| 读取资料 | 目标、边界、素材、参考或约束不清 | ① 继续补读 |
| 产品需求 | 出现不同目标用户、功能范围、内容来源或验收标准 | ② 继续对齐 |
| 设计方案 | 出现不同信息架构、交互路径、视觉方向或设计基底 | ③ 继续对齐 |
| 开发验收 | 实现结果、体验取舍或验收标准发生变化 | ② 或 ③ |
| 审查 | 发现需求或设计方向偏差 | ② 或 ③ |

回退时不丢弃已完成的工作：已确认的决策快照保留在 `.spec/`，已写的代码作为后续实现的参考。

## 与现有规则的交叉引用

| 主题 | 参考文档 |
|------|----------|
| 需求与设计对齐的完整流程、提问规则、确认与记录 | `rules/requirements-alignment-guide.md` |
| 原型实现边界、文件结构、多页面、依赖与样式、验收流程 | `rules/prototype-development-guide.md` |
| 主题创建、派生文件规范、演示页规范、更新工作流 | `rules/theme-guide.md` |
| UI 审查入口、审查依据、Impeccable 使用约束、Markdown 模板 | `rules/ui-review-guide.md` |
| 原型业务审查维度、审查依据优先级、Markdown 模板 | `rules/prototype-review-guide.md` |
| Axure API 组件结构、事件、动作、变量、配置项、数据项 | `rules/axure-api-guide.md` |
| Axure 导出修复流程、头部注释模板、自检清单 | `rules/axure-export-workflow.md` |
| AI Studio 项目转换、Import Map 转换、环境变量、移除文件 | `rules/ai-studio-project-converter.md` |
| V0 项目转换、移除 Next.js 代码、路径别名、依赖处理 | `rules/v0-project-converter.md` |
| 资源目录用途、文件命名、去重规则、清理归档 | `rules/resource-management-guide.md` |

## 主题 Token 消费说明

原型通过 `src/common/ThemeProvider` 消费主题 token，链路如下：

```text
theme.json (tokens/display)  --事实源-->
        |
        v
getThemeTokens(theme)  --抽取标准 ThemeTokens-->
        |
        v
buildThemeCssVariables(tokens)  --映射为 CSS 变量-->
        |
        v
ThemeProvider  --挂载到 :root 或包裹元素-->
        |
        v
原型消费  --var(--axhub-*) 或 useTheme().tokens
```

### 消费方式

原型有两种消费方式，按场景选择：

1. **CSS 变量（推荐）**：在 `style.css` 中直接 `var(--axhub-*)` 引用，与主题解耦。

   ```css
   .btn-primary {
     background: var(--axhub-accent);
     color: var(--axhub-accent-contrast);
     border-radius: var(--axhub-radius-control);
   }
   ```

2. **JS 读取**：需要动态计算时用 `useTheme()` 在组件内读取 token。

   ```typescript
   import { useTheme } from '../../common/ThemeProvider';

   const { tokens } = useTheme();
   tokens.palette.accent; // '#5e6ad2'
   ```

### 标准 CSS 变量命名

`AXHUB_TOKEN_NAMES` 定义了原型消费侧的契约，原型只应引用这些变量名：

| 类别 | 变量名 |
|------|--------|
| 颜色 | `--axhub-accent`、`--axhub-accent-contrast`、`--axhub-ink`、`--axhub-ink-muted`、`--axhub-ink-subtle`、`--axhub-bg`、`--axhub-surface`、`--axhub-surface-hover`、`--axhub-border`、`--axhub-link` |
| 圆角 | `--axhub-radius-control`、`--axhub-radius-card`、`--axhub-radius-preview`、`--axhub-radius-pill` |
| 间距 | `--axhub-spacing-xs`、`--axhub-spacing-sm`、`--axhub-spacing-md`、`--axhub-spacing-lg`、`--axhub-spacing-xl`、`--axhub-spacing-2xl`、`--axhub-spacing-section` |
| 字体 | `--axhub-font-display`、`--axhub-font-body`、`--axhub-font-mono` |

### 主题页与原型的关系

- 主题演示页通过 `createThemePage` 工厂生成，默认用 `<ThemeProvider theme={themeData} global>` 包裹，把 `--axhub-*` 挂到 `:root`，让主题页本身和子组件都能消费。
- 原型页面若要消费主题 token，需自行用 `<ThemeProvider theme={themeJson}>` 包裹，或确保运行时已由外层注入了 `--axhub-*` 变量。
- 无主题时 `ThemeProvider` 回退到 `DEFAULT_TOKENS`（中性 saas-devtool 风格），保证原型仍可渲染。

详细类型定义见 `src/common/ThemeProvider/ThemeProvider.tsx` 和 `src/common/ThemeProvider/index.ts`。

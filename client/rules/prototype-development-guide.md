# 原型开发与验收指南

用于 `src/prototypes/<name>/` 下的原型实现、局部修改、多页面组织和预览验收。主题创建、派生和主题页验收优先看 `rules/theme-guide.md`。

开发流程：

```text
读取已确认需求和设计决策 -> 修改原型目录内代码 -> 运行验收脚本 -> 按错误信息修复 -> 重新验收
```

## 实现边界

- 一个原型目录就是主要隔离边界，页面组件、样式和素材优先留在对应原型目录内。
- 不为单个原型随意修改 `src/common/`、全局主题或共享工具。
- 多步骤或高风险修改先拆成短任务，逐项处理并维护当前状态。
- 一次只处理一个明确问题；遇到构建、运行或验收失败，先定位原因再继续。
- 完成后必须通过预览验收；纯视觉、文案、布局和素材调整不要求测试驱动。

## 文件结构与命名

```text
src/prototypes/<name>/
├── index.tsx            # 必需
├── style.css            # 可选
├── components/          # 可选：原型内部共享组件
├── pages/               # 可选：多页面原型页面组件
├── assets/              # 可选：原型专属素材
├── canvas.excalidraw    # 可选：Excalidraw 画布文件，设计草图和流程图
└── canvas-assets/       # 可选：画布导出的图片资源
```

- 原型入口文件必须是 `index.tsx`。
- 原型目录名使用小写字母、数字、连字符，如 `order-review`。
- 当目录名为 `untitled`、`untitled-*` 或显示名为「未命名」时，开始生成实际内容前应更新为有意义的目录名和 `@name`。
- 本项目当前不产出独立 `components` 资源；原型内部组件放在对应原型目录下的 `components/`。

每个原型的 `index.tsx` 顶部建议包含面向用户的中文 `@name`，用于预览列表展示名：

```typescript
/**
 * @name 评审工作台
 */
```

## 画布文件

每个原型目录可选包含一个 Excalidraw 画布文件和对应的图片资源目录，用于设计探索阶段的草图和流程图：

```text
src/prototypes/<name>/
├── canvas.excalidraw    # 画布文件，固定文件名
└── canvas-assets/       # 画布导出的图片资源
    └── embed-<elementId>.png
```

- `canvas.excalidraw`：Excalidraw 画布文件，JSON 格式，用于原型草图、流程图和设计探索。文件名固定为 `canvas.excalidraw`，每个原型最多一个。由 canvas-workspace 技能管理。
- `canvas-assets/`：画布导出的图片资源目录，存放嵌入节点的截图和持久化图片，命名使用 kebab-case，如 `embed-<elementId>.png`。

### 与原型代码的关系

- 画布是设计探索阶段的产物，记录信息架构、交互路径和视觉方向的探索过程；原型代码是最终实现。
- 画布文件不参与构建，不会被 `scan-entries` 扫描为入口，也不影响 `check-app-ready.mjs` 验收。
- 画布文件参与设计决策追溯：审查阶段可读取 `canvas.excalidraw` 作为业务逻辑和设计意图的证据（见 `rules/prototype-review-guide.md` 的审查依据）。
- 画布上的原型预览节点尺寸与网页内部视口分开处理：节点可用较小可视尺寸避免占满画布，但网页仍按真实浏览器尺寸设计。

### 读写规则

涉及画布读取、写入、批注或截图时，激活 canvas-workspace 技能（`.claude/skills/canvas-workspace/SKILL.md`）。默认规则：

- 优先直接编辑 `.excalidraw` JSON，不依赖浏览器 CLI。
- 元素 `id` 必须唯一，尽量沿用现有文件的 ID 风格。
- 修改元素时同步更新 `version`、`versionNonce` 和 `updated`。
- 删除元素直接从 `elements` 移除，不设置 `isDeleted: true`，避免画布文件膨胀。
- 结构性改动后检查 `boundElements`、`containerId`、`startBinding`/`endBinding`、`groupIds` 等引用是否仍然存在。

## 多页面原型

单个原型可以包含多个页面，通过 URL hash 参数 `#page=<pageId>` 定位：

```text
/prototypes/express-app/#page=home
/prototypes/express-app/#page=detail
```

多页面仍属于同一个原型目录；页面组件放在原型内部的 `pages/`，跨页面共享组件放在原型内部的 `components/`。

使用公共 hook `src/common/useHashPage.ts`：

```typescript
import { useHashPage } from '../../common/useHashPage';

export default function MyApp() {
    const { page, setPage } = useHashPage('home');
    // page === 'home' | 'detail' | ...
}
```

- `pageId` 命名使用小写字母、数字、连字符。
- 不带 `#page=` 时自动使用 `defaultPage`。
- 此路由完全在原型内部，不影响构建。

参考实现：`src/prototypes/ref-app-home/index.tsx`。

## 依赖与样式

- React 与 Hooks 直接从 `react` 导入。
- 第三方库按需导入，新增依赖必须同步更新 `package.json`。
- 使用 Tailwind CSS V4 时，入口样式文件需包含：

```css
@import "tailwindcss";
```

- 使用主题 CSS Variables 时，按所选 `DESIGN.md` 和主题规则引入，不复制另一套 token。

## 验收流程

运行原型验收脚本：

```bash
node scripts/check-app-ready.mjs /prototypes/[原型目录]
```

关键返回字段：

- `status`: `READY` / `ERROR` / `TIMEOUT`。
- `targetUrl`: 本次验收目标地址。
- `errors`: 构建、运行时或页面加载错误列表。

错误处理：

- `ERROR`：按 `errors` 修复后重新执行验收脚本，直到通过。
- `TIMEOUT`：优先排查 dev server 启动、端口、长任务和运行时阻塞。
- 修复时先处理构建、启动和运行时报错，再处理交互与视觉问题；一次只修一个明确问题，修完重新验收。

## 最小清单

- [ ] `index.tsx` 完整存在。
- [ ] `index.tsx` 顶部有清晰的 `@name`。
- [ ] 占位原型已更新为有意义的目录名和显示名。
- [ ] 新增依赖已写入 `package.json`。
- [ ] `check-app-ready.mjs` 原型验收通过。

## 原型元数据 prototype.json

`prototype.json` 是原型目录下的结构化元数据事实源，用于自动化索引、检索和分类。文件名固定为 `prototype.json`，放在原型目录根下。

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `schemaVersion` | `1` | 是 | Schema 版本，当前固定为 `1` |
| `id` | `string` | 是 | 原型唯一标识，小写字母、数字、连字符，与目录名一致 |
| `name` | `string` | 是 | 原型展示名，面向用户的中文标题 |
| `description` | `string` | 否 | 原型描述，概括用途和内容 |
| `tags` | `string[]` | 否 | 标签数组，用于分类和检索 |
| `pages` | `Array<{id, title}>` | 否 | 多页面原型的页面列表，`id` 为小写字母/数字/连字符 |
| `defaultPageId` | `string` | 否 | 默认页面 id，需在 `pages` 中存在；有多页面时建议显式指定 |
| `variant` | `ThemeVariant` | 否 | 主题变体，复用 `src/common/theme-schema.ts` 的 5 种枚举值 |
| `createdAt` | `string` | 否 | 创建时间，ISO 8601 格式 |
| `updatedAt` | `string` | 否 | 更新时间，ISO 8601 格式 |

类型定义和运行时校验见 `src/common/prototype-schema.ts`，导出 `PrototypeMeta` 接口、`validatePrototypeMeta()` 校验函数和 `PROTOTYPE_META_FILENAME` 常量。

### 与 @name 注释的关系

- `prototype.json` 优先：存在 `prototype.json` 时，`name` 字段作为原型展示名的事实源。
- 无 `prototype.json` 时回退到 `index.tsx` 顶部 `@name` 注释提取展示名。
- 新建原型时建议同时维护 `prototype.json` 和 `@name`，保持两者一致；自动化索引以 `prototype.json` 为准。

### 最小示例

```json
{
  "schemaVersion": 1,
  "id": "order-review",
  "name": "评审工作台",
  "description": "订单评审工作台原型，支持列表筛选、详情查看和批量操作。",
  "tags": ["工作台", "订单", "评审"],
  "pages": [
    { "id": "list", "title": "订单列表" },
    { "id": "detail", "title": "订单详情" }
  ],
  "defaultPageId": "list",
  "variant": "dashboard"
}
```

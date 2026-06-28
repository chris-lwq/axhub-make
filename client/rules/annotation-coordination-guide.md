# 批注与标注协调机制

## 概述

Axhub Make 的批注（annotation）和标注（label/marker）是两套协同的定位系统：
- **批注**：通过 `@axhub/annotation` 运行时在原型页面上叠加的说明性内容，存储在 `annotation-source.json`
- **标注**：原型代码中通过 `data-annotation-id` 或 `elementKey` 属性标记的可定位元素

两者必须保持一致的定位契约，否则批注会找不到目标元素或定位漂移。

## 定位方式统一

### 1. 优先级

原型元素的可定位性按以下优先级匹配：

| 优先级 | 属性 | 说明 | 示例 |
|--------|------|------|------|
| 1 | `data-annotation-id` | 批注专用定位 ID，最稳定 | `<div data-annotation-id="hero-section">` |
| 2 | `elementKey` | 通用元素键，用于配置面板和数据绑定 | `<div elementKey="hero">` |
| 3 | `id` | 原生 HTML id，仅当无上述属性时回退 | `<div id="hero">` |
| 4 | CSS 选择器 | `annotation-source.json` 中的 `locator.selectors` | `[".hero-section"]` |

### 2. 命名规范

- `data-annotation-id` 和 `elementKey` 的值必须使用 kebab-case（小写字母、数字、连字符）
- 同一页面内唯一
- 建议与组件语义对齐（如 `hero-section`、`pricing-card`、`cta-button`）

### 3. annotation-source.json 结构

```json
{
  "documentVersion": 1,
  "format": "axhub-annotation-source",
  "data": {
    "version": 2,
    "prototypeName": "prototype-slug",
    "pageId": "page-id",
    "updatedAt": 1779667200000,
    "nodes": [
      {
        "id": "node-id",
        "index": 1,
        "title": "节点标题",
        "pageId": "page-id",
        "locator": {
          "selectors": ["[data-annotation-id=\"node-id\"]"],
          "elementKey": "node-id"
        },
        "aiPrompt": "AI 提示词",
        "annotationText": "批注正文（Markdown）",
        "hasMarkdown": true,
        "color": "#D97706",
        "images": [],
        "createdAt": 1779667200000,
        "updatedAt": 1779667200000
      }
    ]
  }
}
```

## 同步策略

### 批注修改后标注的同步

当用户在批注运行时修改了节点（新增、删除、移动、改标题）后，需要同步回原型代码：

| 场景 | 同步动作 |
|------|----------|
| 新增批注节点 | 在原型对应位置添加 `data-annotation-id="<node-id>"` 属性 |
| 删除批注节点 | 移除原型中对应的 `data-annotation-id`（元素本身保留） |
| 移动批注节点 | 更新 `annotation-source.json` 的 `locator.selectors`，不改原型代码 |
| 修改批注标题 | 仅更新 `annotation-source.json` 的 `title`，不改原型代码 |

### 原型修改后批注的同步

当原型代码重构（如改 class 名、调整 DOM 结构）后，批注定位可能失效：

| 场景 | 同步动作 |
|------|----------|
| 元素 class 改名 | 更新 `locator.selectors`，优先用 `data-annotation-id` 定位避免此问题 |
| 元素删除 | 在 `annotation-source.json` 中标记节点为 `orphan: true`，不自动删除 |
| 元素移动到其他页面 | 更新节点的 `pageId` |
| 元素拆分为多个 | 保留原 `data-annotation-id` 在主元素上，子元素不加该属性 |

## 协调规则

1. **双向唯一性**：`data-annotation-id` 的值必须与 `annotation-source.json` 中 `node.id` 一一对应
2. **防御性定位**：`locator.selectors` 应包含至少 2 个选择器（`data-annotation-id` 优先 + class 回退），避免单一选择器失效
3. **页面隔离**：批注节点的 `pageId` 必须与原型 hash 路由的 pageId 一致（见 `useHashPage`）
4. **版本兼容**：`annotation-source.json` 的 `documentVersion` 和 `data.version` 变更时需提供迁移逻辑
5. **不污染视觉**：`data-annotation-id` 和 `elementKey` 是纯定位属性，不影响样式和交互

## 与 Axure API 的关系

当原型需要接入 Axure 时，批注节点可通过 `AxureHandle.dataList` 暴露给外部：

```typescript
const dataList: DataDesc[] = [
  {
    name: 'annotation_nodes',
    desc: '批注节点列表',
    keys: annotationNodes.map(n => ({ name: n.id, desc: n.title }))
  }
];
```

外部系统可通过 `getVar('annotation_nodes')` 读取批注数据，通过 `fireAction('highlight_annotation', nodeId)` 高亮指定批注。

## 验收检查

在 `check-app-ready` 的主题检查之外，原型验收时应额外检查：

1. 所有 `annotation-source.json` 中的 `locator.selectors` 能在原型页面中匹配到元素
2. 所有 `data-annotation-id` 值在 `annotation-source.json` 中有对应节点（无孤儿属性）
3. 批注节点的 `pageId` 在原型的 hash 路由 pages 列表中存在

## 交叉引用

- 批注运行时：`@axhub/annotation` 依赖
- 原型路由：`src/common/useHashPage.ts`
- Axure 集成：`rules/axure-api-guide.md`
- 原型开发：`rules/prototype-development-guide.md`
- 标注演示：`src/prototypes/annotation-demo/`

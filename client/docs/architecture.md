# 架构说明

本文用文字和 ASCII 图描述 Axhub Make client 的整体架构，覆盖分层、运行时数据、构建流水线、AI Agent 工作流、主题系统、Axure 集成契约和安全机制。面向想快速理解项目全貌的开发者和 Agent。

## 1. 项目分层架构

项目按职责分层，每层只依赖比自己更基础的层，不反向依赖。

```text
┌─────────────────────────────────────────────────────────────────┐
│  rules/                       Agent 工作规则（事实源，不参与构建）  │
│  AGENTS.md / CLAUDE.md        Agent 入口说明                       │
├─────────────────────────────────────────────────────────────────┤
│  src/prototypes/<name>/       原型页面（隔离边界，自包含）          │
│  src/themes/<slug>/           主题与设计规范（DESIGN.md 事实源）    │
│  src/resources/               项目资料、文档、数据样例              │
├─────────────────────────────────────────────────────────────────┤
│  src/common/                  公共运行时、类型和工具                │
│    ├── ThemeProvider/         主题 Token → CSS 变量消费通道         │
│    ├── ThemeShell/            主题演示页外壳                        │
│    ├── DesignMdBatchShowcase/ 主题展示组件                          │
│    ├── side-menu/             侧边栏导航                            │
│    ├── axure-types.ts         Axure 渲染引擎共用类型                 │
│    ├── config-panel-types.ts  配置面板类型（ConfigItem 基础）       │
│    ├── createThemePage.tsx    主题入口工厂                          │
│    └── useHashPage.ts         多页面 hash 路由 hook                 │
├─────────────────────────────────────────────────────────────────┤
│  vite-plugins/                Vite 插件（dev server 行为）          │
│    ├── clientPreviewPlugin.ts 预览路由、HTML 模板、HMR              │
│    ├── websocketPlugin.ts     WebSocket 通信、Chrome 导出上传       │
│    ├── injectStablePageIds.ts 稳定页面 ID 注入                      │
│    └── portOccupancy.ts       端口占用检测                          │
├─────────────────────────────────────────────────────────────────┤
│  scripts/                     构建与运维脚本                        │
│    ├── scan-entries.js        入口扫描                              │
│    ├── build-all.js           并行构建                              │
│    ├── check-app-ready.mjs    原型/主题验收                         │
│    ├── sync-project-metadata.mjs  项目 metadata 同步               │
│    └── *-converter.mjs        外部项目导入转换                      │
├─────────────────────────────────────────────────────────────────┤
│  .axhub/make/                 本地运行数据和项目 metadata           │
└─────────────────────────────────────────────────────────────────┘
```

分层依赖方向：`rules/` 约束 Agent 行为不参与构建；`src/prototypes|themes|resources` 依赖 `src/common`；`src/common` 只依赖 React 和第三方库；`vite-plugins` 和 `scripts` 横切所有 `src/` 层。

## 2. .axhub/make/ 文件关系

`.axhub/make/` 存放项目身份 marker 和本地运行时数据。文件分三类：事实源、派生缓存、运行记录。派生缓存可由脚本重新生成，不应作为项目身份来源。

```text
┌──────────────────────────────────────────────────────────────┐
│  事实源                                                       │
│  client.json  ── project.id / project.name（项目身份唯一来源）│
└────────────┬─────────────────────────────────────────────────┘
             │ 派生
             v
┌──────────────────────────────────────────────────────────────┐
│  派生缓存（可由 sync-project-metadata / scan-entries 重建）    │
│  project.json       资源 metadata、导航顺序、写入目标          │
│  entries.json       构建/入口扫描缓存（schema v2）             │
│  sidebar-tree.json  侧边栏树（模板初始 + 用户自定义）          │
│  .dev-server-info.json   dev server 运行信息（含 wsToken）     │
│  .admin-server-info.json admin server 运行信息                 │
└────────────┬─────────────────────────────────────────────────┘
             │ 运行时写入
             v
┌──────────────────────────────────────────────────────────────┐
│  运行记录和产物（不参与配置同步，保持本地忽略）                 │
│  sessions/      会话记录                                       │
│  exports/       导出产物                                       │
│  edit-history/  编辑历史                                       │
│  artifacts/     构建产物                                       │
└──────────────────────────────────────────────────────────────┘
```

模板提交边界：官方 client 模板只提交 `client.json`、`README.md` 和 `sidebar-tree.json`，其它运行缓存、记录和产物保持本地忽略。

## 3. 构建流水线

构建分三步：扫描入口 → 并行构建 → 输出到 `dist/`。入口扫描在构建前总是重新执行，保证 `entries.json` 新鲜且确定。

```text
  scan-entries.js                    build-all.js                      dist/
  ┌────────────┐                    ┌──────────────┐                ┌──────────┐
  │ 扫描        │  写入 entries.json │ 重新扫描      │  并行构建       │ 清空重建  │
  │ prototypes  │ ─────────────────> │ + 读取入口    │ ──────────────> │ dist/    │
  │ themes      │                    │ 派发 worker   │  每个 ENTRY_KEY │          │
  └────────────┘                    └──────────────┘  独立 vite build └──────────┘
```

并行构建细节（`scripts/build-all.js`）：

- 并发数：`min(8, max(2, os.cpus().length))`。
- 每个 worker 从共享队列拉取入口，通过 `ENTRY_KEY` 环境变量传给 `vite build`。
- 任一入口失败后停止派发新任务，但进行中的任务会继续完成，随后以非零码退出。
- 构建前清空 `dist/`，避免残留旧产物。

## 4. AI Agent 工作流

Agent 从需求到交付按阶段推进，每个阶段有验收门槛，允许回退。详细规则见 `rules/workflow-orchestration.md`。

```text
  需求对齐          设计对齐          开发             验收              审查              导出
  ┌──────┐         ┌──────┐         ┌──────┐        ┌──────────┐      ┌──────────┐      ┌──────┐
  │ 收敛  │ ──────> │ 确认  │ ──────> │ 实现  │ ─────> │check-app │ ───> │ui-review │ ───> │Axure │
  │ 做什么│         │DESIGN│         │ 原型  │        │ -ready   │      │proto-    │      │ 导出 │
  │      │         │ .md  │         │ 代码  │        │ =READY   │      │review    │      │      │
  └──────┘         └──────┘         └──────┘        └──────────┘      └──────────┘      └──────┘
      ^                ^                 ^                 ^                 ^              ^
      │                │                 │                 │                 │              │
      └────────────────┴─────────────────┴─────────────────┴─────────────────┘              │
                              任意阶段发现方向问题均可回退                                      │
                                                                                              │
                                          导入场景：AI Studio / V0 / Chrome 导出 ──────────────┘
```

各阶段对应规则：

| 阶段 | 规则 | 验收门槛 |
|------|------|----------|
| 需求对齐 | `rules/requirements-alignment-guide.md` | 用户确认目标用户、范围、验收重点 |
| 设计对齐 | `rules/requirements-alignment-guide.md`、`rules/theme-guide.md` | 用户确认 `DESIGN.md` |
| 开发 | `rules/prototype-development-guide.md`、`rules/axure-api-guide.md` | `index.tsx` 完整，`@name` 清晰 |
| 验收 | `scripts/check-app-ready.mjs` | `status === 'READY'` |
| 审查 | `rules/ui-review-guide.md`、`rules/prototype-review-guide.md` | `.spec/ui-review.md` 和 `.spec/prototype-review.md` 写入 |
| 导出 | `rules/axure-export-workflow.md` | 导出检测通过 |
| 导入 | `rules/ai-studio-project-converter.md`、`rules/v0-project-converter.md` | 转换后通过 `check-app-ready.mjs` |

## 5. 主题系统

主题系统以 `theme.json` 为运行时事实源，通过 `ThemeProvider` 映射为标准 `--axhub-*` CSS 变量，原型和主题演示页都消费这些变量。`DESIGN.md` 是设计规范事实源，`theme.json` 是其结构化摘要。

```text
  ┌─────────────────────────────────────────────────────────────┐
  │  src/themes/<slug>/                                         │
  │    DESIGN.md  ────── 设计规范事实源（品牌、色彩、字体、规则） │
  │    theme.json ────── 结构化摘要（identity/tokens/display）   │
  │    assets/tokens.json  轻量 token 快照                       │
  │    style.css  ─────── 演示页样式（.dmb-page --dmb-* 变量）   │
  │    tw.css     ─────── Tailwind v4 主题片段                   │
  │    index.tsx  ─────── 演示页入口                             │
  └──────────────┬──────────────────────────────────────────────┘
                 │ theme.json 导入
                 v
  ┌─────────────────────────────────────────────────────────────┐
  │  src/common/createThemePage.tsx  主题入口工厂                │
  │    getThemeTokens(theme)  ── 抽取标准 ThemeTokens            │
  │    buildThemeCssVariables(tokens)  ── 映射为 CSS 变量        │
  │    <ThemeProvider theme={themeData} global>  ── 挂到 :root   │
  └──────────────┬──────────────────────────────────────────────┘
                 │ --axhub-* CSS 变量
                 v
  ┌─────────────────────────────────────────────────────────────┐
  │  消费侧                                                      │
  │    主题演示页（DesignMdBatchShowcase）                       │
  │    原型页面（var(--axhub-*) 或 useTheme().tokens）           │
  └─────────────────────────────────────────────────────────────┘
```

`createThemePage` 工厂把 80+ 主题重复的 `index.tsx` 模板提取为单一函数，主题目录只需保留 `theme.json` + `DESIGN.md` + `style.css` + 资源文件。工厂默认用 `global` 模式把 `--axhub-*` 挂到 `:root`，让主题页本身和子组件都能消费。

标准 CSS 变量命名（原型消费侧契约，定义在 `AXHUB_TOKEN_NAMES`）：

- 颜色：`--axhub-accent`、`--axhub-accent-contrast`、`--axhub-ink`、`--axhub-ink-muted`、`--axhub-ink-subtle`、`--axhub-bg`、`--axhub-surface`、`--axhub-surface-hover`、`--axhub-border`、`--axhub-link`
- 圆角：`--axhub-radius-control`、`--axhub-radius-card`、`--axhub-radius-preview`、`--axhub-radius-pill`
- 间距：`--axhub-spacing-xs/sm/md/lg/xl/2xl/section`
- 字体：`--axhub-font-display`、`--axhub-font-body`、`--axhub-font-mono`

无主题时 `ThemeProvider` 回退到 `DEFAULT_TOKENS`（中性 saas-devtool 风格），保证原型仍可渲染。

## 6. Axure 集成契约

原型默认是普通 React 组件；只有需要外部接管、配置、数据、事件或动作时，才通过 `forwardRef` 暴露 `AxureHandle`。类型定义统一在 `src/common/axure-types.ts`。

```text
  ┌──────────────────────────────────────────────────────────┐
  │  AxureProps（组件入参）                                   │
  │    data?        外部数据源                                │
  │    config?      配置项值                                  │
  │    onEvent?     事件回调（payload 必须是字符串）           │
  │    container?   挂载容器                                  │
  └──────────────────────────────────────────────────────────┘
                            ^
                            │ forwardRef + useImperativeHandle
                            v
  ┌──────────────────────────────────────────────────────────┐
  │  AxureHandle（通过 ref 暴露给外部）                       │
  │    getVar(name)        读取内部变量                       │
  │    fireAction(name, params?)  触发动作（params 字符串）   │
  │    eventList[]         支持的事件列表                     │
  │    actionList[]        支持的动作列表                     │
  │    varList[]           暴露的变量列表（snake_case）       │
  │    configList[]        配置项列表（ConfigItem）           │
  │    dataList[]          数据项列表                         │
  └──────────────────────────────────────────────────────────┘
```

### ConfigItem 类型统一

`ConfigItem` 复用 `src/common/config-panel-types.ts` 的 `AttributeComponentProps` 作为基础结构，在此收紧 `type` 字段为 Axure 支持的组件类型联合，保证与配置面板类型一致，消除重复定义。

```text
  AttributeComponentProps（config-panel-types.ts，通用基础）
         │
         │ Omit<..., 'type'|'children'> & { type?: AxureType; children?: ConfigItem[] }
         v
  ConfigItem（axure-types.ts，Axure 收紧版）
    type: group | input | inputNumber | checkbox | slider | select |
          autoComplete | colorPicker | arrayData | table | map |
          fontSetting | lineSetting | pointSetting | collapse
```

### 强制规则

- 事件 `payload` 和动作 `params` 必须是字符串，复杂数据用 `JSON.stringify()`。
- 变量名使用 snake_case，`getVar(name)` 返回值必须与 `varList` 命名一致。
- `eventList`/`actionList`/`varList`/`configList`/`dataList` 必须与实际实现一致。
- 仅在明确需要 Axure API 时引入 `forwardRef` 和 `useImperativeHandle`，不为了通过导出检测强行引入。

详细用法和代码模板见 `rules/axure-api-guide.md`。

## 7. 安全机制

### postMessage 通信

预览页通过 `window.parent.postMessage` 向外层（管理端）通知预览更新。当前实现使用 `'*'` 作为 targetOrigin，依赖运行时同源嵌入约束。

```text
  ┌─────────────────┐  postMessage({type:'AXHUB_PREVIEW_UPDATED'})  ┌─────────────────┐
  │  预览 iframe     │ ───────────────────────────────────────────> │  管理端外层窗口  │
  │  (clientPreview) │                                              │  (admin)        │
  └─────────────────┘                                              └─────────────────┘
```

触发时机（见 `vite-plugins/clientPreviewPlugin.ts` 的 `createPreviewLoader`）：

- 首次渲染后。
- HMR 热更新后（`import.meta.hot.accept` 回调）。

### WebSocket token 认证

dev server 的 WebSocket（`/ws`）和 HTTP API（`/api/ws/clients`、`/api/ws/send`）支持 token 认证，避免本地端口被未授权访问。

```text
  客户端连接 /ws?token=<wsToken>
         │
         v
  ┌──────────────────────────────────────────────────────┐
  │  getExpectedWsToken()                                │
  │    1. process.env.AXHUB_WS_TOKEN（优先）             │
  │    2. .axhub/make/.dev-server-info.json 的 wsToken   │
  │    无 token 时放行（本地开发默认不启用认证）          │
  └────────────┬─────────────────────────────────────────┘
               │
               v
  ┌──────────────────────────────────────────────────────┐
  │  isWsRequestAuthorized(req)                          │
  │    URL query token  或  x-ws-token 请求头            │
  │    匹配 expectedToken 才放行                          │
  └──────────────────────────────────────────────────────┘
```

认证细节（见 `vite-plugins/websocketPlugin.ts`）：

- `handleUpgrade` 阶段校验 URL query 的 `token`，不匹配则 `socket.destroy()`。
- HTTP API 用 `isWsRequestAuthorized` 校验 query token 或 `x-ws-token` 请求头，不匹配返回 401。
- 未配置 `wsToken` 时放行，保持本地开发的零配置体验。

### 路径安全

WebSocket 处理 Chrome 导出上传时，对所有外部传入的路径做安全校验（见 `isSafeName`、`isSafeRelativePath`）：

- 拒绝包含 `..`、`/`、`\` 的名称段。
- 拒绝以 `/` 或 `~` 开头的相对路径。
- 解析后的最终路径必须在 `src/prototypes/` 或临时目录内，不允许逃逸。

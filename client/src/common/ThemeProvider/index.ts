/**
 * ThemeProvider - 主题 Token 到原型的消费通道
 *
 * 核心能力：
 * - 将 theme.json 的 tokens 映射为标准 CSS 变量（--axhub-*），原型通过 var() 引用
 * - 通过 React Context 暴露当前主题 token，原型可用 useTheme() 在 JS 中读取
 * - 支持运行时切换主题（无需重新构建）
 *
 * 标准 CSS 变量命名规范（原型消费侧）：
 *   颜色：--axhub-accent / --axhub-accent-contrast / --axhub-ink / --axhub-ink-muted /
 *         --axhub-ink-subtle / --axhub-bg / --axhub-surface / --axhub-surface-hover /
 *         --axhub-border / --axhub-link
 *   圆角：--axhub-radius-control / --axhub-radius-card / --axhub-radius-preview / --axhub-radius-pill
 *   间距：--axhub-spacing-xs/sm/md/lg/xl/2xl/section
 *   字体：--axhub-font-display / --axhub-font-body / --axhub-font-mono
 *
 * 用法：
 *   <ThemeProvider theme={themeJson}>
 *     <MyPrototype />
 *   </ThemeProvider>
 *
 *   // 原型 CSS 中：
 *   .btn { background: var(--axhub-accent); color: var(--axhub-accent-contrast); }
 *
 *   // 原型 JS 中：
 *   const { tokens } = useTheme();
 *   tokens.accent // '#5e6ad2'
 */

export { ThemeProvider, useTheme, getThemeTokens, buildThemeCssVariables, AXHUB_TOKEN_NAMES } from './ThemeProvider';
export type {
  ThemeProviderProps,
  ThemeTokens,
  ThemePaletteToken,
  ThemeRadiusToken,
  ThemeSpacingToken,
  ThemeTypographyToken,
  ThemeContextValue,
  ThemeJsonShape,
} from './ThemeProvider';

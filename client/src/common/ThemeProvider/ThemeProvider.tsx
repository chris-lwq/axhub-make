/**
 * ThemeProvider 实现 - 主题 Token 到原型的消费通道
 *
 * 将 theme.json 的 tokens 映射为标准 --axhub-* CSS 变量，
 * 并通过 React Context 暴露给原型消费。
 */

import React, { createContext, useContext, useMemo, CSSProperties } from 'react';

// ============ 主题 JSON 形状（最小子集，兼容现有 theme.json） ============

export interface ThemePaletteSwatch {
  color: string;
  labelZh?: string;
  labelEn?: string;
  textColor?: string;
}

export interface ThemeJsonShape {
  identity?: {
    slug?: string;
    brand?: string;
    titleZh?: string;
    titleEn?: string;
  };
  tokens?: {
    palette?: string[] | ThemePaletteSwatch[];
    typography?: {
      display?: string;
      body?: string;
      mono?: string;
      hints?: string[];
    };
    radius?: {
      control?: string;
      card?: string;
      preview?: string;
      pill?: string;
      source?: string;
    };
    spacing?: Record<string, string>;
  };
  display?: {
    brand?: string;
    brandAlias?: string;
    description?: string;
    descriptionEn?: string;
    variant?: string;
    distributionTags?: string[];
    fontStylesheets?: string[];
    palette?: (string | ThemePaletteSwatch)[];
    radius?: {
      control?: string;
      card?: string;
      preview?: string;
      pill?: string;
      source?: string;
    };
    spacing?: Record<string, string>;
    typography?: string[];
    previewImages?: Array<{ type: string; path: string }>;
    shadows?: Array<{ label: string; value: string; description?: string; cssValue?: string }>;
    borders?: Array<{ label: string; value: string; description?: string; cssValue?: string }>;
    panels?: Array<{ title: string; eyebrow: string; body: string }>;
    usageGuidance?: { do: string[]; dont: string[] };
  };
  source?: Record<string, unknown>;
}

// ============ 标准 Token 类型 ============

export interface ThemePaletteToken {
  accent: string;
  accentContrast: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  bg: string;
  surface: string;
  surfaceHover: string;
  border: string;
  link: string;
}

export interface ThemeRadiusToken {
  control: string;
  card: string;
  preview: string;
  pill: string;
}

export interface ThemeSpacingToken {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
  xxl: string;
  section: string;
}

export interface ThemeTypographyToken {
  display: string;
  body: string;
  mono: string;
}

export interface ThemeTokens {
  palette: ThemePaletteToken;
  radius: ThemeRadiusToken;
  spacing: ThemeSpacingToken;
  typography: ThemeTypographyToken;
  variant: string;
  brand: string;
}

// ============ 标准 CSS 变量名（原型消费侧契约） ============

export const AXHUB_TOKEN_NAMES = {
  accent: '--axhub-accent',
  accentContrast: '--axhub-accent-contrast',
  ink: '--axhub-ink',
  inkMuted: '--axhub-ink-muted',
  inkSubtle: '--axhub-ink-subtle',
  bg: '--axhub-bg',
  surface: '--axhub-surface',
  surfaceHover: '--axhub-surface-hover',
  border: '--axhub-border',
  link: '--axhub-link',
  radiusControl: '--axhub-radius-control',
  radiusCard: '--axhub-radius-card',
  radiusPreview: '--axhub-radius-preview',
  radiusPill: '--axhub-radius-pill',
  spacingXs: '--axhub-spacing-xs',
  spacingSm: '--axhub-spacing-sm',
  spacingMd: '--axhub-spacing-md',
  spacingLg: '--axhub-spacing-lg',
  spacingXl: '--axhub-spacing-xl',
  spacing2xl: '--axhub-spacing-2xl',
  spacingSection: '--axhub-spacing-section',
  fontDisplay: '--axhub-font-display',
  fontBody: '--axhub-font-body',
  fontMono: '--axhub-font-mono',
} as const;

// ============ 默认 Token（中性 fallback，确保原型无主题时也可渲染） ============

const DEFAULT_TOKENS: ThemeTokens = {
  palette: {
    accent: '#5e6ad2',
    accentContrast: '#ffffff',
    ink: '#0f1011',
    inkMuted: '#62666d',
    inkSubtle: '#8a8f98',
    bg: '#ffffff',
    surface: '#f7f8f8',
    surfaceHover: '#eef0f2',
    border: '#e5e7eb',
    link: '#5e69d1',
  },
  radius: { control: '8px', card: '12px', preview: '16px', pill: '9999px' },
  spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px', xxl: '48px', section: '96px' },
  typography: {
    display: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    body: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  variant: 'saas-devtool',
  brand: 'Axhub',
};

// ============ 工具函数 ============

function resolveColor(swatch: string | ThemePaletteSwatch | undefined): string {
  if (!swatch) return '';
  if (typeof swatch === 'string') return swatch;
  return swatch.color || '';
}

function pickContrastColor(accent: string, swatches: (string | ThemePaletteSwatch)[]): string {
  // 优先从 palette 中找 accent 对应 swatch 的 textColor
  const match = swatches.find((s) => resolveColor(s).toLowerCase() === accent.toLowerCase());
  if (match && typeof match !== 'string' && match.textColor) return match.textColor;
  // 简单亮度推断
  const hex = accent.replace('#', '');
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.55 ? '#0f1011' : '#ffffff';
  }
  return '#ffffff';
}

/**
 * 从 theme.json 提取标准 ThemeTokens。
 * 兼容 tokens.* 和 display.* 两种位置（display 优先，因为它是展示用的最终值）。
 */
export function getThemeTokens(theme: ThemeJsonShape | undefined | null): ThemeTokens {
  if (!theme) return DEFAULT_TOKENS;

  const displayPalette = theme.display?.palette ?? theme.tokens?.palette ?? [];
  const swatches = (displayPalette as (string | ThemePaletteSwatch)[]).filter(Boolean);
  const paletteColors = swatches.map(resolveColor).filter(Boolean);

  const radius = theme.display?.radius ?? theme.tokens?.radius ?? {};
  const spacing = theme.display?.spacing ?? theme.tokens?.spacing ?? {};
  const typography = theme.tokens?.typography ?? {};
  const typographyHints = theme.display?.typography ?? typography.hints ?? [];

  // 颜色映射策略：palette 顺序通常为 [主色, 主色悬停, 辅助色, 强调色, 背景色, 表面色, 文本色, 边框色, ...]
  // 使用下标 + 语义回退
  const accent = paletteColors[0] || paletteColors[1] || DEFAULT_TOKENS.palette.accent;
  const accentContrast = pickContrastColor(accent, swatches);
  const ink = paletteColors[6] || paletteColors[0] || DEFAULT_TOKENS.palette.ink;
  const inkMuted = paletteColors[7] || ink;
  const inkSubtle = paletteColors[8] || inkMuted;
  const bg = paletteColors[4] || paletteColors[3] || DEFAULT_TOKENS.palette.bg;
  const surface = paletteColors[5] || bg;
  const surfaceHover = surface;
  const border = paletteColors[7] || DEFAULT_TOKENS.palette.border;
  const link = paletteColors[2] || paletteColors[1] || accent;

  // 间距映射：统一到 xs/sm/md/lg/xl/2xl/section
  const sp = spacing || {};
  const spacingToken: ThemeSpacingToken = {
    xs: sp.xs || sp.xxs || DEFAULT_TOKENS.spacing.xs,
    sm: sp.sm || sp.xs || DEFAULT_TOKENS.spacing.sm,
    md: sp.md || DEFAULT_TOKENS.spacing.md,
    lg: sp.lg || DEFAULT_TOKENS.spacing.lg,
    xl: sp.xl || DEFAULT_TOKENS.spacing.xl,
    xxl: sp.xxl || sp.xl || DEFAULT_TOKENS.spacing.xxl,
    section: sp.section || sp.xxl || DEFAULT_TOKENS.spacing.section,
  };

  return {
    palette: { accent, accentContrast, ink, inkMuted, inkSubtle, bg, surface, surfaceHover, border, link },
    radius: {
      control: radius.control || DEFAULT_TOKENS.radius.control,
      card: radius.card || DEFAULT_TOKENS.radius.card,
      preview: radius.preview || DEFAULT_TOKENS.radius.preview,
      pill: radius.pill || DEFAULT_TOKENS.radius.pill,
    },
    spacing: spacingToken,
    typography: {
      display: typography.display || typographyHints[0] || DEFAULT_TOKENS.typography.display,
      body: typography.body || typographyHints[1] || typographyHints[0] || DEFAULT_TOKENS.typography.body,
      mono: typography.mono || typographyHints[2] || DEFAULT_TOKENS.typography.mono,
    },
    variant: theme.display?.variant || DEFAULT_TOKENS.variant,
    brand: theme.identity?.brand || theme.identity?.titleZh || DEFAULT_TOKENS.brand,
  };
}

/**
 * 将 ThemeTokens 构建为 CSS 变量键值对，可挂到元素的 style 上。
 */
export function buildThemeCssVariables(tokens: ThemeTokens): Record<string, string> {
  return {
    [AXHUB_TOKEN_NAMES.accent]: tokens.palette.accent,
    [AXHUB_TOKEN_NAMES.accentContrast]: tokens.palette.accentContrast,
    [AXHUB_TOKEN_NAMES.ink]: tokens.palette.ink,
    [AXHUB_TOKEN_NAMES.inkMuted]: tokens.palette.inkMuted,
    [AXHUB_TOKEN_NAMES.inkSubtle]: tokens.palette.inkSubtle,
    [AXHUB_TOKEN_NAMES.bg]: tokens.palette.bg,
    [AXHUB_TOKEN_NAMES.surface]: tokens.palette.surface,
    [AXHUB_TOKEN_NAMES.surfaceHover]: tokens.palette.surfaceHover,
    [AXHUB_TOKEN_NAMES.border]: tokens.palette.border,
    [AXHUB_TOKEN_NAMES.link]: tokens.palette.link,
    [AXHUB_TOKEN_NAMES.radiusControl]: tokens.radius.control,
    [AXHUB_TOKEN_NAMES.radiusCard]: tokens.radius.card,
    [AXHUB_TOKEN_NAMES.radiusPreview]: tokens.radius.preview,
    [AXHUB_TOKEN_NAMES.radiusPill]: tokens.radius.pill,
    [AXHUB_TOKEN_NAMES.spacingXs]: tokens.spacing.xs,
    [AXHUB_TOKEN_NAMES.spacingSm]: tokens.spacing.sm,
    [AXHUB_TOKEN_NAMES.spacingMd]: tokens.spacing.md,
    [AXHUB_TOKEN_NAMES.spacingLg]: tokens.spacing.lg,
    [AXHUB_TOKEN_NAMES.spacingXl]: tokens.spacing.xl,
    [AXHUB_TOKEN_NAMES.spacing2xl]: tokens.spacing.xxl,
    [AXHUB_TOKEN_NAMES.spacingSection]: tokens.spacing.section,
    [AXHUB_TOKEN_NAMES.fontDisplay]: tokens.typography.display,
    [AXHUB_TOKEN_NAMES.fontBody]: tokens.typography.body,
    [AXHUB_TOKEN_NAMES.fontMono]: tokens.typography.mono,
  };
}

// ============ Context ============

export interface ThemeContextValue {
  tokens: ThemeTokens;
  theme: ThemeJsonShape | null;
}

const ThemeContext = createContext<ThemeContextValue>({
  tokens: DEFAULT_TOKENS,
  theme: null,
});

// ============ Provider ============

export interface ThemeProviderProps {
  /** theme.json 数据，或主题 slug（slug 模式需配合运行时主题注册） */
  theme?: ThemeJsonShape | null;
  /** 是否将 CSS 变量挂载到 :root（默认 false，挂载到 Provider 包裹元素） */
  global?: boolean;
  /** 包裹元素的 className */
  className?: string;
  children?: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  theme,
  global = false,
  className,
  children,
}) => {
  const tokens = useMemo(() => getThemeTokens(theme), [theme]);
  const cssVars = useMemo(() => buildThemeCssVariables(tokens), [tokens]);
  const contextValue = useMemo<ThemeContextValue>(() => ({ tokens, theme: theme ?? null }), [tokens, theme]);

  // global 模式：写入 :root（仅一次，随 tokens 变化更新）
  React.useEffect(() => {
    if (!global || typeof document === 'undefined') return;
    const root = document.documentElement;
    Object.entries(cssVars).forEach(([name, value]) => {
      root.style.setProperty(name, String(value));
    });
    return () => {
      Object.keys(cssVars).forEach((name) => {
        root.style.removeProperty(name);
      });
    };
  }, [cssVars, global]);

  if (global) {
    return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
  }

  const style = cssVars as CSSProperties;
  return (
    <ThemeContext.Provider value={contextValue}>
      <div className={className} style={style}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
};

// ============ Hook ============

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export default ThemeProvider;

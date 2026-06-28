/**
 * createThemePage - 主题入口工厂函数
 *
 * 将 80+ 主题重复的 index.tsx 模板提取为单一工厂，
 * 主题目录只需保留 theme.json + DESIGN.md + style.css + 资源文件。
 *
 * 用法（主题 index.tsx 仅需 3-5 行）：
 *
 *   import { createThemePage } from '../../common/createThemePage';
 *   import themeData from './theme.json';
 *   import './style.css';
 *   import previewImg from './assets/official-homepage.webp?url';
 *
 *   export default createThemePage(themeData, { previewImages: [{ url: previewImg }] });
 *
 * 也可不写 index.tsx，由构建脚本基于此工厂自动生成。
 */

import React from 'react';
import { DesignMdBatchShowcase, type BatchShowcaseConfig, type BatchPreviewImage } from './DesignMdBatchShowcase';
import { ThemeProvider, getThemeTokens, buildThemeCssVariables, type ThemeJsonShape } from './ThemeProvider';

export interface CreateThemePageOptions {
  /** 预览图片列表（已通过 Vite ?url 导入） */
  previewImages?: Array<{ type?: string; url: string }>;
  /** 额外的 Tab 内容 */
  tabs?: BatchShowcaseConfig extends { tabs?: infer T } ? T : never;
  /** 自定义 className */
  className?: string;
  /** 是否将主题 CSS 变量挂载到页面根（默认 true，让原型可消费 --axhub-* 变量） */
  exposeThemeTokens?: boolean;
}

type ThemeDisplayData = Omit<BatchShowcaseConfig, 'previewImages'> & {
  previewImages: Array<{ type: string; path: string }>;
};

/**
 * 从 theme.json 构建 BatchShowcaseConfig
 */
function buildShowcaseConfig(
  themeData: ThemeJsonShape & Record<string, any>,
  options: CreateThemePageOptions,
): BatchShowcaseConfig {
  const display = themeData.display as ThemeDisplayData | undefined;
  if (!display) {
    throw new Error('[createThemePage] theme.json 缺少 display 字段，无法生成展示页');
  }

  const previewImages: BatchPreviewImage[] = (options.previewImages ?? []).map((img, idx) => ({
    type: img.type ?? display.previewImages?.[idx]?.type ?? 'local-preview',
    url: img.url,
  }));

  // 若未显式提供 previewImages，回退到 display 中的 path（需主题自行确保可访问）
  if (previewImages.length === 0 && display.previewImages?.length) {
    display.previewImages.forEach((p) => {
      previewImages.push({ type: p.type, url: p.path });
    });
  }

  return {
    brand: display.brand,
    brandAlias: display.brandAlias,
    source: themeData.source,
    description: display.description,
    descriptionEn: display.descriptionEn,
    variant: display.variant,
    distributionTags: display.distributionTags,
    fontStylesheets: display.fontStylesheets,
    palette: display.palette,
    radius: display.radius,
    spacing: display.spacing,
    typography: display.typography,
    previewImages,
    usageGuidance: display.usageGuidance,
    shadows: display.shadows,
    borders: display.borders,
    panels: display.panels,
  };
}

/**
 * 主题入口工厂函数
 *
 * @param themeData theme.json 的导入数据
 * @param options 预览图片等运行时资源
 * @returns 可直接 export default 的 React 组件
 */
export function createThemePage(
  themeData: ThemeJsonShape & Record<string, any>,
  options: CreateThemePageOptions = {},
): React.FC {
  const config = buildShowcaseConfig(themeData, options);
  const exposeThemeTokens = options.exposeThemeTokens !== false;
  const tokens = exposeThemeTokens ? getThemeTokens(themeData) : null;
  const cssVars = tokens ? buildThemeCssVariables(tokens) : null;

  const Component: React.FC = () => {
    const showcase = <DesignMdBatchShowcase config={config} className={options.className} />;

    if (!cssVars) {
      return showcase;
    }

    // 通过 ThemeProvider 包裹，让主题展示页本身和子组件都能消费 --axhub-* 变量
    return (
      <ThemeProvider theme={themeData} global>
        {showcase}
      </ThemeProvider>
    );
  };

  // 保留 displayName 便于 React DevTools 调试
  Component.displayName = `ThemePage(${themeData?.identity?.slug ?? 'unknown'})`;

  return Component;
}

export default createThemePage;

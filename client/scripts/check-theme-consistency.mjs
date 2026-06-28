/**
 * 主题派生一致性校验
 *
 * 验证 DESIGN.md → theme.json → tokens.json → style.css 的派生一致性。
 * 可独立运行，也可被 check-app-ready.mjs 调用。
 *
 * 用法：
 *   node scripts/check-theme-consistency.mjs           # 检查所有主题
 *   node scripts/check-theme-consistency.mjs linear     # 检查指定主题
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateThemeJson } from '../src/common/theme-schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '..');
const themesDir = path.join(workspaceRoot, 'src', 'themes');

/**
 * @typedef {{ level: 'error'|'warning', theme: string, message: string }} ThemeIssue
 */

/**
 * 从 style.css 提取 CSS 变量值
 * @param {string} cssText
 * @returns {Record<string, string>}
 */
function extractCssVariables(cssText) {
  const vars = {};
  // 匹配 --var-name: value; 或 --var-name: value }
  const re = /(--[a-zA-Z0-9-]+)\s*:\s*([^;}]+)/g;
  let match;
  while ((match = re.exec(cssText)) !== null) {
    const name = match[1].trim();
    const value = match[2].trim();
    if (!vars[name]) {
      vars[name] = value;
    }
  }
  return vars;
}

/**
 * 从 DESIGN.md 提取颜色 hex 值（粗略）
 * @param {string} mdText
 * @returns {string[]}
 */
function extractHexColorsFromDesignMd(mdText) {
  const colors = new Set();
  const re = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
  let match;
  while ((match = re.exec(mdText)) !== null) {
    colors.add(match[0].toLowerCase());
  }
  return Array.from(colors);
}

/**
 * 检查单个主题的派生一致性
 * @param {string} themeSlug
 * @returns {ThemeIssue[]}
 */
function checkTheme(themeSlug) {
  const issues = [];
  const themeDir = path.join(themesDir, themeSlug);
  const themeJsonPath = path.join(themeDir, 'theme.json');
  const designMdPath = path.join(themeDir, 'DESIGN.md');
  const tokensPath = path.join(themeDir, 'assets', 'tokens.json');
  const styleCssPath = path.join(themeDir, 'style.css');

  // 1. 必需文件存在性
  if (!fs.existsSync(themeJsonPath)) {
    issues.push({ level: 'error', theme: themeSlug, message: '缺少 theme.json' });
    return issues;
  }

  let themeData;
  try {
    themeData = JSON.parse(fs.readFileSync(themeJsonPath, 'utf8'));
  } catch (e) {
    issues.push({ level: 'error', theme: themeSlug, message: `theme.json 解析失败: ${e.message}` });
    return issues;
  }

  // 2. variant 枚举与 spacing 规范校验
  const schemaIssues = validateThemeJson(themeData);
  for (const issue of schemaIssues) {
    issues.push({ level: issue.level, theme: themeSlug, message: `${issue.path}: ${issue.message}` });
  }

  // 3. DESIGN.md 存在性
  const hasDesignMd = fs.existsSync(designMdPath);
  if (!hasDesignMd) {
    issues.push({ level: 'warning', theme: themeSlug, message: '缺少 DESIGN.md（主题事实源）' });
  }

  // 4. tokens.json 与 theme.json 的 palette 一致性
  if (fs.existsSync(tokensPath)) {
    try {
      const tokensData = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
      const themePalette = themeData?.tokens?.palette || themeData?.display?.palette || [];
      const themeColors = themePalette
        .map((p) => (typeof p === 'string' ? p : p?.color))
        .filter(Boolean)
        .map((c) => c.toLowerCase());

      const tokenColors = Array.isArray(tokensData?.palette)
        ? tokensData.palette.map((c) => (typeof c === 'string' ? c : c?.color)?.toLowerCase()).filter(Boolean)
        : [];

      // 检查 theme.json 的主色是否出现在 tokens.json 中
      if (themeColors.length > 0 && tokenColors.length > 0) {
        const primaryColor = themeColors[0];
        if (!tokenColors.includes(primaryColor)) {
          issues.push({
            level: 'warning',
            theme: themeSlug,
            message: `theme.json 主色 ${primaryColor} 未在 tokens.json 中找到，可能派生不一致`,
          });
        }
      }
    } catch (e) {
      issues.push({ level: 'warning', theme: themeSlug, message: `tokens.json 解析失败: ${e.message}` });
    }
  }

  // 5. style.css 与 theme.json 的颜色一致性
  if (fs.existsSync(styleCssPath)) {
    const cssText = fs.readFileSync(styleCssPath, 'utf8');
    const cssVars = extractCssVariables(cssText);

    // 检查 --dmb-accent 是否与 theme.json 主色一致
    const themePalette = themeData?.display?.palette || themeData?.tokens?.palette || [];
    const themeColors = themePalette
      .map((p) => (typeof p === 'string' ? p : p?.color))
      .filter(Boolean)
      .map((c) => c.toLowerCase());

    const cssAccent = cssVars['--dmb-accent']?.toLowerCase();
    if (cssAccent && themeColors.length > 0) {
      // accent 应该是 theme palette 中的某个颜色
      if (!themeColors.includes(cssAccent)) {
        issues.push({
          level: 'warning',
          theme: themeSlug,
          message: `style.css 的 --dmb-accent (${cssAccent}) 不在 theme.json palette 中`,
        });
      }
    }

    // 检查 spacing 一致性
    const themeSpacing = themeData?.display?.spacing || themeData?.tokens?.spacing || {};
    for (const key of ['xs', 'sm', 'md', 'lg', 'xl', 'xxl']) {
      const themeVal = themeSpacing[key];
      const cssVal = cssVars[`--dmb-spacing-${key}`];
      if (themeVal && cssVal && themeVal !== cssVal) {
        issues.push({
          level: 'warning',
          theme: themeSlug,
          message: `spacing.${key} 不一致：theme.json=${themeVal}，style.css=${cssVal}`,
        });
      }
    }
  } else {
    issues.push({ level: 'warning', theme: themeSlug, message: '缺少 style.css' });
  }

  // 6. DESIGN.md 颜色与 theme.json palette 交叉检查（信息性）
  if (hasDesignMd) {
    const mdText = fs.readFileSync(designMdPath, 'utf8');
    const mdColors = extractHexColorsFromDesignMd(mdText);
    const themePalette = themeData?.display?.palette || themeData?.tokens?.palette || [];
    const themeColors = themePalette
      .map((p) => (typeof p === 'string' ? p : p?.color))
      .filter(Boolean)
      .map((c) => c.toLowerCase());

    if (themeColors.length > 0 && mdColors.length > 0) {
      const missingInTheme = themeColors.filter((c) => !mdColors.includes(c));
      if (missingInTheme.length === themeColors.length) {
        issues.push({
          level: 'warning',
          theme: themeSlug,
          message: 'theme.json 的 palette 颜色均未在 DESIGN.md 中出现，可能派生不一致',
        });
      }
    }
  }

  return issues;
}

/**
 * 检查所有主题
 * @param {string[]} [slugs] 指定主题 slug 列表，默认全部
 * @returns {ThemeIssue[]}
 */
export function checkThemes(slugs) {
  const targetSlugs = slugs && slugs.length > 0
    ? slugs
    : fs.readdirSync(themesDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .filter((name) => !name.startsWith('.') && !name.startsWith('_'));

  const allIssues = [];
  for (const slug of targetSlugs) {
    const issues = checkTheme(slug);
    allIssues.push(...issues);
  }
  return allIssues;
}

// CLI 入口
const isMain = import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`;
if (isMain) {
  const slugs = process.argv.slice(2);
  const issues = checkThemes(slugs);
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');

  if (issues.length === 0) {
    console.log('✅ 所有主题一致性检查通过');
    process.exit(0);
  }

  for (const issue of issues) {
    const icon = issue.level === 'error' ? '❌' : '⚠️';
    console.log(`${icon} [${issue.theme}] ${issue.message}`);
  }

  console.log(`\n汇总：${errors.length} 错误，${warnings.length} 警告`);
  process.exit(errors.length > 0 ? 1 : 0);
}

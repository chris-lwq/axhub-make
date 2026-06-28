/**
 * Tailwind v4 主题样式生成脚本
 *
 * 基于 theme.json 的 tokens 自动生成 tw.css 内容（Tailwind v4 @theme 块）。
 *
 * 用法：
 *   node scripts/generate-tw-css.mjs           # 处理所有主题
 *   node scripts/generate-tw-css.mjs linear     # 处理指定主题
 *
 * 规则：
 *   - palette 颜色映射（按下标）：0=primary, 1=primary-hover, 2=secondary,
 *     3=accent, 4=background, 5=surface, 6=text, 7=border
 *   - display.palette 优先，回退 tokens.palette
 *   - 不覆盖用户手动编辑过的 tw.css（含 @theme 块且与生成内容不同的文件会跳过并警告）
 *   - 原子写入：先写临时文件再 rename
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, '..');
const themesDir = path.join(workspaceRoot, 'src', 'themes');

/**
 * palette 下标 → 语义命名映射
 */
const PALETTE_SEMANTIC_KEYS = [
  'primary',
  'primary-hover',
  'secondary',
  'accent',
  'background',
  'surface',
  'text',
  'border',
];

/**
 * 需要输出的 spacing key（按顺序）
 */
const SPACING_KEYS = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', 'section'];

/**
 * 需要输出的 radius key（按顺序）
 */
const RADIUS_KEYS = ['control', 'card', 'preview', 'pill'];

/**
 * typography 输出 key → theme.json typography 字段
 */
const TYPOGRAPHY_ENTRIES = [
  ['display', 'sans-serif'],
  ['body', 'sans-serif'],
  ['mono', 'monospace'],
];

/**
 * @typedef {{ level: 'error'|'warning'|'info', theme: string, message: string }} GenIssue
 */

/**
 * 安全读取 JSON 文件
 * @param {string} filePath
 * @returns {any|null}
 */
function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * 从 palette 条目中提取颜色值
 * @param {string|object} entry
 * @returns {string|null}
 */
function extractPaletteColor(entry) {
  if (typeof entry === 'string') {
    return entry.trim() || null;
  }
  if (entry && typeof entry === 'object' && typeof entry.color === 'string') {
    return entry.color.trim() || null;
  }
  return null;
}

/**
 * 提取 palette 颜色数组（display.palette 优先，回退 tokens.palette）
 * @param {any} theme
 * @returns {string[]}
 */
function extractPalette(theme) {
  const sources = [theme?.display?.palette, theme?.tokens?.palette];
  for (const source of sources) {
    if (Array.isArray(source) && source.length > 0) {
      return source.map(extractPaletteColor).filter((value) => typeof value === 'string');
    }
  }
  return [];
}

/**
 * 提取 radius token（display.radius 优先，回退 tokens.radius）
 * @param {any} theme
 * @returns {Record<string, string>}
 */
function extractRadius(theme) {
  const source = theme?.display?.radius ?? theme?.tokens?.radius ?? {};
  const result = {};
  for (const key of RADIUS_KEYS) {
    const value = typeof source[key] === 'string' ? source[key].trim() : '';
    if (value) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * 提取 spacing token（display.spacing 优先，回退 tokens.spacing）
 * @param {any} theme
 * @returns {Record<string, string>}
 */
function extractSpacing(theme) {
  const source = theme?.display?.spacing ?? theme?.tokens?.spacing ?? {};
  const result = {};
  for (const key of SPACING_KEYS) {
    const value = typeof source[key] === 'string' ? source[key].trim() : '';
    if (value) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * 提取 typography（display.typography 优先，回退 tokens.typography）
 * @param {any} theme
 * @returns {{display?: string, body?: string, mono?: string}}
 */
function extractTypography(theme) {
  const displayTypo = theme?.display?.typography;
  const tokensTypo = theme?.tokens?.typography;
  const source = tokensTypo && typeof tokensTypo === 'object'
    ? tokensTypo
    : {};
  // display.typography 是字符串数组，tokens.typography 是对象 { display, body, mono }
  const result = {};
  if (displayTypo && Array.isArray(displayTypo) && displayTypo.length > 0) {
    const [display, body, mono] = displayTypo;
    if (typeof display === 'string' && display.trim()) result.display = display.trim();
    if (typeof body === 'string' && body.trim()) result.body = body.trim();
    if (typeof mono === 'string' && mono.trim()) result.mono = mono.trim();
  }
  for (const key of ['display', 'body', 'mono']) {
    if (!result[key] && typeof source[key] === 'string' && source[key].trim()) {
      result[key] = source[key].trim();
    }
  }
  return result;
}

/**
 * 生成 font-family CSS 值
 * @param {string} fontName
 * @param {string} fallback
 * @returns {string}
 */
function buildFontFamily(fontName, fallback) {
  return `"${fontName}", ${fallback}`;
}

/**
 * 生成 tw.css 内容
 * @param {any} theme
 * @param {string} themeSlug
 * @returns {string}
 */
function generateTwCss(theme, themeSlug) {
  const palette = extractPalette(theme);
  const radius = extractRadius(theme);
  const spacing = extractSpacing(theme);
  const typography = extractTypography(theme);

  const lines = [];
  lines.push('@import "tailwindcss";');
  lines.push('');
  lines.push('@theme {');

  // palette → --color-*
  for (let index = 0; index < PALETTE_SEMANTIC_KEYS.length; index += 1) {
    const semanticKey = PALETTE_SEMANTIC_KEYS[index];
    const color = palette[index];
    if (color) {
      lines.push(`  --color-${semanticKey}: ${color};`);
    }
  }

  // radius → --radius-*
  for (const key of RADIUS_KEYS) {
    if (radius[key]) {
      lines.push(`  --radius-${key}: ${radius[key]};`);
    }
  }

  // spacing → --spacing-*
  for (const key of SPACING_KEYS) {
    if (spacing[key]) {
      lines.push(`  --spacing-${key}: ${spacing[key]};`);
    }
  }

  // typography → --font-*
  for (const [key, fallback] of TYPOGRAPHY_ENTRIES) {
    if (typography[key]) {
      lines.push(`  --font-${key}: ${buildFontFamily(typography[key], fallback)};`);
    }
  }

  lines.push('}');
  lines.push('');
  return lines.join('\n');
}

/**
 * 判断 tw.css 是否为占位内容（无 @theme 块）
 * @param {string} content
 * @returns {boolean}
 */
function isPlaceholderContent(content) {
  if (!content) return true;
  return !/@theme\b/u.test(content);
}

/**
 * 原子写入文件（先写临时文件再 rename）
 * @param {string} filePath
 * @param {string} content
 */
function writeFileAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  try {
    fs.writeFileSync(tempPath, content, 'utf8');
    fs.renameSync(tempPath, filePath);
  } finally {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  }
}

/**
 * 处理单个主题
 * @param {string} themeSlug
 * @returns {{ status: 'generated'|'skipped'|'error', message: string }}
 */
function processTheme(themeSlug) {
  const themeDir = path.join(themesDir, themeSlug);
  const themeJsonPath = path.join(themeDir, 'theme.json');
  const twCssPath = path.join(themeDir, 'tw.css');

  if (!fs.existsSync(themeJsonPath)) {
    return { status: 'error', message: `缺少 theme.json: ${themeJsonPath}` };
  }

  const theme = readJson(themeJsonPath);
  if (!theme || typeof theme !== 'object') {
    return { status: 'error', message: `theme.json 解析失败: ${themeJsonPath}` };
  }

  const generatedContent = generateTwCss(theme, themeSlug);
  const brand = theme?.identity?.brand ?? themeSlug;

  // 文件不存在：直接生成
  if (!fs.existsSync(twCssPath)) {
    writeFileAtomic(twCssPath, generatedContent);
    return { status: 'generated', message: `${brand}: 已生成 tw.css` };
  }

  const existingContent = fs.readFileSync(twCssPath, 'utf8');

  // 占位内容：覆盖生成
  if (isPlaceholderContent(existingContent)) {
    writeFileAtomic(twCssPath, generatedContent);
    return { status: 'generated', message: `${brand}: 已从占位内容生成 tw.css` };
  }

  // 非占位内容：比较是否一致
  if (existingContent === generatedContent) {
    return { status: 'skipped', message: `${brand}: tw.css 已是最新，跳过` };
  }

  // 非占位且内容不同：跳过并警告
  return {
    status: 'skipped',
    message: `${brand}: tw.css 已被手动编辑且与生成内容不同，跳过（如需重新生成请先删除或恢复为占位内容）`,
  };
}

/**
 * 列出所有主题 slug
 * @returns {string[]}
 */
function listThemes() {
  if (!fs.existsSync(themesDir)) return [];
  return fs.readdirSync(themesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(themesDir, name, 'theme.json')))
    .sort((a, b) => a.localeCompare(b));
}

function main() {
  const arg = process.argv[2];
  const themes = arg ? [arg] : listThemes();

  if (themes.length === 0) {
    if (arg) {
      console.error(`未找到主题: ${arg}`);
    } else {
      console.error('未找到任何主题');
    }
    process.exitCode = 1;
    return;
  }

  const results = themes.map((slug) => {
    try {
      return { slug, ...processTheme(slug) };
    } catch (error) {
      return { slug, status: 'error', message: `${slug}: ${error?.message || String(error)}` };
    }
  });

  const generated = results.filter((r) => r.status === 'generated');
  const skipped = results.filter((r) => r.status === 'skipped');
  const errors = results.filter((r) => r.status === 'error');

  for (const result of results) {
    const prefix = result.status === 'generated'
      ? '[生成]'
      : result.status === 'skipped'
        ? '[跳过]'
        : '[错误]';
    console.log(`${prefix} ${result.message}`);
  }

  console.log('');
  console.log(`汇总: ${generated.length} 生成 / ${skipped.length} 跳过 / ${errors.length} 错误`);

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main();

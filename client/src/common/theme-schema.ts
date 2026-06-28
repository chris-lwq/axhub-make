/**
 * theme.json Schema 与运行时校验
 *
 * - 约束 display.variant 为 5 种枚举值
 * - 约束 spacing key 为标准命名（xs/sm/md/lg/xl/2xl/section + 兼容 xxs）
 * - 提供 validateThemeJson() 运行时校验函数，供 check-app-ready 和构建流程使用
 */

export const THEME_VARIANTS = [
  'saas-devtool',
  'dashboard',
  'consumer-commerce',
  'editorial-agency',
  'dark-experimental',
] as const;

export type ThemeVariant = (typeof THEME_VARIANTS)[number];

export const VARIANT_LABELS: Record<ThemeVariant, string> = {
  'saas-devtool': 'SaaS 开发工具',
  dashboard: '数据仪表盘',
  'consumer-commerce': '消费与商业',
  'editorial-agency': '编辑与机构',
  'dark-experimental': '暗色实验',
};

/** 标准 spacing key（主题应使用这些 key） */
export const STANDARD_SPACING_KEYS = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', 'section'] as const;

/**
 * theme.json 的 JSON Schema（draft-07），可用于 IDE 自动补全和校验。
 * 主题目录可在 theme.json 顶部加 `"$schema": "../../src/common/theme-schema.json"` 引用。
 */
export const themeJsonSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Axhub Make Theme',
  type: 'object',
  required: ['schemaVersion', 'identity', 'display'],
  properties: {
    schemaVersion: { type: 'integer', minimum: 1 },
    identity: {
      type: 'object',
      required: ['slug', 'brand'],
      properties: {
        id: { type: 'string' },
        slug: { type: 'string', pattern: '^[a-z0-9-]+$' },
        brand: { type: 'string' },
        titleZh: { type: 'string' },
        titleEn: { type: 'string' },
        descriptionZh: { type: 'string' },
        descriptionEn: { type: 'string' },
      },
    },
    display: {
      type: 'object',
      properties: {
        variant: {
          type: 'string',
          enum: THEME_VARIANTS,
          description: '主题变体，必须是 5 种枚举值之一',
        },
        spacing: {
          type: 'object',
          description: '间距 token，key 应使用标准命名 xs/sm/md/lg/xl/2xl/section',
          additionalProperties: { type: 'string' },
        },
        radius: {
          type: 'object',
          properties: {
            control: { type: 'string' },
            card: { type: 'string' },
            preview: { type: 'string' },
            pill: { type: 'string' },
          },
        },
      },
    },
    tokens: {
      type: 'object',
      properties: {
        palette: {
          type: 'array',
          items: {
            oneOf: [
              { type: 'string', pattern: '^#' },
              {
                type: 'object',
                required: ['color'],
                properties: {
                  color: { type: 'string', pattern: '^#' },
                  labelZh: { type: 'string' },
                  labelEn: { type: 'string' },
                  textColor: { type: 'string', pattern: '^#' },
                },
              },
            ],
          },
        },
      },
    },
  },
} as const;

export interface ThemeValidationIssue {
  level: 'error' | 'warning';
  path: string;
  message: string;
}

/**
 * 运行时校验 theme.json 数据，返回问题列表。
 * 空数组表示通过。
 */
export function validateThemeJson(theme: any): ThemeValidationIssue[] {
  const issues: ThemeValidationIssue[] = [];

  if (!theme || typeof theme !== 'object') {
    issues.push({ level: 'error', path: '$root', message: 'theme 必须是对象' });
    return issues;
  }

  // variant 枚举校验
  const variant = theme?.display?.variant;
  if (variant !== undefined) {
    if (!THEME_VARIANTS.includes(variant)) {
      issues.push({
        level: 'error',
        path: 'display.variant',
        message: `未知的 variant 值 "${variant}"，必须是以下之一：${THEME_VARIANTS.join(', ')}`,
      });
    }
  } else {
    issues.push({
      level: 'warning',
      path: 'display.variant',
      message: '缺少 display.variant，建议显式指定',
    });
  }

  // spacing key 规范校验
  const spacingLocations = [
    { path: 'display.spacing', value: theme?.display?.spacing },
    { path: 'tokens.spacing', value: theme?.tokens?.spacing },
  ];
  for (const { path, value } of spacingLocations) {
    if (value && typeof value === 'object') {
      for (const key of Object.keys(value)) {
        if (!STANDARD_SPACING_KEYS.includes(key as any)) {
          issues.push({
            level: 'warning',
            path: `${path}.${key}`,
            message: `非标准 spacing key "${key}"，建议使用标准命名：${STANDARD_SPACING_KEYS.join(', ')}`,
          });
        }
      }
    }
  }

  // identity.slug 格式校验
  const slug = theme?.identity?.slug;
  if (slug && !/^[a-z0-9-]+$/.test(slug)) {
    issues.push({
      level: 'error',
      path: 'identity.slug',
      message: `slug "${slug}" 只能包含小写字母、数字和连字符`,
    });
  }

  return issues;
}

export function isValidThemeVariant(value: unknown): value is ThemeVariant {
  return typeof value === 'string' && THEME_VARIANTS.includes(value as ThemeVariant);
}

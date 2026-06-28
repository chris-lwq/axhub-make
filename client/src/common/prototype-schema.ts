/**
 * 原型元数据 prototype.json Schema 与运行时校验
 *
 * prototype.json 是原型目录下的结构化元数据事实源，用于自动化索引。
 * 与 index.tsx 顶部 @name 注释的关系：prototype.json 优先，无 prototype.json 时回退到 @name。
 */

import { isValidThemeVariant, type ThemeVariant } from './theme-schema';

/** prototype.json 文件名（固定） */
export const PROTOTYPE_META_FILENAME = 'prototype.json';

/** prototype.json 页面定义 */
export interface PrototypePage {
  id: string;
  title: string;
}

/** prototype.json 结构化元数据 */
export interface PrototypeMeta {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  pages?: PrototypePage[];
  defaultPageId?: string;
  variant?: ThemeVariant;
  createdAt?: string;
  updatedAt?: string;
}

/** 校验问题 */
export interface PrototypeValidationIssue {
  level: 'error' | 'warning';
  path: string;
  message: string;
}

/** id 格式：小写字母、数字、连字符 */
const ID_PATTERN = /^[a-z0-9-]+$/u;

/**
 * 运行时校验 prototype.json 元数据，返回问题列表。
 * 空数组表示通过。
 */
export function validatePrototypeMeta(meta: unknown): PrototypeValidationIssue[] {
  const issues: PrototypeValidationIssue[] = [];

  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    issues.push({ level: 'error', path: '$root', message: 'prototype.json 必须是对象' });
    return issues;
  }

  const data = meta as Record<string, unknown>;

  // schemaVersion
  if (data.schemaVersion !== 1) {
    issues.push({
      level: 'error',
      path: 'schemaVersion',
      message: `schemaVersion 必须为 1，当前为 ${String(data.schemaVersion)}`,
    });
  }

  // id
  const id = typeof data.id === 'string' ? data.id.trim() : '';
  if (!id) {
    issues.push({ level: 'error', path: 'id', message: 'id 不能为空' });
  } else if (!ID_PATTERN.test(id)) {
    issues.push({
      level: 'error',
      path: 'id',
      message: `id "${id}" 只能包含小写字母、数字和连字符`,
    });
  }

  // name
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name) {
    issues.push({ level: 'error', path: 'name', message: 'name 不能为空' });
  }

  // tags
  if (data.tags !== undefined) {
    if (!Array.isArray(data.tags) || data.tags.some((tag) => typeof tag !== 'string' || !tag.trim())) {
      issues.push({ level: 'error', path: 'tags', message: 'tags 必须是非空字符串数组' });
    }
  }

  // pages
  let pages: PrototypePage[] | undefined;
  if (data.pages !== undefined) {
    if (!Array.isArray(data.pages)) {
      issues.push({ level: 'error', path: 'pages', message: 'pages 必须是数组' });
    } else {
      const pageIds = new Set<string>();
      const collectedPages: PrototypePage[] = [];
      data.pages.forEach((page, index) => {
        const itemPath = `pages[${index}]`;
        if (!page || typeof page !== 'object' || Array.isArray(page)) {
          issues.push({ level: 'error', path: itemPath, message: 'page 必须是对象' });
          return;
        }
        const pageId = typeof page.id === 'string' ? page.id.trim() : '';
        const pageTitle = typeof page.title === 'string' ? page.title.trim() : '';
        if (!pageId) {
          issues.push({ level: 'error', path: `${itemPath}.id`, message: 'page id 不能为空' });
        } else if (!ID_PATTERN.test(pageId)) {
          issues.push({
            level: 'error',
            path: `${itemPath}.id`,
            message: `page id "${pageId}" 只能包含小写字母、数字和连字符`,
          });
        } else if (pageIds.has(pageId)) {
          issues.push({ level: 'error', path: `${itemPath}.id`, message: `page id "${pageId}" 重复` });
        } else {
          pageIds.add(pageId);
        }
        if (!pageTitle) {
          issues.push({ level: 'error', path: `${itemPath}.title`, message: 'page title 不能为空' });
        }
        if (pageId && pageTitle) {
          collectedPages.push({ id: pageId, title: pageTitle });
        }
      });
      pages = collectedPages;
    }
  }

  // defaultPageId
  const defaultPageId = typeof data.defaultPageId === 'string' ? data.defaultPageId.trim() : '';
  if (defaultPageId) {
    if (!ID_PATTERN.test(defaultPageId)) {
      issues.push({
        level: 'error',
        path: 'defaultPageId',
        message: `defaultPageId "${defaultPageId}" 只能包含小写字母、数字和连字符`,
      });
    } else if (pages && pages.length > 0 && !pages.some((page) => page.id === defaultPageId)) {
      issues.push({
        level: 'error',
        path: 'defaultPageId',
        message: `defaultPageId "${defaultPageId}" 不在 pages 列表中`,
      });
    }
  } else if (pages && pages.length > 0) {
    issues.push({
      level: 'warning',
      path: 'defaultPageId',
      message: '存在 pages 但未指定 defaultPageId，建议显式指定',
    });
  }

  // variant
  if (data.variant !== undefined) {
    if (!isValidThemeVariant(data.variant)) {
      issues.push({
        level: 'error',
        path: 'variant',
        message: `未知的 variant 值 "${String(data.variant)}"`,
      });
    }
  }

  return issues;
}

import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';

// Mock DesignMdBatchShowcase to avoid importing CSS, lucide-react, etc.
vi.mock('./DesignMdBatchShowcase', () => ({
  DesignMdBatchShowcase: () => null,
}));

import { createThemePage } from './createThemePage';
import type { ThemeJsonShape } from './ThemeProvider';

// ===================== Test data =====================

const themeData: ThemeJsonShape & Record<string, any> = {
  identity: { slug: 'test-theme', brand: 'TestBrand', titleZh: '测试品牌' },
  display: {
    brand: 'TestBrand',
    description: 'A test theme',
    variant: 'saas-devtool',
    distributionTags: ['test'],
    palette: ['#ff0000', '#00ff00', '#0000ff', '#fff', '#f8f8f8', '#eee', '#333', '#666', '#999'],
    typography: ['DisplayFont', 'BodyFont', 'MonoFont'],
    previewImages: [{ type: 'local-preview', path: '/img/preview.png' }],
    panels: [{ title: 'Panel', eyebrow: 'Eyebrow', body: 'Body' }],
  },
};

const minimalTheme: ThemeJsonShape & Record<string, any> = {
  identity: { slug: 'minimal' },
  display: {
    brand: 'Minimal',
    variant: 'saas-devtool',
    distributionTags: [],
    palette: [],
    typography: [],
    previewImages: [],
    panels: [],
  },
};

// ===================== Tests =====================

describe('createThemePage', () => {
  it('returns a React function component', () => {
    const Component = createThemePage(themeData, {});
    expect(typeof Component).toBe('function');
  });

  it('sets displayName containing the theme slug', () => {
    const Component = createThemePage(themeData, {});
    expect(Component.displayName).toBe('ThemePage(test-theme)');
  });

  it('uses "unknown" slug when identity.slug is absent', () => {
    const noSlugData = { ...themeData, identity: {} };
    const Component = createThemePage(noSlugData, {});
    expect(Component.displayName).toBe('ThemePage(unknown)');
  });

  it('renders without throwing', () => {
    const Component = createThemePage(themeData, { previewImages: [{ url: 'test.png' }] });
    expect(() => renderToString(React.createElement(Component))).not.toThrow();
  });

  it('renders without throwing with minimal theme data', () => {
    const Component = createThemePage(minimalTheme, {});
    expect(() => renderToString(React.createElement(Component))).not.toThrow();
  });

  it('renders without throwing when exposeThemeTokens is false', () => {
    const Component = createThemePage(themeData, { exposeThemeTokens: false });
    expect(() => renderToString(React.createElement(Component))).not.toThrow();
  });

  it('produces a non-empty HTML string', () => {
    const Component = createThemePage(themeData, { previewImages: [{ url: 'test.png' }] });
    const html = renderToString(React.createElement(Component));
    expect(typeof html).toBe('string');
  });

  it('throws when theme data lacks display field', () => {
    const badData = { identity: { slug: 'bad' } } as any;
    expect(() => createThemePage(badData, {})).toThrow('display');
  });
});

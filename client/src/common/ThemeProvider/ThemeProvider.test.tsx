import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import {
  ThemeProvider,
  useTheme,
  getThemeTokens,
  buildThemeCssVariables,
  AXHUB_TOKEN_NAMES,
  type ThemeJsonShape,
  type ThemeTokens,
} from './ThemeProvider';

// ===================== Test data =====================

const fullTheme: ThemeJsonShape = {
  identity: { slug: 'test-theme', brand: 'TestBrand', titleZh: '测试品牌' },
  tokens: {
    palette: [
      '#ff0000', '#cc0000', '#00ff00', '#0000ff',
      '#ffffff', '#f0f0f0', '#333333', '#666666', '#999999',
    ],
    typography: { display: 'DisplayFont', body: 'BodyFont', mono: 'MonoFont' },
    radius: { control: '4px', card: '8px', preview: '12px', pill: '999px', source: 'src' },
    spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px', xxl: '48px', section: '64px' },
  },
  display: {
    palette: [
      { color: '#ff0000', labelZh: '红', labelEn: 'Red', textColor: '#ffffff' },
      { color: '#cc0000', labelZh: '暗红', labelEn: 'DarkRed' },
      { color: '#00ff00', labelZh: '绿', labelEn: 'Green' },
      { color: '#0000ff', labelZh: '蓝', labelEn: 'Blue' },
      { color: '#ffffff', labelZh: '白', labelEn: 'White' },
      { color: '#f0f0f0', labelZh: '浅灰', labelEn: 'LightGray' },
      { color: '#333333', labelZh: '深灰', labelEn: 'DarkGray' },
      { color: '#666666', labelZh: '中灰', labelEn: 'MediumGray' },
      { color: '#999999', labelZh: '灰', labelEn: 'Gray' },
    ],
    radius: { control: '4px', card: '8px', preview: '12px', pill: '999px' },
    spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px', xxl: '48px', section: '64px' },
    typography: ['DisplayFont', 'BodyFont', 'MonoFont'],
    variant: 'saas-devtool',
  },
};

// ===================== Pure function tests =====================

describe('getThemeTokens', () => {
  it('returns default tokens for null', () => {
    const tokens = getThemeTokens(null);
    expect(tokens.palette.accent).toBe('#5e6ad2');
    expect(tokens.palette.bg).toBe('#ffffff');
    expect(tokens.radius.control).toBe('8px');
    expect(tokens.spacing.xs).toBe('8px');
    expect(tokens.typography.display).toContain('apple-system');
    expect(tokens.variant).toBe('saas-devtool');
    expect(tokens.brand).toBe('Axhub');
  });

  it('returns default tokens for undefined', () => {
    const tokens = getThemeTokens(undefined);
    expect(tokens.palette.accent).toBe('#5e6ad2');
    expect(tokens.brand).toBe('Axhub');
  });

  it('maps full theme data correctly', () => {
    const tokens = getThemeTokens(fullTheme);
    // accent = paletteColors[0] = '#ff0000'
    expect(tokens.palette.accent).toBe('#ff0000');
    // accentContrast: swatch for '#ff0000' has textColor '#ffffff'
    expect(tokens.palette.accentContrast).toBe('#ffffff');
    // ink = paletteColors[6] = '#333333'
    expect(tokens.palette.ink).toBe('#333333');
    // bg = paletteColors[4] = '#ffffff'
    expect(tokens.palette.bg).toBe('#ffffff');
    // surface = paletteColors[5] = '#f0f0f0'
    expect(tokens.palette.surface).toBe('#f0f0f0');
    // border = paletteColors[7] = '#666666'
    expect(tokens.palette.border).toBe('#666666');
    // link = paletteColors[2] = '#00ff00'
    expect(tokens.palette.link).toBe('#00ff00');
    // radius
    expect(tokens.radius.control).toBe('4px');
    expect(tokens.radius.card).toBe('8px');
    expect(tokens.radius.preview).toBe('12px');
    expect(tokens.radius.pill).toBe('999px');
    // spacing
    expect(tokens.spacing.xs).toBe('4px');
    expect(tokens.spacing.sm).toBe('8px');
    expect(tokens.spacing.section).toBe('64px');
    // typography
    expect(tokens.typography.display).toBe('DisplayFont');
    expect(tokens.typography.body).toBe('BodyFont');
    expect(tokens.typography.mono).toBe('MonoFont');
    // variant and brand
    expect(tokens.variant).toBe('saas-devtool');
    expect(tokens.brand).toBe('TestBrand');
  });

  it('fills defaults for partial data', () => {
    const partial: ThemeJsonShape = {
      identity: { brand: 'PartialBrand' },
    };
    const tokens = getThemeTokens(partial);
    expect(tokens.brand).toBe('PartialBrand');
    // palette falls back to defaults
    expect(tokens.palette.accent).toBe('#5e6ad2');
    expect(tokens.palette.bg).toBe('#ffffff');
    // radius falls back to defaults
    expect(tokens.radius.control).toBe('8px');
    // spacing falls back to defaults
    expect(tokens.spacing.xs).toBe('8px');
    // typography falls back to defaults
    expect(tokens.typography.display).toContain('apple-system');
    // variant falls back to default
    expect(tokens.variant).toBe('saas-devtool');
  });

  it('uses display.palette over tokens.palette', () => {
    const theme: ThemeJsonShape = {
      tokens: { palette: ['#aaaaaa'] },
      display: { palette: ['#bbbbbb'] },
    };
    const tokens = getThemeTokens(theme);
    expect(tokens.palette.accent).toBe('#bbbbbb');
  });

  it('picks contrast color via luminance when no textColor', () => {
    const theme: ThemeJsonShape = {
      display: {
        palette: ['#ffffff'], // light color → dark contrast
      },
    };
    const tokens = getThemeTokens(theme);
    expect(tokens.palette.accentContrast).toBe('#0f1011');
  });
});

describe('buildThemeCssVariables', () => {
  it('returns object containing all --axhub-* keys', () => {
    const tokens = getThemeTokens(fullTheme);
    const cssVars = buildThemeCssVariables(tokens);
    Object.values(AXHUB_TOKEN_NAMES).forEach((name) => {
      expect(cssVars).toHaveProperty(name);
    });
  });

  it('maps token values to CSS variables', () => {
    const tokens = getThemeTokens(fullTheme);
    const cssVars = buildThemeCssVariables(tokens);
    expect(cssVars[AXHUB_TOKEN_NAMES.accent]).toBe('#ff0000');
    expect(cssVars[AXHUB_TOKEN_NAMES.bg]).toBe('#ffffff');
    expect(cssVars[AXHUB_TOKEN_NAMES.radiusControl]).toBe('4px');
    expect(cssVars[AXHUB_TOKEN_NAMES.spacingXs]).toBe('4px');
    expect(cssVars[AXHUB_TOKEN_NAMES.fontDisplay]).toBe('DisplayFont');
  });

  it('works with default tokens', () => {
    const tokens = getThemeTokens(null);
    const cssVars = buildThemeCssVariables(tokens);
    expect(cssVars[AXHUB_TOKEN_NAMES.accent]).toBe('#5e6ad2');
    expect(cssVars[AXHUB_TOKEN_NAMES.ink]).toBe('#0f1011');
  });
});

describe('AXHUB_TOKEN_NAMES', () => {
  it('all values start with --axhub-', () => {
    Object.values(AXHUB_TOKEN_NAMES).forEach((name) => {
      expect(name.startsWith('--axhub-')).toBe(true);
    });
  });

  it('has keys for palette, radius, spacing, and typography', () => {
    const values = Object.values(AXHUB_TOKEN_NAMES);
    // palette
    expect(values).toContain('--axhub-accent');
    expect(values).toContain('--axhub-ink');
    expect(values).toContain('--axhub-bg');
    // radius
    expect(values).toContain('--axhub-radius-control');
    expect(values).toContain('--axhub-radius-card');
    // spacing
    expect(values).toContain('--axhub-spacing-xs');
    expect(values).toContain('--axhub-spacing-section');
    // typography
    expect(values).toContain('--axhub-font-display');
    expect(values).toContain('--axhub-font-mono');
  });
});

// ===================== useTheme hook tests =====================

describe('useTheme', () => {
  it('returns provided tokens inside ThemeProvider', () => {
    let captured: ThemeContextValue | undefined;
    function Consumer() {
      captured = useTheme();
      return null;
    }
    renderToString(
      React.createElement(ThemeProvider, { theme: fullTheme },
        React.createElement(Consumer),
      ),
    );
    expect(captured).toBeDefined();
    expect(captured!.tokens.palette.accent).toBe('#ff0000');
    expect(captured!.tokens.brand).toBe('TestBrand');
    expect(captured!.theme).toBe(fullTheme);
  });

  it('returns default tokens outside ThemeProvider', () => {
    let captured: ThemeContextValue | undefined;
    function Consumer() {
      captured = useTheme();
      return null;
    }
    renderToString(React.createElement(Consumer));
    expect(captured).toBeDefined();
    expect(captured!.tokens.palette.accent).toBe('#5e6ad2');
    expect(captured!.tokens.brand).toBe('Axhub');
    expect(captured!.theme).toBeNull();
  });
});

// ===================== ThemeProvider rendering tests =====================

// ---- Mock DOM for createRoot-based tests ----

function makeMockStyle() {
  const s: Record<string, string> = {};
  (s as any).setProperty = (k: string, v: string) => { s[k] = v; };
  (s as any).removeProperty = (k: string) => { delete s[k]; };
  (s as any).getPropertyValue = (k: string) => s[k] ?? '';
  return s as any;
}

function makeMockElement(tag: string, doc: any): any {
  const el: any = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    nodeName: tag.toUpperCase(),
    style: makeMockStyle(),
    attributes: {},
    childNodes: [],
    children: [],
    parentNode: null,
    ownerDocument: doc,
    textContent: '',
    className: '',
    _listeners: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    dataset: {},
    appendChild(c: any) { c.parentNode = el; el.childNodes.push(c); if (c.nodeType === 1) el.children.push(c); return c; },
    removeChild(c: any) { const i = el.childNodes.indexOf(c); if (i >= 0) el.childNodes.splice(i, 1); c.parentNode = null; return c; },
    insertBefore(c: any, r: any) { c.parentNode = el; if (!r) { el.childNodes.push(c); return c; } const i = el.childNodes.indexOf(r); if (i < 0) el.childNodes.push(c); else el.childNodes.splice(i, 0, c); return c; },
    replaceChild(n: any, o: any) { const i = el.childNodes.indexOf(o); if (i >= 0) el.childNodes[i] = n; n.parentNode = el; o.parentNode = null; return o; },
    setAttribute(k: string, v: string) { el.attributes[k] = String(v); },
    getAttribute(k: string) { return el.attributes[k] ?? null; },
    removeAttribute(k: string) { delete el.attributes[k]; },
    hasAttribute(k: string) { return k in el.attributes; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    cloneNode() { return makeMockElement(el.tagName, doc); },
    contains(n: any) { return el === n || el.childNodes.some((c: any) => c.contains?.(n)); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getElementsByTagName() { return []; }, getElementsByClassName() { return []; },
    getBoundingClientRect() { return { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0 }; },
    focus() {}, blur() {}, remove() {},
  };
  Object.defineProperty(el, 'firstChild', { get: () => el.childNodes[0] ?? null, configurable: true });
  Object.defineProperty(el, 'lastChild', { get: () => el.childNodes[el.childNodes.length - 1] ?? null, configurable: true });
  Object.defineProperty(el, 'parentElement', { get: () => el.parentNode?.nodeType === 1 ? el.parentNode : null, configurable: true });
  Object.defineProperty(el, 'nextSibling', { get: () => null, configurable: true });
  Object.defineProperty(el, 'previousSibling', { get: () => null, configurable: true });
  return el;
}

function makeMockTextNode(text: string): any {
  const n: any = {
    nodeType: 3, nodeName: '#text', nodeValue: text, parentNode: null, childNodes: [],
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  };
  Object.defineProperty(n, 'textContent', { get: () => n.nodeValue, set(v: any) { n.nodeValue = v; }, configurable: true });
  Object.defineProperty(n, 'data', { get: () => n.nodeValue, set(v: any) { n.nodeValue = v; }, configurable: true });
  return n;
}

let mockDoc: any;
let mockWin: any;
let savedWindow: any;
let savedDocument: any;

function setupMockDom() {
  const documentElement = makeMockElement('html', null);
  const body = makeMockElement('body', null);

  const doc: any = {
    nodeType: 9, nodeName: '#document', documentElement, body,
    head: makeMockElement('head', null), activeElement: null,
    createElement: (tag: string) => makeMockElement(tag, doc),
    createElementNS: (_ns: string, tag: string) => makeMockElement(tag, doc),
    createTextNode: (text: string) => makeMockTextNode(text),
    createComment: (text: string) => ({ nodeType: 8, nodeName: '#comment', nodeValue: text, textContent: text, parentNode: null, childNodes: [] }),
    createDocumentFragment: () => makeMockElement('#document-fragment', doc),
    createEvent: (type: string) => ({ type, initEvent() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getElementById() { return null; }, getElementsByTagName() { return []; },
    createRange: () => ({ setStart() {}, setEnd() {}, createContextualFragment: () => makeMockElement('div', doc) }),
    implementation: { hasFeature: () => false }, defaultView: null,
    readyState: 'complete', hasFocus: () => true, execCommand: () => false,
    hidden: false, visibilityState: 'visible',
  };
  documentElement.ownerDocument = doc;
  body.ownerDocument = doc;

  const win: any = {
    document: doc,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    postMessage: vi.fn(),
    HTMLIFrameElement: function () {}, HTMLInputElement: function () {},
    HTMLTextAreaElement: function () {}, HTMLSelectElement: function () {},
    HTMLElement: function () {}, Element: function () {}, Node: function () {},
    getSelection: () => ({ rangeCount: 0, getRangeAt: () => null, removeAllRanges() {}, addRange() {} }),
    requestAnimationFrame: (cb: any) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: any) => clearTimeout(id),
  };
  win.self = win; win.window = win; win.top = win; win.parent = win;
  doc.defaultView = win;

  savedWindow = (globalThis as any).window;
  savedDocument = (globalThis as any).document;
  (globalThis as any).window = win;
  (globalThis as any).document = doc;
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

  mockDoc = doc;
  mockWin = win;
}

function teardownMockDom() {
  (globalThis as any).window = savedWindow;
  (globalThis as any).document = savedDocument;
  mockDoc = null;
  mockWin = null;
}

// Type alias for readability
type ThemeContextValue = ReturnType<typeof useTheme>;

describe('ThemeProvider rendering', () => {
  describe('non-global mode', () => {
    it('mounts CSS variables on wrapping div (via renderToString)', () => {
      const html = renderToString(
        React.createElement(ThemeProvider, { theme: fullTheme }, 'child content'),
      );
      // The wrapping div should have inline style with --axhub-* variables
      expect(html).toContain('--axhub-accent');
      expect(html).toContain('--axhub-bg');
      expect(html).toContain('child content');
    });

    it('applies className to wrapping div', () => {
      const html = renderToString(
        React.createElement(ThemeProvider, { theme: fullTheme, className: 'my-theme' }, 'child'),
      );
      expect(html).toContain('my-theme');
    });
  });

  describe('global mode', () => {
    let root: Root | null = null;

    beforeEach(() => {
      setupMockDom();
      root = null;
    });

    afterEach(() => {
      if (root) {
        act(() => { (root as Root).unmount(); });
        root = null;
      }
      teardownMockDom();
    });

    it('writes CSS variables to document.documentElement.style', () => {
      const container = mockDoc.createElement('div');
      root = createRoot(container);
      act(() => {
        (root as Root).render(
          React.createElement(ThemeProvider, { theme: fullTheme, global: true }, 'child'),
        );
      });

      const rootStyle = mockDoc.documentElement.style;
      expect(rootStyle[AXHUB_TOKEN_NAMES.accent]).toBe('#ff0000');
      expect(rootStyle[AXHUB_TOKEN_NAMES.bg]).toBe('#ffffff');
      expect(rootStyle[AXHUB_TOKEN_NAMES.radiusControl]).toBe('4px');
      expect(rootStyle[AXHUB_TOKEN_NAMES.fontDisplay]).toBe('DisplayFont');
    });

    it('cleans up CSS variables on unmount', () => {
      const container = mockDoc.createElement('div');
      root = createRoot(container);
      act(() => {
        (root as Root).render(
          React.createElement(ThemeProvider, { theme: fullTheme, global: true }, 'child'),
        );
      });

      const rootStyle = mockDoc.documentElement.style;
      expect(rootStyle[AXHUB_TOKEN_NAMES.accent]).toBe('#ff0000');

      act(() => { (root as Root).unmount(); });
      root = null;

      expect(rootStyle[AXHUB_TOKEN_NAMES.accent]).toBeUndefined();
    });

    it('does not write to documentElement when global is false', () => {
      const container = mockDoc.createElement('div');
      root = createRoot(container);
      act(() => {
        (root as Root).render(
          React.createElement(ThemeProvider, { theme: fullTheme, global: false }, 'child'),
        );
      });

      const rootStyle = mockDoc.documentElement.style;
      expect(rootStyle[AXHUB_TOKEN_NAMES.accent]).toBeUndefined();
    });
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Set up mock window/DOM/env BEFORE module import so that
// `ALLOWED_POSTMESSAGE_ORIGIN` picks up the stubbed env and window.
const mock = vi.hoisted(() => {
  vi.stubEnv('VITE_POSTMESSAGE_ORIGIN', 'https://test-parent.example.com');
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

  // ---- Style mock ----
  function makeStyle() {
    const s: Record<string, string> = {};
    (s as any).setProperty = (k: string, v: string) => { s[k] = v; };
    (s as any).removeProperty = (k: string) => { delete s[k]; };
    (s as any).getPropertyValue = (k: string) => s[k] ?? '';
    return s as any;
  }

  // ---- Element mock ----
  function makeElement(tag: string): any {
    const el: any = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      nodeName: tag.toUpperCase(),
      style: makeStyle(),
      attributes: {},
      childNodes: [],
      children: [],
      parentNode: null,
      ownerDocument: null,
      textContent: '',
      innerHTML: '',
      className: '',
      id: '',
      _listeners: {} as Record<string, any[]>,
      classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
      dataset: {},
      appendChild(c: any) { c.parentNode = el; el.childNodes.push(c); if (c.nodeType === 1) el.children.push(c); return c; },
      removeChild(c: any) {
        const i = el.childNodes.indexOf(c);
        if (i >= 0) el.childNodes.splice(i, 1);
        const ci = el.children.indexOf(c);
        if (ci >= 0) el.children.splice(ci, 1);
        c.parentNode = null;
        return c;
      },
      insertBefore(c: any, r: any) {
        c.parentNode = el;
        if (!r) { el.childNodes.push(c); return c; }
        const i = el.childNodes.indexOf(r);
        if (i < 0) el.childNodes.push(c);
        else el.childNodes.splice(i, 0, c);
        return c;
      },
      replaceChild(n: any, o: any) {
        const i = el.childNodes.indexOf(o);
        if (i >= 0) el.childNodes[i] = n;
        n.parentNode = el;
        o.parentNode = null;
        return o;
      },
      setAttribute(k: string, v: string) { el.attributes[k] = String(v); },
      getAttribute(k: string) { return el.attributes[k] ?? null; },
      removeAttribute(k: string) { delete el.attributes[k]; },
      hasAttribute(k: string) { return k in el.attributes; },
      addEventListener(t: string, fn: any) { (el._listeners[t] ??= []).push(fn); },
      removeEventListener(t: string, fn: any) {
        const a = el._listeners[t];
        if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
      },
      dispatchEvent(e: any) {
        const a = el._listeners[e.type];
        if (a) a.forEach((fn: any) => fn(e));
        return true;
      },
      cloneNode(d?: boolean) { const c = makeElement(el.tagName); if (d) c.childNodes = [...el.childNodes]; return c; },
      contains(n: any) { return el === n || el.childNodes.some((c: any) => c.contains?.(n)); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      getElementsByTagName() { return []; },
      getElementsByClassName() { return []; },
      getBoundingClientRect() { return { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0 }; },
      focus() {},
      blur() {},
      remove() { el.parentNode?.removeChild(el); },
    };
    Object.defineProperty(el, 'firstChild', { get: () => el.childNodes[0] ?? null, configurable: true });
    Object.defineProperty(el, 'lastChild', { get: () => el.childNodes[el.childNodes.length - 1] ?? null, configurable: true });
    Object.defineProperty(el, 'parentElement', { get: () => el.parentNode?.nodeType === 1 ? el.parentNode : null, configurable: true });
    Object.defineProperty(el, 'nextSibling', { get: () => null, configurable: true });
    Object.defineProperty(el, 'previousSibling', { get: () => null, configurable: true });
    return el;
  }

  function makeTextNode(text: string): any {
    const n: any = {
      nodeType: 3,
      nodeName: '#text',
      nodeValue: text,
      parentNode: null,
      childNodes: [],
      _listeners: {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return true; },
    };
    Object.defineProperty(n, 'textContent', { get: () => n.nodeValue, set(v: any) { n.nodeValue = v; }, configurable: true });
    Object.defineProperty(n, 'data', { get: () => n.nodeValue, set(v: any) { n.nodeValue = v; }, configurable: true });
    return n;
  }

  function makeComment(text: string): any {
    return {
      nodeType: 8, nodeName: '#comment', nodeValue: text, textContent: text,
      parentNode: null, childNodes: [],
      addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    };
  }

  // ---- Document ----
  const documentElement = makeElement('html');
  const body = makeElement('body');
  const head = makeElement('head');
  const listeners: Record<string, any[]> = {};

  const doc: any = {
    nodeType: 9,
    nodeName: '#document',
    documentElement,
    body,
    head,
    activeElement: null,
    createElement: (tag: string) => { const el = makeElement(tag); el.ownerDocument = doc; return el; },
    createElementNS: (_ns: string, tag: string) => { const el = makeElement(tag); el.ownerDocument = doc; return el; },
    createTextNode: (text: string) => makeTextNode(text),
    createComment: (text: string) => makeComment(text),
    createDocumentFragment: () => makeElement('#document-fragment'),
    createEvent: (type: string) => ({ type, initEvent() {}, initCustomEvent() {} }),
    addEventListener: (t: string, fn: any) => { (listeners[t] ??= []).push(fn); },
    removeEventListener: (t: string, fn: any) => { const a = listeners[t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    dispatchEvent: (e: any) => { const a = listeners[e.type]; if (a) a.forEach((fn: any) => fn(e)); return true; },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    getElementsByTagName: () => [],
    getElementsByClassName: () => [],
    createTreeWalker: () => ({ nextNode: () => null }),
    createRange: () => ({ setStart() {}, setEnd() {}, createContextualFragment: () => makeElement('div') }),
    implementation: { hasFeature: () => false, createDocument: () => doc },
    defaultView: null,
    characterSet: 'UTF-8',
    contentType: 'text/html',
    readyState: 'complete',
    hidden: false,
    visibilityState: 'visible',
    hasFocus: () => true,
    execCommand: () => false,
  };
  documentElement.ownerDocument = doc;
  body.ownerDocument = doc;
  head.ownerDocument = doc;

  // ---- Window ----
  let hashValue = '';
  let searchValue = '';
  const location: any = {
    get hash() { return hashValue; },
    set hash(v) { hashValue = String(v); },
    get search() { return searchValue; },
    set search(v) { searchValue = String(v); },
    origin: 'http://localhost:3000',
    href: 'http://localhost:3000/',
    pathname: '/',
    host: 'localhost:3000',
    hostname: 'localhost',
    port: '3000',
    protocol: 'http:',
    assign() {},
    replace() {},
    reload() {},
    toString() { return 'http://localhost:3000/'; },
  };
  const win: any = {
    document: doc,
    location,
    addEventListener: (t: string, fn: any) => { (listeners[t] ??= []).push(fn); },
    removeEventListener: (t: string, fn: any) => { const a = listeners[t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    dispatchEvent: (e: any) => { const a = listeners[e.type]; if (a) a.forEach((fn: any) => fn(e)); return true; },
    postMessage: vi.fn(),
    CustomEvent: function (type: string, opts?: any) { return { type, detail: opts?.detail, ...opts }; },
    Event: function (type: string, opts?: any) { return { type, ...opts }; },
    HashChangeEvent: function (type: string, opts?: any) { return { type, ...opts }; },
    requestAnimationFrame: (cb: any) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: any) => clearTimeout(id),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    queueMicrotask: (cb: any) => Promise.resolve().then(cb),
    // HTML element constructors needed by React DOM's instanceof checks
    HTMLIFrameElement: function () {},
    HTMLInputElement: function () {},
    HTMLTextAreaElement: function () {},
    HTMLSelectElement: function () {},
    HTMLElement: function () {},
    Element: function () {},
    Node: function () {},
    getSelection: () => ({ rangeCount: 0, getRangeAt: () => null, removeAllRanges() {}, addRange() {} }),
  };
  win.self = win;
  win.window = win;
  win.top = win;
  win.parent = win;
  doc.defaultView = win;

  (globalThis as any).window = win;
  (globalThis as any).document = doc;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'node.js', language: 'en-US', languages: ['en-US'] },
      configurable: true,
      writable: true,
    });
  } catch {
    // navigator may already be defined in some Node.js versions
  }

  return {
    win,
    doc,
    listeners,
    reset() {
      hashValue = '';
      searchValue = '';
      for (const k of Object.keys(listeners)) delete listeners[k];
      win.parent = win;
      win.postMessage = vi.fn();
    },
  };
});

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  parseHashPage,
  parseSearchPage,
  defineHashPageRoute,
  useHashPage,
  type HashPageRoute,
} from './useHashPage';

// ===================== Pure function tests =====================

describe('parseHashPage', () => {
  it('parses valid lowercase page id from hash', () => {
    expect(parseHashPage('#page=home')).toBe('home');
    expect(parseHashPage('#page=dashboard-1')).toBe('dashboard-1');
    expect(parseHashPage('#page=a-b-c-123')).toBe('a-b-c-123');
  });

  it('returns null for uppercase page id (invalid per normalizePageId)', () => {
    expect(parseHashPage('#page=Home')).toBeNull();
    expect(parseHashPage('#page=ABC')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseHashPage('')).toBeNull();
  });

  it('returns null when page param is absent', () => {
    expect(parseHashPage('#other=foo')).toBeNull();
    expect(parseHashPage('#foo=bar')).toBeNull();
  });

  it('returns null for null/undefined input', () => {
    expect(parseHashPage(null as any)).toBeNull();
    expect(parseHashPage(undefined as any)).toBeNull();
  });

  it('strips leading # and parses query string', () => {
    expect(parseHashPage('page=home')).toBe('home');
  });

  it('filters out page ids with illegal characters', () => {
    expect(parseHashPage('#page=home_page')).toBeNull(); // underscore not allowed
    expect(parseHashPage('#page=home.page')).toBeNull(); // dot not allowed
    expect(parseHashPage('#page=home page')).toBeNull(); // space not allowed
  });
});

describe('parseSearchPage', () => {
  it('parses valid page id from search string', () => {
    expect(parseSearchPage('?page=home')).toBe('home');
    expect(parseSearchPage('?page=dashboard-1')).toBe('dashboard-1');
  });

  it('returns null for uppercase page id', () => {
    expect(parseSearchPage('?page=Home')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseSearchPage('')).toBeNull();
  });

  it('returns null when page param is absent', () => {
    expect(parseSearchPage('?other=foo')).toBeNull();
  });

  it('returns null for null input', () => {
    expect(parseSearchPage(null as any)).toBeNull();
  });

  it('strips leading ? and parses query string', () => {
    expect(parseSearchPage('page=home')).toBe('home');
  });
});

describe('defineHashPageRoute', () => {
  it('normalizes valid pages and keeps defaultPageId', () => {
    const route = defineHashPageRoute(
      [
        { id: 'dashboard', title: '工作台' },
        { id: 'settings', title: '设置' },
      ],
      { defaultPageId: 'dashboard' },
    );
    expect(route.pages).toHaveLength(2);
    expect(route.pages[0]).toEqual({ id: 'dashboard', title: '工作台' });
    expect(route.defaultPageId).toBe('dashboard');
  });

  it('returns empty pages and falls back to "home" when pages array is empty', () => {
    const route = defineHashPageRoute([], { defaultPageId: 'x' });
    expect(route.pages).toEqual([]);
    expect(route.defaultPageId).toBe('home');
  });

  it('falls back to first page id when defaultPageId is not in the list', () => {
    const route = defineHashPageRoute(
      [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
      { defaultPageId: 'z' },
    );
    expect(route.defaultPageId).toBe('a');
  });

  it('filters out pages with illegal page ids', () => {
    const route = defineHashPageRoute(
      [
        { id: 'A', title: 'Uppercase' }, // illegal → filtered
        { id: 'b', title: 'Valid' },
        { id: 'c_d', title: 'Underscore' }, // illegal → filtered
      ],
      { defaultPageId: 'b' },
    );
    expect(route.pages).toHaveLength(1);
    expect(route.pages[0].id).toBe('b');
    expect(route.defaultPageId).toBe('b');
  });

  it('filters out pages with empty title', () => {
    const route = defineHashPageRoute(
      [
        { id: 'a', title: '' },
        { id: 'b', title: 'B' },
      ],
      { defaultPageId: 'b' },
    );
    expect(route.pages).toHaveLength(1);
    expect(route.pages[0].id).toBe('b');
  });

  it('falls back to "home" when all pages are filtered out', () => {
    const route = defineHashPageRoute(
      [{ id: 'A', title: 'Bad' }],
      { defaultPageId: 'A' },
    );
    expect(route.pages).toEqual([]);
    expect(route.defaultPageId).toBe('home');
  });

  it('works without options', () => {
    const route = defineHashPageRoute([{ id: 'home', title: 'Home' }]);
    expect(route.defaultPageId).toBe('home');
  });
});

// ===================== Hook tests =====================

describe('useHashPage hook', () => {
  let root: Root | null = null;
  const result: { current: ReturnType<typeof useHashPage> | undefined } = { current: undefined };

  function renderHook(hookFn: () => ReturnType<typeof useHashPage>) {
    function TestComponent() {
      result.current = hookFn();
      return null;
    }
    const container = mock.doc.createElement('div');
    root = createRoot(container);
    act(() => {
      (root as Root).render(React.createElement(TestComponent));
    });
    return result;
  }

  beforeEach(() => {
    mock.reset();
    result.current = undefined;
    root = null;
  });

  afterEach(() => {
    if (root) {
      act(() => { (root as Root).unmount(); });
      root = null;
    }
  });

  it('initial page comes from location.hash', () => {
    mock.win.location.hash = '#page=home';
    renderHook(() => useHashPage('home'));
    expect(result.current!.page).toBe('home');
  });

  it('falls back to search when hash has no valid page', () => {
    mock.win.location.hash = '';
    mock.win.location.search = '?page=dashboard';
    renderHook(() => useHashPage('home'));
    expect(result.current!.page).toBe('dashboard');
  });

  it('falls back to defaultPageId when neither hash nor search has page', () => {
    mock.win.location.hash = '';
    mock.win.location.search = '';
    renderHook(() => useHashPage('home'));
    expect(result.current!.page).toBe('home');
  });

  it('exposes pages and defaultPageId from route', () => {
    const route: HashPageRoute = {
      pages: [{ id: 'a', title: 'A' }],
      defaultPageId: 'a',
    };
    renderHook(() => useHashPage(route));
    expect(result.current!.pages).toEqual([{ id: 'a', title: 'A' }]);
    expect(result.current!.defaultPageId).toBe('a');
  });

  it('setPage modifies location.hash', () => {
    renderHook(() => useHashPage('home'));
    act(() => {
      result.current!.setPage('about');
    });
    expect(mock.win.location.hash).toContain('page=about');
  });

  it('setPage ignores invalid page ids', () => {
    renderHook(() => useHashPage('home'));
    act(() => {
      result.current!.setPage('Invalid_Page');
    });
    expect(mock.win.location.hash).toBe('');
  });

  it('responds to hashchange event', () => {
    renderHook(() => useHashPage('home'));
    expect(result.current!.page).toBe('home');

    act(() => {
      mock.win.location.hash = '#page=changed';
      mock.win.dispatchEvent({ type: 'hashchange' });
    });
    expect(result.current!.page).toBe('changed');
  });

  it('hashchange falls back to defaultPageId when hash is cleared', () => {
    renderHook(() => useHashPage('home'));
    act(() => {
      mock.win.location.hash = '#page=changed';
      mock.win.dispatchEvent({ type: 'hashchange' });
    });
    expect(result.current!.page).toBe('changed');

    act(() => {
      mock.win.location.hash = '';
      mock.win.dispatchEvent({ type: 'hashchange' });
    });
    expect(result.current!.page).toBe('home');
  });

  it('notifies parent via postMessage on hashchange', () => {
    // Set parent to a different object so postMessage is triggered
    mock.win.parent = { postMessage: vi.fn() };

    renderHook(() => useHashPage('home'));

    act(() => {
      mock.win.location.hash = '#page=notified';
      mock.win.dispatchEvent({ type: 'hashchange' });
    });

    expect(mock.win.parent.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'AXHUB_PROTOTYPE_PAGE_CHANGE',
        pageId: 'notified',
      }),
      expect.any(String),
    );
  });

  it('does not notify parent when parent is self', () => {
    // parent === window, so no postMessage
    renderHook(() => useHashPage('home'));

    act(() => {
      mock.win.location.hash = '#page=test';
      mock.win.dispatchEvent({ type: 'hashchange' });
    });

    expect(mock.win.postMessage).not.toHaveBeenCalled();
  });

  it('sends route info via postMessage on mount when pages exist', () => {
    mock.win.parent = { postMessage: vi.fn() };
    const route: HashPageRoute = {
      pages: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
      defaultPageId: 'a',
    };

    renderHook(() => useHashPage(route));

    expect(mock.win.parent.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'AXHUB_PROTOTYPE_ROUTE_INFO',
        pages: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
        defaultPageId: 'a',
        activePageId: 'a',
      }),
      expect.any(String),
    );
  });

  it('does not send route info when pages is empty', () => {
    mock.win.parent = { postMessage: vi.fn() };
    renderHook(() => useHashPage('home'));
    expect(mock.win.parent.postMessage).not.toHaveBeenCalled();
  });
});

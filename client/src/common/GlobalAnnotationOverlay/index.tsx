/**
 * 全局标注浮层
 *
 * 通过 Vite 插件自动注入到所有原型预览页，无需原型单独接入。
 * 独立于 @axhub/annotation，自己渲染标记点和气泡，避免与原型自身的标注系统冲突。
 *
 * 能力：
 * - 浮动「添加标注」按钮
 * - 编辑模式下点击页面元素拾取
 * - 文字输入并保存为标注
 * - 标记点 fixed 定位 + 位置追踪
 * - 点击标记点查看标注内容
 * - 标注列表查看与删除
 * - localStorage 持久化（按原型名隔离）
 */

import './style.css';

import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
} from 'react';

/** 用户标注数据 */
interface UserAnnotation {
    id: string;
    title: string;
    text: string;
    color: string;
    selector: string;
    createdAt: number;
}

/** 待标注目标 */
interface PendingTarget {
    element: Element;
    rect: DOMRect;
}

/** 标记点位置 */
interface MarkerPosition {
    left: number;
    top: number;
    visible: boolean;
}

export interface GlobalAnnotationOverlayProps {
    /** 原型名，用于 localStorage 隔离 */
    prototypeName: string;
}

/** 标注宿主 Shadow DOM 的 host id，需要跳过 */
const ANNOTATION_HOST_ID = '__axhub_annotation_host__';

/** 生成随机 id */
function generateId(): string {
    const now = Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    return `ga-${now}-${rand}`;
}

/** 转义 CSS 选择器值 */
function escapeSelectorValue(value: string): string {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(value);
    }
    return value.replace(/["\\]/g, '\\$&');
}

/** 为元素生成 CSS 选择器 */
function buildSelector(element: Element): string {
    const annotationId = element.getAttribute('data-annotation-id');
    if (annotationId) {
        return `[data-annotation-id="${escapeSelectorValue(annotationId)}"]`;
    }
    const testId = element.getAttribute('data-testid');
    if (testId) {
        return `[data-testid="${escapeSelectorValue(testId)}"]`;
    }
    if (element.id) {
        return `#${escapeSelectorValue(element.id)}`;
    }

    // 回退到 nth-child 路径
    const path: string[] = [];
    let current: Element | null = element;
    while (
        current
        && current !== document.body
        && current !== document.documentElement
    ) {
        const parent: Element | null = current.parentElement;
        if (!parent) break;
        const siblings = Array.from(parent.children);
        const index = siblings.indexOf(current);
        if (index < 0) break;
        path.unshift(`*:nth-child(${index + 1})`);
        current = parent;
    }
    return path.length > 0 ? `body > ${path.join(' > ')}` : element.tagName.toLowerCase();
}

/** 生成可读标题 */
function buildElementTitle(element: Element): string {
    const tagName = element.tagName.toLowerCase();
    const text = (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (text) return text;
    if (element.id) return `${tagName}#${element.id}`;
    const annotationId = element.getAttribute('data-annotation-id');
    if (annotationId) return `${tagName}[${annotationId}]`;
    return tagName;
}

/** 判断是否属于标注查看器自身 UI */
function isAnnotationHostElement(target: Element | null): boolean {
    if (!target) return false;
    if (target.id === ANNOTATION_HOST_ID) return true;
    return Boolean(target.closest(`#${ANNOTATION_HOST_ID}`));
}

/** 判断是否属于浮层自身 UI */
function isOverlayUiElement(target: Element | null): boolean {
    if (!target) return false;
    return Boolean(target.closest('.global-annotation-overlay'));
}

/** 单个标记点组件，追踪目标元素位置 */
const AnnotationMarker: React.FC<{
    annotation: UserAnnotation;
    isSelected: boolean;
    onSelect: () => void;
    onDelete: () => void;
}> = ({ annotation, isSelected, onSelect, onDelete }) => {
    const [position, setPosition] = useState<MarkerPosition>({ left: 0, top: 0, visible: false });
    const elementRef = useRef<Element | null>(null);

    // 查找目标元素
    useEffect(() => {
        let el: Element | null = null;
        try {
            el = document.querySelector(annotation.selector);
        } catch {
            el = null;
        }
        elementRef.current = el;
    }, [annotation.selector]);

    // 追踪位置
    useEffect(() => {
        const el = elementRef.current;
        if (!el) {
            setPosition({ left: 0, top: 0, visible: false });
            return;
        }

        const update = () => {
            const rect = el.getBoundingClientRect();
            setPosition({
                left: rect.left,
                top: rect.top,
                visible: rect.width > 0 && rect.height > 0,
            });
        };

        update();

        const resizeObserver = new ResizeObserver(update);
        resizeObserver.observe(el);
        window.addEventListener('scroll', update, true);
        window.addEventListener('resize', update);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener('scroll', update, true);
            window.removeEventListener('resize', update);
        };
    }, [annotation.selector]);

    if (!position.visible) return null;

    const markerStyle: CSSProperties = {
        left: position.left,
        top: position.top,
    };

    return (
        <>
            <button
                type="button"
                className="global-annotation-marker"
                style={{ ...markerStyle, backgroundColor: annotation.color }}
                onClick={(e) => {
                    e.stopPropagation();
                    onSelect();
                }}
                title={annotation.title}
                aria-label={`标注：${annotation.title}`}
            >
                <span className="global-annotation-marker-dot" />
            </button>
            {isSelected && (
                <div
                    className="global-annotation-bubble"
                    style={{ left: position.left, top: position.top }}
                    role="dialog"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="global-annotation-bubble-header">
                        <span
                            className="global-annotation-bubble-color"
                            style={{ backgroundColor: annotation.color }}
                            aria-hidden="true"
                        />
                        <span className="global-annotation-bubble-title">{annotation.title}</span>
                        <button
                            type="button"
                            className="global-annotation-bubble-close"
                            onClick={onSelect}
                            aria-label="关闭"
                        >
                            ×
                        </button>
                    </div>
                    <p className="global-annotation-bubble-text">{annotation.text}</p>
                    <div className="global-annotation-bubble-footer">
                        <span className="global-annotation-bubble-time">
                            {new Date(annotation.createdAt).toLocaleString('zh-CN')}
                        </span>
                        <button
                            type="button"
                            className="global-annotation-bubble-delete"
                            onClick={() => onDelete()}
                        >
                            删除
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

export const GlobalAnnotationOverlay: React.FC<GlobalAnnotationOverlayProps> = ({
    prototypeName,
}) => {
    const [annotations, setAnnotations] = useState<UserAnnotation[]>([]);
    const [editMode, setEditMode] = useState(false);
    const [pendingTarget, setPendingTarget] = useState<PendingTarget | null>(null);
    const [draftText, setDraftText] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [listOpen, setListOpen] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    const storageKey = useMemo(
        () => `axhub-global-annotation:${prototypeName}`,
        [prototypeName],
    );

    // 加载已保存的标注
    useEffect(() => {
        try {
            const saved = window.localStorage.getItem(storageKey);
            if (!saved) return;
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                setAnnotations(parsed.filter((item): item is UserAnnotation => {
                    return Boolean(
                        item
                        && typeof item === 'object'
                        && item.id
                        && item.selector
                        && typeof item.text === 'string'
                    );
                }));
            }
        } catch {
            // 读取失败忽略
        }
    }, [storageKey]);

    // 持久化
    const persist = useCallback((next: UserAnnotation[]) => {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
            // 写入失败忽略
        }
    }, [storageKey]);

    // 编辑模式：拦截页面点击
    useEffect(() => {
        if (!editMode) return;

        const handleClick = (event: MouseEvent) => {
            const target = event.target as Element | null;
            if (!target) return;
            if (isAnnotationHostElement(target)) return;
            if (isOverlayUiElement(target)) return;

            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();

            setPendingTarget({ element: target, rect: target.getBoundingClientRect() });
            setDraftText('');
            setSelectedId(null);
        };

        document.addEventListener('click', handleClick, true);
        document.body.classList.add('global-annotation-editing');

        return () => {
            document.removeEventListener('click', handleClick, true);
            document.body.classList.remove('global-annotation-editing');
        };
    }, [editMode]);

    // 弹窗打开后聚焦
    useEffect(() => {
        if (!pendingTarget) return;
        const timer = window.setTimeout(() => {
            textareaRef.current?.focus();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [pendingTarget]);

    // Esc 关闭弹窗
    useEffect(() => {
        if (!pendingTarget) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setPendingTarget(null);
                setDraftText('');
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [pendingTarget]);

    // 保存标注
    const handleSave = useCallback(() => {
        if (!pendingTarget || !draftText.trim()) return;

        const annotation: UserAnnotation = {
            id: generateId(),
            title: buildElementTitle(pendingTarget.element),
            text: draftText.trim(),
            color: '#D97706',
            selector: buildSelector(pendingTarget.element),
            createdAt: Date.now(),
        };

        setAnnotations((prev) => {
            const next = [...prev, annotation];
            persist(next);
            return next;
        });

        setPendingTarget(null);
        setDraftText('');
        setEditMode(false);
    }, [pendingTarget, draftText, persist]);

    // 取消
    const handleCancel = useCallback(() => {
        setPendingTarget(null);
        setDraftText('');
    }, []);

    // 删除标注
    const handleDelete = useCallback((id: string) => {
        setAnnotations((prev) => {
            const next = prev.filter((item) => item.id !== id);
            persist(next);
            return next;
        });
        setSelectedId((prev) => (prev === id ? null : prev));
    }, [persist]);

    // 切换编辑模式
    const handleToggleEditMode = useCallback(() => {
        setEditMode((prev) => {
            const next = !prev;
            if (!next) {
                setPendingTarget(null);
                setDraftText('');
            }
            return next;
        });
    }, []);

    // 弹窗位置
    const popupStyle = useMemo<CSSProperties>(() => {
        if (!pendingTarget) return { display: 'none' };
        const { rect } = pendingTarget;
        const popupWidth = 340;
        const popupMinHeight = 220;
        const gap = 12;
        const margin = 16;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        let left = rect.right + gap;
        if (left + popupWidth > viewportWidth - margin) {
            left = Math.max(margin, rect.left - popupWidth - gap);
        }
        let top = rect.top;
        if (top + popupMinHeight > viewportHeight - margin) {
            top = Math.max(margin, viewportHeight - margin - popupMinHeight);
        }
        return { left, top, width: popupWidth, display: 'block' };
    }, [pendingTarget]);

    const hasAnnotations = annotations.length > 0;

    return (
        <div className="global-annotation-overlay">
            {/* 标记点 */}
            {annotations.map((annotation) => (
                <AnnotationMarker
                    key={annotation.id}
                    annotation={annotation}
                    isSelected={selectedId === annotation.id}
                    onSelect={() => setSelectedId(selectedId === annotation.id ? null : annotation.id)}
                    onDelete={() => handleDelete(annotation.id)}
                />
            ))}

            {/* 浮动入口按钮 */}
            <button
                type="button"
                className={[
                    'global-annotation-toggle',
                    editMode ? 'is-active' : '',
                ].filter(Boolean).join(' ')}
                onClick={handleToggleEditMode}
                aria-pressed={editMode}
                title={editMode ? '退出标注模式' : '添加标注'}
            >
                <span className="global-annotation-toggle-dot" aria-hidden="true" />
                {editMode ? '退出标注' : '添加标注'}
            </button>

            {/* 编辑模式提示条 */}
            {editMode && !pendingTarget && (
                <div className="global-annotation-hint" role="status">
                    点击页面任意元素以添加标注，按 Esc 退出
                </div>
            )}

            {/* 已添加标注列表 */}
            {hasAnnotations && (
                <div className="global-annotation-list">
                    <button
                        type="button"
                        className="global-annotation-list-toggle"
                        onClick={() => setListOpen((prev) => !prev)}
                        aria-expanded={listOpen}
                    >
                        我的标注（{annotations.length}）
                    </button>
                    {listOpen && (
                        <ul className="global-annotation-list-items">
                            {annotations.map((annotation) => (
                                <li
                                    key={annotation.id}
                                    className="global-annotation-list-item"
                                    onClick={() => setSelectedId(selectedId === annotation.id ? null : annotation.id)}
                                >
                                    <div className="global-annotation-list-item-head">
                                        <span
                                            className="global-annotation-list-item-color"
                                            style={{ backgroundColor: annotation.color }}
                                            aria-hidden="true"
                                        />
                                        <span className="global-annotation-list-item-title">
                                            {annotation.title}
                                        </span>
                                        <button
                                            type="button"
                                            className="global-annotation-list-item-delete"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(annotation.id);
                                            }}
                                            title="删除标注"
                                            aria-label="删除标注"
                                        >
                                            ×
                                        </button>
                                    </div>
                                    <p className="global-annotation-list-item-text">
                                        {annotation.text}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {/* 标注输入弹窗 */}
            {pendingTarget && (
                <>
                    <div
                        className="global-annotation-overlay-mask"
                        onClick={handleCancel}
                        aria-hidden="true"
                    />
                    <div
                        className="global-annotation-popup"
                        style={popupStyle}
                        role="dialog"
                        aria-modal="true"
                        aria-label="添加标注"
                    >
                        <div className="global-annotation-popup-header">
                            <span className="global-annotation-popup-title">添加标注</span>
                            <button
                                type="button"
                                className="global-annotation-popup-close"
                                onClick={handleCancel}
                                aria-label="关闭"
                            >
                                ×
                            </button>
                        </div>
                        <div className="global-annotation-popup-target">
                            目标元素：<strong>{buildElementTitle(pendingTarget.element)}</strong>
                        </div>
                        <textarea
                            ref={textareaRef}
                            className="global-annotation-textarea"
                            placeholder="请输入标注内容…"
                            value={draftText}
                            onChange={(event) => setDraftText(event.target.value)}
                            onKeyDown={(event) => {
                                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                                    event.preventDefault();
                                    handleSave();
                                }
                            }}
                            rows={4}
                        />
                        <div className="global-annotation-popup-actions">
                            <span className="global-annotation-popup-tip">
                                Ctrl/⌘ + Enter 保存
                            </span>
                            <div className="global-annotation-popup-buttons">
                                <button
                                    type="button"
                                    className="global-annotation-btn is-secondary"
                                    onClick={handleCancel}
                                >
                                    取消
                                </button>
                                <button
                                    type="button"
                                    className="global-annotation-btn is-primary"
                                    onClick={handleSave}
                                    disabled={!draftText.trim()}
                                >
                                    保存标注
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default GlobalAnnotationOverlay;

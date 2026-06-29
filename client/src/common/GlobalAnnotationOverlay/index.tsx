/**
 * 全局标注浮层
 *
 * 通过 Vite 插件自动注入到所有原型预览页，无需原型单独接入。
 * 独立于 @axhub/annotation，自己渲染标记点和气泡，避免与原型自身的标注系统冲突。
 *
 * 能力：
 * - 入口停靠在左上角，可收起为边界小标签
 * - 浮动「添加标注」按钮 + 「我的标注」列表
 * - 编辑模式下点击页面元素拾取
 * - 颜色自定义（预设色板）
 * - 文字 + 链接 + 图片 + 文件附件
 * - 标注可导出为 PNG 图片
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

/** 标注链接 */
interface AnnotationLink {
    id: string;
    title: string;
    url: string;
}

/** 标注附件（图片 / 文件统一结构，base64 存储） */
interface AnnotationAttachment {
    id: string;
    name: string;
    size: number;
    mime: string;
    /** base64 data URL，localStorage 存储 */
    data: string;
}

/** 用户标注数据 */
interface UserAnnotation {
    id: string;
    title: string;
    text: string;
    color: string;
    selector: string;
    createdAt: number;
    links?: AnnotationLink[];
    images?: AnnotationAttachment[];
    files?: AnnotationAttachment[];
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
    /** 只读模式：隐藏添加标注 UI，不进入编辑模式；适合导出 HTML 烘焙标注场景 */
    readOnly?: boolean;
    /** 初始标注数据；若提供则跳过 localStorage 读取（用于烘焙导出） */
    initialAnnotations?: UserAnnotation[];
}

/** 标注宿主 Shadow DOM 的 host id，需要跳过 */
const ANNOTATION_HOST_ID = '__axhub_annotation_host__';

/** 颜色预设 */
const COLOR_PRESETS = [
    '#D97706', // 橙
    '#E11D48', // 红
    '#059669', // 绿
    '#2563EB', // 蓝
    '#7C3AED', // 紫
    '#475569', // 灰
];

/** 单文件大小上限：1MB */
const MAX_FILE_SIZE = 1 * 1024 * 1024;
/** 单条标注附件数量上限 */
const MAX_ATTACHMENTS_PER_TYPE = 3;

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

/** 格式化文件大小 */
function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** 读取文件为 data URL */
function readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

/** 触发 data URL 下载 */
function downloadDataUrl(dataUrl: string, filename: string) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

/** 将标注导出为 PNG 图片 */
function exportAnnotationToImage(annotation: UserAnnotation) {
    const width = 640;
    const padding = 28;
    const lineHeight = 22;
    const titleHeight = 60;
    const footerHeight = 48;

    // 正文按宽度换行
    const wrapText = (text: string, maxWidth: number, ctx: CanvasRenderingContext2D) => {
        const lines: string[] = [];
        text.split('\n').forEach((paragraph) => {
            if (!paragraph) {
                lines.push('');
                return;
            }
            let current = '';
            for (const ch of paragraph) {
                const test = current + ch;
                if (ctx.measureText(test).width > maxWidth && current) {
                    lines.push(current);
                    current = ch;
                } else {
                    current = test;
                }
            }
            if (current) lines.push(current);
        });
        return lines;
    };

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    const textLines = wrapText(annotation.text || '（无文字内容）', width - padding * 2, ctx);

    // 链接行
    const linkLines = (annotation.links || []).map((l) => `🔗 ${l.title || l.url}`);
    const fileLines = (annotation.files || []).map((f) => `📎 ${f.name}`);
    const imageCount = (annotation.images || []).length;
    const imageLines = imageCount > 0 ? [`🖼 ${imageCount} 张图片`] : [];

    const extraLines = [...linkLines, ...fileLines, ...imageLines];
    const totalLines = textLines.length + extraLines.length;

    const contentHeight = totalLines * lineHeight + 32;
    const height = titleHeight + contentHeight + footerHeight;

    canvas.width = width;
    canvas.height = height;

    // 背景
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // 顶部色条
    ctx.fillStyle = annotation.color;
    ctx.fillRect(0, 0, width, 6);

    // 标题
    ctx.fillStyle = '#1f2329';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(annotation.title.slice(0, 40), padding, 42);

    // 正文
    ctx.fillStyle = '#4e5969';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    let y = titleHeight + 24;
    textLines.forEach((line) => {
        ctx.fillText(line, padding, y);
        y += lineHeight;
    });

    // 附件
    if (extraLines.length > 0) {
        y += 8;
        ctx.fillStyle = '#86909c';
        ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
        extraLines.forEach((line) => {
            ctx.fillText(line, padding, y);
            y += lineHeight;
        });
    }

    // 底部时间
    ctx.fillStyle = '#c9cdd4';
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
    const time = new Date(annotation.createdAt).toLocaleString('zh-CN');
    ctx.fillText(`Axhub Make · ${time}`, padding, height - 20);

    // 边框
    ctx.strokeStyle = '#e5e6eb';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    const dataUrl = canvas.toDataURL('image/png');
    const safeTitle = annotation.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
    downloadDataUrl(dataUrl, `标注-${safeTitle}.png`);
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

    const links = annotation.links || [];
    const images = annotation.images || [];
    const files = annotation.files || [];
    const hasAttachments = links.length > 0 || images.length > 0 || files.length > 0;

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
                            className="global-annotation-bubble-action"
                            onClick={() => exportAnnotationToImage(annotation)}
                            title="保存为图片"
                            aria-label="保存为图片"
                        >
                            保存图片
                        </button>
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

                    {hasAttachments && (
                        <div className="global-annotation-bubble-attachments">
                            {images.length > 0 && (
                                <div className="global-annotation-attachment-group">
                                    <div className="global-annotation-attachment-label">图片</div>
                                    <div className="global-annotation-image-grid">
                                        {images.map((img) => (
                                            <a
                                                key={img.id}
                                                className="global-annotation-image-item"
                                                href={img.data}
                                                target="_blank"
                                                rel="noreferrer"
                                                title={img.name}
                                            >
                                                <img src={img.data} alt={img.name} />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {links.length > 0 && (
                                <div className="global-annotation-attachment-group">
                                    <div className="global-annotation-attachment-label">链接</div>
                                    <ul className="global-annotation-link-list">
                                        {links.map((link) => (
                                            <li key={link.id}>
                                                <a href={link.url} target="_blank" rel="noreferrer" title={link.url}>
                                                    {link.title || link.url}
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {files.length > 0 && (
                                <div className="global-annotation-attachment-group">
                                    <div className="global-annotation-attachment-label">文件</div>
                                    <ul className="global-annotation-file-list">
                                        {files.map((file) => (
                                            <li key={file.id}>
                                                <a href={file.data} download={file.name} title={`${file.name} (${formatFileSize(file.size)})`}>
                                                    <span className="global-attachment-name">{file.name}</span>
                                                    <span className="global-attachment-size">{formatFileSize(file.size)}</span>
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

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
    readOnly = false,
    initialAnnotations,
}) => {
    const [annotations, setAnnotations] = useState<UserAnnotation[]>([]);
    const [editMode, setEditMode] = useState(false);
    const [pendingTarget, setPendingTarget] = useState<PendingTarget | null>(null);
    const [draftText, setDraftText] = useState('');
    const [draftColor, setDraftColor] = useState(COLOR_PRESETS[0]);
    const [draftLinks, setDraftLinks] = useState<AnnotationLink[]>([]);
    const [draftImages, setDraftImages] = useState<AnnotationAttachment[]>([]);
    const [draftFiles, setDraftFiles] = useState<AnnotationAttachment[]>([]);
    const [draftError, setDraftError] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [listOpen, setListOpen] = useState(false);
    const [dockCollapsed, setDockCollapsed] = useState(false);
    const [linkTitleDraft, setLinkTitleDraft] = useState('');
    const [linkUrlDraft, setLinkUrlDraft] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const imageInputRef = useRef<HTMLInputElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    // 用 ref 同步读取当前 draft 数量，避免在 setState updater 中调用其他 setState
    const draftImagesRef = useRef<AnnotationAttachment[]>([]);
    const draftFilesRef = useRef<AnnotationAttachment[]>([]);
    useEffect(() => { draftImagesRef.current = draftImages; }, [draftImages]);
    useEffect(() => { draftFilesRef.current = draftFiles; }, [draftFiles]);

    const storageKey = useMemo(
        () => `axhub-global-annotation:${prototypeName}`,
        [prototypeName],
    );

    // 加载已保存的标注
    useEffect(() => {
        // 只读 + initialAnnotations：直接使用外部数据，不读 localStorage
        if (readOnly && initialAnnotations) {
            setAnnotations(initialAnnotations);
            return;
        }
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
    }, [storageKey, readOnly, initialAnnotations]);

    // 持久化
    const persist = useCallback((next: UserAnnotation[]) => {
        // 只读模式不写 localStorage
        if (readOnly) return;
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch (err) {
            // 写入失败（通常为超限）
            // eslint-disable-next-line no-console
            console.warn('[GlobalAnnotationOverlay] 持久化失败，可能是附件总量超出 localStorage 限制', err);
        }
    }, [storageKey, readOnly]);

    // 编辑模式：拦截页面点击
    useEffect(() => {
        if (!editMode || readOnly) return;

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
            setDraftColor(COLOR_PRESETS[0]);
            setDraftLinks([]);
            setDraftImages([]);
            setDraftFiles([]);
            setDraftError(null);
            setEditMode(false);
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

    const closePopup = useCallback(() => {
        setPendingTarget(null);
        setDraftText('');
        setDraftLinks([]);
        setDraftImages([]);
        setDraftFiles([]);
        setDraftError(null);
        setLinkTitleDraft('');
        setLinkUrlDraft('');
    }, []);

    // 添加图片附件
    const addImageFile = useCallback(async (file: File) => {
        if (file.size > MAX_FILE_SIZE) {
            setDraftError(`图片过大（${formatFileSize(file.size)}），单文件上限 1MB`);
            return;
        }
        if (draftImagesRef.current.length >= MAX_ATTACHMENTS_PER_TYPE) {
            setDraftError(`每条标注最多 ${MAX_ATTACHMENTS_PER_TYPE} 张图片`);
            return;
        }
        setDraftError(null);
        const data = file.type.startsWith('image/') ? await readFileAsDataURL(file) : '';
        setDraftImages((prev) => {
            if (prev.length >= MAX_ATTACHMENTS_PER_TYPE) return prev;
            return [
                ...prev,
                {
                    id: generateId(),
                    name: file.name,
                    size: file.size,
                    mime: file.type,
                    data,
                },
            ];
        });
    }, []);

    // 添加文件附件
    const addRegularFile = useCallback(async (file: File) => {
        if (file.size > MAX_FILE_SIZE) {
            setDraftError(`文件过大（${formatFileSize(file.size)}），单文件上限 1MB`);
            return;
        }
        if (draftFilesRef.current.length >= MAX_ATTACHMENTS_PER_TYPE) {
            setDraftError(`每条标注最多 ${MAX_ATTACHMENTS_PER_TYPE} 个文件`);
            return;
        }
        setDraftError(null);
        const data = await readFileAsDataURL(file);
        setDraftFiles((prev) => {
            if (prev.length >= MAX_ATTACHMENTS_PER_TYPE) return prev;
            return [
                ...prev,
                {
                    id: generateId(),
                    name: file.name,
                    size: file.size,
                    mime: file.type,
                    data,
                },
            ];
        });
    }, []);

    // 添加链接
    const addLink = useCallback(() => {
        const url = linkUrlDraft.trim();
        if (!url) return;
        const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        setDraftLinks((prev) => [...prev, {
            id: generateId(),
            title: linkTitleDraft.trim() || url,
            url: normalized,
        }]);
        setLinkTitleDraft('');
        setLinkUrlDraft('');
    }, [linkTitleDraft, linkUrlDraft]);

    // 保存标注
    const handleSave = useCallback(() => {
        if (!pendingTarget || !draftText.trim()) return;

        const annotation: UserAnnotation = {
            id: generateId(),
            title: buildElementTitle(pendingTarget.element),
            text: draftText.trim(),
            color: draftColor,
            selector: buildSelector(pendingTarget.element),
            createdAt: Date.now(),
        };
        if (draftLinks.length > 0) annotation.links = draftLinks;
        if (draftImages.length > 0) annotation.images = draftImages;
        if (draftFiles.length > 0) annotation.files = draftFiles;

        setAnnotations((prev) => {
            const next = [...prev, annotation];
            persist(next);
            return next;
        });

        closePopup();
    }, [pendingTarget, draftText, draftColor, draftLinks, draftImages, draftFiles, persist, closePopup]);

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
        if (readOnly) return;
        setEditMode((prev) => {
            const next = !prev;
            if (!next) {
                closePopup();
            }
            return next;
        });
    }, [closePopup, readOnly]);

    // 粘贴图片
    useEffect(() => {
        if (!pendingTarget) return;
        const handlePaste = (event: ClipboardEvent) => {
            const items = event.clipboardData?.items;
            if (!items) return;
            const imageItems: DataTransferItem[] = [];
            for (let i = 0; i < items.length; i += 1) {
                if (items[i].type.startsWith('image/')) {
                    imageItems.push(items[i]);
                }
            }
            if (imageItems.length === 0) return;
            event.preventDefault();
            imageItems.forEach((item) => {
                const file = item.getAsFile();
                if (!file) return;
                void addImageFile(file);
            });
        };
        document.addEventListener('paste', handlePaste);
        return () => document.removeEventListener('paste', handlePaste);
    }, [pendingTarget, addImageFile]);

    // Esc 关闭弹窗
    useEffect(() => {
        if (!pendingTarget) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                closePopup();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [pendingTarget, closePopup]);

    // 弹窗位置（弹出在拾取元素附近）
    const popupStyle = useMemo<CSSProperties>(() => {
        if (!pendingTarget) return { display: 'none' };
        const { rect } = pendingTarget;
        const popupWidth = 380;
        const popupMinHeight = 320;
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

    const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files) return;
        Array.from(files).forEach((f) => void addImageFile(f));
        e.target.value = '';
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files) return;
        Array.from(files).forEach((f) => void addRegularFile(f));
        e.target.value = '';
    };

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

            {/* 左上角停靠栏（只读模式隐藏） */}
            {!readOnly && (
            <div
                className={[
                    'global-annotation-dock',
                    dockCollapsed ? 'is-collapsed' : '',
                ].filter(Boolean).join(' ')}
            >
                {dockCollapsed ? (
                    <button
                        type="button"
                        className="global-annotation-dock-tab"
                        onClick={() => setDockCollapsed(false)}
                        title="展开标注面板"
                        aria-label="展开标注面板"
                    >
                        <span className="global-annotation-dock-tab-icon" aria-hidden="true">标</span>
                        {hasAnnotations && (
                            <span className="global-annotation-dock-tab-count">
                                {annotations.length}
                            </span>
                        )}
                    </button>
                ) : (
                    <div className="global-annotation-dock-panel">
                        <div className="global-annotation-dock-header">
                            <span className="global-annotation-dock-title">标注</span>
                            <button
                                type="button"
                                className="global-annotation-dock-collapse"
                                onClick={() => setDockCollapsed(true)}
                                title="收起为小标签"
                                aria-label="收起为小标签"
                            >
                                收起
                            </button>
                        </div>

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
                    </div>
                )}
            </div>
            )}

            {/* 编辑模式提示条 */}
            {editMode && !pendingTarget && (
                <div className="global-annotation-hint" role="status">
                    点击页面任意元素以添加标注，按 Esc 退出
                </div>
            )}

            {/* 标注输入弹窗 */}
            {pendingTarget && (
                <>
                    <div
                        className="global-annotation-overlay-mask"
                        onClick={closePopup}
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
                                onClick={closePopup}
                                aria-label="关闭"
                            >
                                ×
                            </button>
                        </div>

                        <div className="global-annotation-popup-body">
                            <div className="global-annotation-popup-target">
                                目标元素：<strong>{buildElementTitle(pendingTarget.element)}</strong>
                            </div>

                            {/* 颜色选择 */}
                            <div className="global-annotation-popup-field">
                                <label className="global-annotation-field-label">颜色</label>
                                <div className="global-annotation-color-picker">
                                    {COLOR_PRESETS.map((color) => (
                                        <button
                                            key={color}
                                            type="button"
                                            className={[
                                                'global-annotation-color-swatch',
                                                draftColor === color ? 'is-selected' : '',
                                            ].filter(Boolean).join(' ')}
                                            style={{ backgroundColor: color }}
                                            onClick={() => setDraftColor(color)}
                                            aria-label={`选择颜色 ${color}`}
                                            aria-pressed={draftColor === color}
                                        />
                                    ))}
                                    <label
                                        className="global-annotation-color-custom"
                                        title="自定义颜色"
                                    >
                                        <input
                                            type="color"
                                            value={draftColor}
                                            onChange={(e) => setDraftColor(e.target.value)}
                                        />
                                        <span
                                            className="global-annotation-color-custom-preview"
                                            style={{ backgroundColor: draftColor }}
                                        />
                                    </label>
                                </div>
                            </div>

                            {/* 文字 */}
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

                            {/* 链接 */}
                            <div className="global-annotation-popup-field">
                                <label className="global-annotation-field-label">链接</label>
                                <div className="global-annotation-link-input">
                                    <input
                                        type="text"
                                        className="global-annotation-input"
                                        placeholder="标题（可选）"
                                        value={linkTitleDraft}
                                        onChange={(e) => setLinkTitleDraft(e.target.value)}
                                    />
                                    <input
                                        type="text"
                                        className="global-annotation-input"
                                        placeholder="https://"
                                        value={linkUrlDraft}
                                        onChange={(e) => setLinkUrlDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addLink();
                                            }
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="global-annotation-btn is-secondary is-small"
                                        onClick={addLink}
                                        disabled={!linkUrlDraft.trim()}
                                    >
                                        添加
                                    </button>
                                </div>
                                {draftLinks.length > 0 && (
                                    <ul className="global-annotation-chip-list">
                                        {draftLinks.map((link) => (
                                            <li key={link.id} className="global-annotation-chip">
                                                <span className="global-annotation-chip-text">
                                                    {link.title}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="global-annotation-chip-remove"
                                                    onClick={() => setDraftLinks((prev) => prev.filter((l) => l.id !== link.id))}
                                                    aria-label="移除链接"
                                                >
                                                    ×
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* 图片 */}
                            <div className="global-annotation-popup-field">
                                <label className="global-annotation-field-label">
                                    图片（可粘贴 / 上传，单张 ≤ 1MB，最多 {MAX_ATTACHMENTS_PER_TYPE} 张）
                                </label>
                                <div className="global-annotation-attach-actions">
                                    <button
                                        type="button"
                                        className="global-annotation-btn is-secondary is-small"
                                        onClick={() => imageInputRef.current?.click()}
                                    >
                                        上传图片
                                    </button>
                                    <input
                                        ref={imageInputRef}
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        hidden
                                        onChange={handleImageInputChange}
                                    />
                                    <span className="global-annotation-attach-hint">或直接 Ctrl/⌘+V 粘贴</span>
                                </div>
                                {draftImages.length > 0 && (
                                    <div className="global-annotation-draft-image-grid">
                                        {draftImages.map((img) => (
                                            <div key={img.id} className="global-annotation-draft-image">
                                                <img src={img.data} alt={img.name} />
                                                <button
                                                    type="button"
                                                    className="global-annotation-draft-image-remove"
                                                    onClick={() => setDraftImages((prev) => prev.filter((i) => i.id !== img.id))}
                                                    aria-label="移除图片"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* 文件 */}
                            <div className="global-annotation-popup-field">
                                <label className="global-annotation-field-label">
                                    文件（单个 ≤ 1MB，最多 {MAX_ATTACHMENTS_PER_TYPE} 个）
                                </label>
                                <div className="global-annotation-attach-actions">
                                    <button
                                        type="button"
                                        className="global-annotation-btn is-secondary is-small"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        上传文件
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        multiple
                                        hidden
                                        onChange={handleFileInputChange}
                                    />
                                </div>
                                {draftFiles.length > 0 && (
                                    <ul className="global-annotation-draft-file-list">
                                        {draftFiles.map((file) => (
                                            <li key={file.id} className="global-annotation-draft-file">
                                                <span className="global-attachment-name">{file.name}</span>
                                                <span className="global-attachment-size">{formatFileSize(file.size)}</span>
                                                <button
                                                    type="button"
                                                    className="global-annotation-chip-remove"
                                                    onClick={() => setDraftFiles((prev) => prev.filter((f) => f.id !== file.id))}
                                                    aria-label="移除文件"
                                                >
                                                    ×
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {draftError && (
                                <div className="global-annotation-popup-error" role="alert">
                                    {draftError}
                                </div>
                            )}
                        </div>

                        <div className="global-annotation-popup-actions">
                            <span className="global-annotation-popup-tip">
                                Ctrl/⌘ + Enter 保存
                            </span>
                            <div className="global-annotation-popup-buttons">
                                <button
                                    type="button"
                                    className="global-annotation-btn is-secondary"
                                    onClick={closePopup}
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

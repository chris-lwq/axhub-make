import { afterEach, describe, expect, it, vi } from 'vitest';

import { downloadExportHtmlArchive } from './export.api';

describe('downloadExportHtmlArchive', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('passes includeSource when downloading HTML with source files', async () => {
        const click = vi.fn();
        const appendChild = vi.fn();
        const removeChild = vi.fn();
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            headers: new Headers({ 'Content-Disposition': 'attachment; filename="home-html.zip"' }),
            blob: async () => new Blob(['zip']),
        } as Response);

        vi.stubGlobal('document', {
            body: {
                appendChild,
                removeChild,
            },
            createElement: vi.fn(() => ({
                href: '',
                download: '',
                click,
            })),
        });
        vi.stubGlobal('URL', {
            createObjectURL: vi.fn(() => 'blob:export-html'),
            revokeObjectURL: vi.fn(),
        });

        await expect(downloadExportHtmlArchive('prototypes/home', { includeSource: true })).resolves.toBe('home-html.zip');

        expect(fetchMock).toHaveBeenCalledWith('/api/export-html?path=prototypes%2Fhome&includeSource=1', { method: 'GET' });
        expect(click).toHaveBeenCalledTimes(1);
        expect(appendChild).toHaveBeenCalledTimes(1);
        expect(removeChild).toHaveBeenCalledTimes(1);
    });

    it('POSTs annotation data when downloading HTML with annotations', async () => {
        const click = vi.fn();
        const appendChild = vi.fn();
        const removeChild = vi.fn();
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            headers: new Headers({ 'Content-Disposition': 'attachment; filename="home-html.zip"' }),
            blob: async () => new Blob(['zip']),
        } as Response);

        vi.stubGlobal('document', {
            body: {
                appendChild,
                removeChild,
            },
            createElement: vi.fn(() => ({
                href: '',
                download: '',
                click,
            })),
        });
        vi.stubGlobal('URL', {
            createObjectURL: vi.fn(() => 'blob:export-html'),
            revokeObjectURL: vi.fn(),
        });

        const annotations = [{ id: 'ga-1', text: '标注示例' }];
        await expect(downloadExportHtmlArchive('prototypes/home', { annotations })).resolves.toBe('home-html.zip');

        expect(fetchMock).toHaveBeenCalledWith(
            '/api/export-html?path=prototypes%2Fhome&includeAnnotations=1',
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ annotations }),
            },
        );
    });
});

/**
 * Reading study material that has no selectable text: scanned PDFs and
 * photos of notes or book pages.
 *
 * On the device: each PDF page is drawn to an image (pdf.js) and photos are
 * shrunk, both to JPEG. Then Firebase AI Logic reads the text from each image
 * with hybrid inference: Gemini Nano on the device when it is available
 * (JPEG input is supported on-device), the cloud model otherwise.
 */
import { chooseRoute, generateFromImage } from './ai';

export const MAX_OCR_PAGES = 20;
export const MAX_IMAGES = 10;
const MAX_SIDE = 1600;

export interface PageImage {
  /** base64 JPEG without the "data:" prefix, for the AI. */
  data: string;
  /** Small data URL for showing a thumbnail. */
  thumb: string;
}

/** Where processing is: reading text, preparing page images, reading images (OCR), writing the lesson, saving. */
export type ReadProgress = { stage: 'text' | 'render' | 'ocr' | 'write' | 'save'; done: number; total: number };

const toJpeg = (canvas: HTMLCanvasElement, quality = 0.82) => canvas.toDataURL('image/jpeg', quality);

function thumbOf(canvas: HTMLCanvasElement): string {
  const w = 160;
  const t = document.createElement('canvas');
  t.width = w;
  t.height = Math.round((canvas.height / canvas.width) * w);
  t.getContext('2d')!.drawImage(canvas, 0, 0, t.width, t.height);
  return toJpeg(t, 0.7);
}

function pageImage(canvas: HTMLCanvasElement): PageImage {
  return { data: toJpeg(canvas).split(',')[1], thumb: thumbOf(canvas) };
}

/** Draws PDF pages to images, at about 1600 px on the long side. */
export async function renderPdfPages(file: File, onProgress?: (p: ReadProgress) => void): Promise<{ pages: PageImage[]; total: number }> {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
  const count = Math.min(pdf.numPages, MAX_OCR_PAGES);
  const pages: PageImage[] = [];
  for (let n = 1; n <= count; n++) {
    onProgress?.({ stage: 'render', done: n - 1, total: count });
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    pages.push(pageImage(canvas));
  }
  return { pages, total: pdf.numPages };
}

/** Photos are shrunk to 1600 px on the long side and saved as JPEG (phone photos are often 4000 px). */
export async function imageFilesToPages(files: File[], onProgress?: (p: ReadProgress) => void): Promise<PageImage[]> {
  const pages: PageImage[] = [];
  for (let i = 0; i < files.length; i++) {
    onProgress?.({ stage: 'render', done: i, total: files.length });
    const bitmap = await createImageBitmap(files[i], { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    pages.push(pageImage(canvas));
  }
  return pages;
}

const OCR_PROMPT =
  'This is a photo or scan of a page of study material. Write out all the text on the page exactly as it is written, in its original language (Arabic, English or both). Keep headings, lists and the reading order. Write mathematical formulas in LaTeX between $...$. Do not translate, summarise or add anything. If there is no text, reply with an empty string.';

/** Reads the text of every page image with the AI, one page at a time. */
export async function ocrPages(pages: PageImage[], _total: number, onProgress?: (p: ReadProgress) => void): Promise<string> {
  let text = '';
  for (let i = 0; i < pages.length; i++) {
    onProgress?.({ stage: 'ocr', done: i, total: pages.length });
    const res = await generateFromImage(OCR_PROMPT, pages[i].data, chooseRoute(OCR_PROMPT.length));
    text += `\n[Page ${i + 1}]\n${res.text.trim()}\n`;
  }
  onProgress?.({ stage: 'ocr', done: pages.length, total: pages.length });
  return text.trim();
}

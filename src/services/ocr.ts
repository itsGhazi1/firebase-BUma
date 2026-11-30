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

export function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error(`Could not read ${file.name} as binary data.`));
    };
    reader.onerror = () => reject(reader.error ?? new Error(`Could not read ${file.name}.`));
    reader.onabort = () => reject(new Error(`Reading ${file.name} was cancelled.`));
    reader.readAsArrayBuffer(file);
  });
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; dispose: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, dispose: () => bitmap.close() };
    } catch {
      // Fall back to an HTML image decoder for mobile browsers with partial bitmap support.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    const loaded = new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`Could not decode image file "${file.name}".`));
    });
    image.src = url;
    await loaded;
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, dispose: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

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
  const pdf = await getDocument({ data: await readFileAsArrayBuffer(file) }).promise;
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
    const decoded = await decodeImage(files[i]);
    try {
      const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(decoded.width * scale);
      canvas.height = Math.round(decoded.height * scale);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser could not prepare the image for reading.');
      context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
      pages.push(pageImage(canvas));
    } finally {
      decoded.dispose();
    }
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

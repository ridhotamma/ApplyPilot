import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDF_MAX_IMPORT_BYTES } from '~/lib/constants';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function extractPdfTextFromData(
  data: Uint8Array,
): Promise<string> {
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;

  try {
    const pages: string[] = [];
    const pageCount = Math.min(doc.numPages, 12);

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = '';
      let lastY: number | undefined;

      for (const raw of content.items) {
        const item = raw as { str?: string; transform?: number[] };
        if (typeof item.str !== 'string') continue;
        const y = item.transform?.[5];
        if (
          lastY !== undefined &&
          typeof y === 'number' &&
          Math.abs(y - lastY) > 4
        ) {
          text += '\n';
        }
        text += `${item.str} `;
        if (typeof y === 'number') lastY = y;
      }

      pages.push(text.trim());
    }

    const text = pages
      .join('\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (text.length < 60) {
      throw new Error(
        'This PDF has no selectable text (it may be a scan). Paste your CV text into the profile editor instead.',
      );
    }

    return text.slice(0, 40_000);
  } finally {
    await task.destroy();
  }
}

export async function extractPdfText(file: File): Promise<string> {
  if (file.size > PDF_MAX_IMPORT_BYTES) {
    throw new Error('That PDF is larger than 15 MB. Upload a smaller file.');
  }

  return extractPdfTextFromData(new Uint8Array(await file.arrayBuffer()));
}

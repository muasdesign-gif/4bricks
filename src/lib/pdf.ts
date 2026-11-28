import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export interface PDFContactRow {
  name: string;
  phone: string;
  area: string | null;
  block: string | null;
  company: string | null;
  notes: string;
}

export async function parseContactsPDF(file: File): Promise<PDFContactRow[]> {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({
    data,
    useWorkerFetch: false,
    disableFontFace: true,
  }).promise;
  const records: PDFContactRow[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const items = content.items
      .map((item) => item as { str?: string; transform?: number[] })
      .filter((item): item is { str: string; transform: number[] } => Boolean(item.str?.trim() && item.transform))
      .map((item) => ({ str: item.str.trim(), x: item.transform[4], y: item.transform[5] }));
    const nameItems = items.filter((item) => item.x >= 30 && item.x < 150 && item.y < 480 && item.y > 25);
    const anchors = [...new Map(nameItems.map((item) => [Math.round(item.y), item.y])).values()].sort((a, b) => b - a);

    for (let index = 0; index < anchors.length; index++) {
      const y = anchors[index];
      const nextY = anchors[index + 1] ?? 20;
      const cell = (minX: number, maxX: number): string => items
        .filter((item) => item.x >= minX && item.x < maxX && item.y <= y + 1 && item.y > nextY + 1)
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .map((item) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const name = cell(30, 181);
      const phone = cell(181, 287);
      if (!name || phone.replace(/\D/g, '').length < 7) continue;
      records.push({
        name,
        phone,
        area: cell(287, 397) || null,
        block: cell(397, 627) || null,
        company: cell(627, 774) || null,
        notes: `Imported from PDF page ${pageNumber}`,
      });
    }
  }

  return records;
}

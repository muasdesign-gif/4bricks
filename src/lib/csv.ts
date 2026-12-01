export function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const delimiter = detectDelimiter(lines[0]);
  const headers = parseRow(lines[0], delimiter).map(normalizeHeader);
  return lines.slice(1).map((line) => {
    const values = parseRow(line, delimiter);
    const obj: Record<string, string> = {};
    headers.forEach((header, index) => {
      obj[header] = (values[index] || '').trim();
    });
    return obj;
  });
}

function detectDelimiter(header: string): string {
  const candidates = [',', '\t', ';', '|'];
  return candidates.reduce((best, delimiter) =>
    countOccurrences(header, delimiter) > countOccurrences(header, best) ? delimiter : best, ',');
}

function countOccurrences(value: string, character: string): number {
  return value.split(character).length - 1;
}

function normalizeHeader(header: string): string {
  return header.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function findCSVValue(row: Record<string, string>, aliases: string[]): string {
  for (const alias of aliases) {
    const value = row[normalizeHeader(alias)];
    if (value?.trim()) return value.trim();
  }
  return '';
}

export async function parseSpreadsheet(file: File): Promise<Record<string, string>[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    return parseCSV(await file.text());
  }

  if (name.endsWith('.rar')) {
    const unrar = await import('node-unrar-js/esm/index.esm.js');
    const data = new Uint8Array(await file.arrayBuffer());
    const extractor = await unrar.createExtractorFromData({ data });
    const fileList = [...extractor.getFileList().fileHeaders];
    const supportedNames = fileList
      .filter((header) => !header.flags.directory)
      .map((header) => header.name)
      .filter((filename) => /\.(csv|txt|xlsx|xls)$/i.test(filename));
    const extractedFiles = [...extractor.extract({}).files];

    for (const supportedName of supportedNames) {
      const extractedFile = extractedFiles.find((item) =>
        item.fileHeader.name === supportedName && item.extraction
      );
      if (!extractedFile?.extraction) continue;
      const innerFile = new File([extractedFile.extraction], supportedName);
      const rows = await parseSpreadsheet(innerFile);
      if (rows.length) return rows;
    }
    return [];
  }

  const { read, utils } = await import('xlsx');
  const workbook = read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  const matrix = utils.sheet_to_json<(string | number | boolean | null)[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: '',
    raw: false,
  });
  if (matrix.length < 2) return [];

  const headers = (matrix[0] || []).map((value) => normalizeHeader(String(value ?? '')));
  return matrix.slice(1)
    .filter((row) => row.some((value) => String(value ?? '').trim()))
    .map((row) => {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        record[header] = String(row[index] ?? '').trim();
      });
      return record;
    });
}

function parseRow(row: string, delimiter = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const char = row[i];
    if (char === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

export function downloadTemplate(filename: string, headers: string[], sampleRow: (string | number)[]) {
  const escape = (value: string | number) => {
    const text = String(value);
    return text.includes(',') || text.includes('"') || text.includes('\n')
      ? `"${text.replace(/"/g, '""')}"`
      : text;
  };
  const csv = [headers.map(escape).join(','), sampleRow.map(escape).join(',')].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const escape = (val: string | number | null) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

import type { Order } from '@buggybooks/types';

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r\n]/;
const PDF_MAX_LINE_LENGTH = 80;
const PDF_START_Y = 740;
const PDF_BOTTOM_MARGIN = 52;
const PDF_LINE_HEIGHT = 16;

export function sanitizeReceiptFilenameId(orderId: string): string {
  return orderId.replace(/[^a-zA-Z0-9_-]/g, '') || 'order';
}

export function escapeCsvCell(value: string, neutralizeFormula = true): string {
  const safeValue = neutralizeFormula && CSV_FORMULA_PREFIX.test(value) ? `'${value}` : value;
  const escapedQuotes = safeValue.replace(/"/g, '""');
  if (/[",\r\n]/.test(escapedQuotes)) {
    return `"${escapedQuotes}"`;
  }
  return escapedQuotes;
}

export function formatOrderReceiptCsv(order: Order): string {
  const header = 'Order ID,Date,Customer Name,Book ID,Book Title,Author,Unit Price,Order Total';
  const rows: string[] = [header];

  const orderIdCell = escapeCsvCell(order.id);
  const dateCell = escapeCsvCell(order.date);
  const customerCell = escapeCsvCell(order.customerName);
  const totalCell = escapeCsvCell(order.total.toFixed(2), false);

  if (order.items.length === 0) {
    rows.push([orderIdCell, dateCell, customerCell, '', '', '', '', totalCell].join(','));
  } else {
    for (const item of order.items) {
      rows.push([
        orderIdCell,
        dateCell,
        customerCell,
        escapeCsvCell(item.id),
        escapeCsvCell(item.title),
        escapeCsvCell(item.author),
        escapeCsvCell(item.price.toFixed(2), false),
        totalCell,
      ].join(','));
    }
  }

  return `${rows.join('\r\n')}\r\n`;
}

function sanitizePdfText(value: string): string {
  let ascii = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    ascii += code >= 0x20 && code <= 0x7e ? value[i] : '?';
  }
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxLength = PDF_MAX_LINE_LENGTH): string[] {
  if (text.length <= maxLength) return [text];
  const lines: string[] = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let breakAt = remaining.lastIndexOf(' ', maxLength);
    if (breakAt <= 0) {
      breakAt = maxLength;
    }
    lines.push(remaining.slice(0, breakAt).trimEnd());
    remaining = remaining.slice(breakAt).trimStart();
  }
  if (remaining.length > 0) {
    lines.push(remaining);
  }
  return lines;
}

export function formatOrderReceiptPdf(order: Order): Buffer {
  const MAX_HEADER_FIELD_LINES = 4;
  const clampWrapped = (text: string, maxLines = MAX_HEADER_FIELD_LINES): string[] => {
    const wrapped = wrapLine(text, PDF_MAX_LINE_LENGTH);
    if (wrapped.length <= maxLines) return wrapped;
    return [...wrapped.slice(0, maxLines - 1), `${wrapped[maxLines - 1].slice(0, PDF_MAX_LINE_LENGTH - 3)}...`];
  };

  const headerLines: Array<{ text: string; fontSize: number; gapAfter?: number }> = [
    { text: 'BuggyBooks Order Receipt', fontSize: 18, gapAfter: 10 },
    ...clampWrapped(`Order ID: ${order.id}`, 2).map((text) => ({ text, fontSize: 11 })),
    ...clampWrapped(`Date: ${order.date}`, 2).map((text) => ({ text, fontSize: 11 })),
    ...clampWrapped(`Customer: ${order.customerName}`, MAX_HEADER_FIELD_LINES).map((text, idx, arr) => ({
      text,
      fontSize: 11,
      ...(idx === arr.length - 1 ? { gapAfter: 8 } : {}),
    })),
    { text: 'Items:', fontSize: 13, gapAfter: 4 },
  ];

  const footerLines: Array<{ text: string; fontSize: number; gapAfter?: number }> = [
    { text: '----------------------------------------------------------------', fontSize: 10, gapAfter: 4 },
    { text: `Total: $${order.total.toFixed(2)}`, fontSize: 13 },
  ];

  const measureHeight = (entries: Array<{ fontSize: number; gapAfter?: number }>): number =>
    entries.reduce((sum, entry) => sum + (entry.fontSize >= 16 ? 24 : PDF_LINE_HEIGHT) + (entry.gapAfter ?? 0), 0);

  const availableItemHeight =
    PDF_START_Y - PDF_BOTTOM_MARGIN - measureHeight(headerLines) - measureHeight(footerLines);
  const maxItemsLines = Math.max(1, Math.floor(availableItemHeight / PDF_LINE_HEIGHT));
  const itemLines: string[] = [];

  if (order.items.length === 0) {
    itemLines.push('No items recorded.');
  } else {
    for (let idx = 0; idx < order.items.length; idx++) {
      const item = order.items[idx];
      const line = `${idx + 1}. ${item.title} by ${item.author} - $${item.price.toFixed(2)}`;
      itemLines.push(...wrapLine(line, PDF_MAX_LINE_LENGTH));
    }
  }

  const displayedItemLines =
    itemLines.length > maxItemsLines
      ? [...itemLines.slice(0, maxItemsLines - 1), `... (${itemLines.length - (maxItemsLines - 1)} more line(s) omitted; download CSV for full list)`]
      : itemLines;

  const rawLines: Array<{ text: string; fontSize: number; gapAfter?: number }> = [
    ...headerLines,
    ...displayedItemLines.map((text) => ({ text, fontSize: 10 })),
    ...footerLines,
  ];

  const streamCommands: string[] = [];
  let y = PDF_START_Y;
  for (const entry of rawLines) {
    if (y < PDF_BOTTOM_MARGIN) break;
    streamCommands.push('BT');
    streamCommands.push(`/F1 ${entry.fontSize} Tf`);
    streamCommands.push(`1 0 0 1 50 ${y} Tm`);
    streamCommands.push(`(${sanitizePdfText(entry.text)}) Tj`);
    streamCommands.push('ET');
    y -= entry.fontSize >= 16 ? 24 : PDF_LINE_HEIGHT;
    if (entry.gapAfter) {
      y -= entry.gapAfter;
    }
  }

  const streamBody = `${streamCommands.join('\n')}\n`;
  const streamLength = Buffer.byteLength(streamBody, 'latin1');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamBody}endstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  let pdf = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

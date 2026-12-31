import type { SheetTotals, WeighingSheet } from '../types';
import {
  calculateRowNetWeight,
  formatDisplayDate,
  formatWeightFixed,
  getTodayISO,
  hasAnyWeight,
  isRowEmpty,
} from './calculations';

export interface GeneratedSheetImage {
  blob: Blob;
  url: string;
  filename: string;
  file: File | null;
  width: number;
  height: number;
  rowCount: number;
  getDataUrl: () => Promise<string>;
}

export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android/i.test(ua) && (/;\s*wv\)/i.test(ua) || /Version\/\d+\.\d+/i.test(ua));
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

interface AndroidDownloadBridge {
  saveBase64Image?: (base64OrDataUrl: string, filename: string, mimeType?: string) => void | boolean;
  saveImage?: (base64OrDataUrl: string, filename: string) => void | boolean;
  downloadFile?: (base64OrDataUrl: string, filename: string, mimeType?: string) => void | boolean;
  downloadBase64File?: (base64OrDataUrl: string, filename: string, mimeType?: string) => void | boolean;
}

export function hasNativeAndroidBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    AndroidDownloader?: AndroidDownloadBridge;
    AndroidBridge?: AndroidDownloadBridge;
    Android?: AndroidDownloadBridge;
    ReactNativeWebView?: { postMessage?: (msg: string) => void };
  };
  return Boolean(
    w.AndroidDownloader?.saveBase64Image ||
      w.AndroidBridge?.saveBase64Image ||
      w.Android?.saveBase64Image ||
      w.Android?.saveImage ||
      w.Android?.downloadFile ||
      w.Android?.downloadBase64File ||
      w.ReactNativeWebView?.postMessage,
  );
}

/**
 * Hands a PNG data URL to an Android WebView JavascriptInterface if the APK provides one.
 * Returns true if the native bridge handled the save.
 */
export function trySaveViaNativeAndroidBridge(
  dataUrl: string,
  filename: string,
  mimeType = 'image/png',
): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    AndroidDownloader?: AndroidDownloadBridge;
    AndroidBridge?: AndroidDownloadBridge;
    Android?: AndroidDownloadBridge;
    ReactNativeWebView?: { postMessage?: (msg: string) => void };
  };
  const pureBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

  try {
    if (typeof w.AndroidDownloader?.saveBase64Image === 'function') {
      w.AndroidDownloader.saveBase64Image(pureBase64, filename, mimeType);
      return true;
    }
    if (typeof w.AndroidBridge?.saveBase64Image === 'function') {
      w.AndroidBridge.saveBase64Image(pureBase64, filename, mimeType);
      return true;
    }
    if (typeof w.Android?.saveBase64Image === 'function') {
      w.Android.saveBase64Image(pureBase64, filename, mimeType);
      return true;
    }
    if (typeof w.Android?.downloadBase64File === 'function') {
      w.Android.downloadBase64File(pureBase64, filename, mimeType);
      return true;
    }
    if (typeof w.Android?.downloadFile === 'function') {
      w.Android.downloadFile(dataUrl, filename, mimeType);
      return true;
    }
    if (typeof w.Android?.saveImage === 'function') {
      w.Android.saveImage(dataUrl, filename);
      return true;
    }
    if (typeof w.ReactNativeWebView?.postMessage === 'function') {
      w.ReactNativeWebView.postMessage(
        JSON.stringify({ type: 'DOWNLOAD_IMAGE', filename, mimeType, dataUrl, base64: pureBase64 }),
      );
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

interface ColumnDef {
  key: string;
  lines: string[];
  width: number;
  align: 'left' | 'center' | 'right';
  highlight?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'index', lines: ['#'], width: 48, align: 'center' },
  { key: 'cardNo', lines: ['කාඩ්', 'අංකය'], width: 90, align: 'center' },
  { key: 'name', lines: ['නම'], width: 310, align: 'left' },
  { key: 'bagCount', lines: ['ගෝනි'], width: 72, align: 'right' },
  { key: 'grossWeight', lines: ['මුළු', 'බර'], width: 90, align: 'right' },
  { key: 'bagWeight', lines: ['ගෝනි', 'බර'], width: 84, align: 'right' },
  { key: 'rejectedWeight', lines: ['ප්‍රමිතියෙන්', 'තොර'], width: 108, align: 'right' },
  { key: 'waterWeight', lines: ['වතුර'], width: 74, align: 'right' },
  { key: 'otherWeight', lines: ['වෙනත්'], width: 76, align: 'right' },
  { key: 'netWeight', lines: ['ශුද්ධ බර', '(kg)'], width: 112, align: 'right', highlight: true },
];

const SANS_FONT = '"Noto Sans Sinhala", "Plus Jakarta Sans", system-ui, sans-serif';
const MONO_FONT = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
const MAX_CANVAS_PIXELS = 12_000_000;

function waitForFontsBrief(timeoutMs = 1200): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = setTimeout(done, timeoutMs);
    document.fonts.ready.then(() => {
      clearTimeout(timer);
      done();
    }, () => {
      clearTimeout(timer);
      done();
    });
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      // Single long word: break by characters cleanly
      let chunk = '';
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width <= maxWidth) {
          chunk += ch;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 0 && ctx.measureText(last + '…').width > maxWidth) {
    last = last.slice(0, -1);
  }
  kept[maxLines - 1] = last ? `${last}…` : '…';
  return kept;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? text.slice(0, lo) + ellipsis : ellipsis;
}

function drawCellText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  align: 'left' | 'center' | 'right',
  padX = 8,
): void {
  if (!text) return;
  const safe = truncateText(ctx, text, Math.max(8, width - padX * 2));
  ctx.textBaseline = 'middle';
  if (align === 'left') {
    ctx.textAlign = 'left';
    ctx.fillText(safe, x + padX, y + height / 2);
  } else if (align === 'right') {
    ctx.textAlign = 'right';
    ctx.fillText(safe, x + width - padX, y + height / 2);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(safe, x + width / 2, y + height / 2);
  }
}

function formatImageHeading(sheet: WeighingSheet): string {
  const cleanRoute = sheet.route.replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanTitle = sheet.title.trim();

  // Ensure default Ahalakanda Gomila heading displays cleanly in the requested order
  if (
    cleanRoute === 'ඇහැලකන්ද ගොමිල' ||
    cleanRoute === 'ගොමිල ඇහැලකන්ද'
  ) {
    return 'ඇහැලකන්ද ගොමිල දළු කිරීම් ලේඛණය';
  }
  if (cleanRoute && cleanTitle) {
    return `${cleanRoute} ${cleanTitle}`;
  }
  return cleanTitle || 'ඇහැලකන්ද ගොමිල දළු කිරීම් ලේඛණය';
}

function buildAsciiFilename(dateStr: string): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getTodayISO();
  return `dalu-kirum-${safeDate}.png`;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
            return;
          }
          // Fallback: decode dataURL synchronously into a real Blob (never navigates)
          try {
            const dataUrl = canvas.toDataURL('image/png');
            const parts = dataUrl.split(',');
            const binary = atob(parts[1] || '');
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            resolve(new Blob([bytes], { type: 'image/png' }));
          } catch (err) {
            reject(err);
          }
        },
        'image/png',
        1.0,
      );
    } catch (err) {
      reject(err);
    }
  });
}

export function revokeSheetImageLater(url: string, delayMs = 60_000): void {
  if (!url) return;
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already-revoked object URLs
    }
  }, delayMs);
}

export async function generateSheetImage(
  sheet: WeighingSheet,
  totals: SheetTotals,
): Promise<GeneratedSheetImage> {
  await waitForFontsBrief(1200);

  const filledRows = sheet.rows.filter((r) => !isRowEmpty(r));
  const tableWidth = COLUMNS.reduce((sum, c) => sum + c.width, 0); // 1064
  const padX = 32;
  const padTop = 32;
  const padBottom = 32;
  const canvasWidth = tableWidth + padX * 2; // 1128

  const titleHeight = 42;
  const metaHeight = 46;
  const gapAfterMeta = 16;
  const headerHeight = 58;
  const baseRowHeight = 40;
  const lineExtraHeight = 18;
  const emptyHeight = 76;
  const footerHeight = 50;
  const signatureHeight = 76;

  // Measure wrapped text lines using an offscreen measurement context so NO name is cut off
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  mctx.font = `500 13.5px ${SANS_FONT}`;
  const nameColWidth = COLUMNS[2].width - 20;
  const rowLayouts = filledRows.map((row) => {
    const nameLines = wrapTextLines(mctx, row.name, nameColWidth, 3);
    const height = Math.max(baseRowHeight, 22 + nameLines.length * lineExtraHeight);
    return { row, nameLines, height };
  });

  const bodyHeight =
    rowLayouts.length > 0
      ? rowLayouts.reduce((sum, item) => sum + item.height, 0)
      : emptyHeight;

  const notesText = sheet.notes.trim();
  mctx.font = `500 12.5px ${SANS_FONT}`;
  const noteLines = notesText ? wrapTextLines(mctx, `සටහන්: ${notesText}`, tableWidth, 3) : [];
  const notesHeight = noteLines.length > 0 ? 16 + noteLines.length * 19 : 0;

  const canvasHeight =
    padTop +
    titleHeight +
    10 +
    metaHeight +
    gapAfterMeta +
    headerHeight +
    bodyHeight +
    footerHeight +
    notesHeight +
    signatureHeight +
    padBottom;

  // Pick highest crisp scale that safely fits within Android Chrome canvas memory limits
  let scale = 2;
  if (canvasWidth * canvasHeight * 4 > MAX_CANVAS_PIXELS) {
    scale = canvasWidth * canvasHeight * 2.25 <= MAX_CANVAS_PIXELS ? 1.5 : 1;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasWidth * scale);
  canvas.height = Math.round(canvasHeight * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  // Full crisp white background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle top brand accent bar
  ctx.fillStyle = '#1E5631';
  ctx.fillRect(0, 0, canvasWidth, 6);

  const displayDate = formatDisplayDate(sheet.date || getTodayISO());
  const fullTitle = formatImageHeading(sheet);

  let curY = padTop;
  ctx.fillStyle = '#143B21';
  ctx.font = `700 25px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    truncateText(ctx, fullTitle, tableWidth),
    canvasWidth / 2,
    curY + titleHeight / 2,
  );
  curY += titleHeight + 10;

  // Metadata strip with prominent date
  ctx.fillStyle = '#F2F7F4';
  ctx.fillRect(padX, curY, tableWidth, metaHeight);
  ctx.strokeStyle = '#CFE0D4';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX + 0.5, curY + 0.5, tableWidth - 1, metaHeight - 1);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#143B21';
  ctx.font = `600 14.5px ${SANS_FONT}`;
  const dateLabel = 'දිනය: ';
  ctx.fillText(dateLabel, padX + 16, curY + metaHeight / 2);
  const dateLabelW = ctx.measureText(dateLabel).width;
  ctx.font = `700 16px ${MONO_FONT}`;
  ctx.fillText(displayDate, padX + 16 + dateLabelW, curY + metaHeight / 2);

  const rightParts: string[] = [];
  if (sheet.collectorName.trim()) {
    rightParts.push(`රැස්කරන්නා: ${sheet.collectorName.trim()}`);
  }
  if (sheet.vehicleNo.trim()) {
    rightParts.push(`වාහන අංකය: ${sheet.vehicleNo.trim()}`);
  }
  rightParts.push(`සටහන්: ${totals.filledCount}`);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#37423A';
  ctx.font = `500 13.5px ${SANS_FONT}`;
  ctx.fillText(
    truncateText(ctx, rightParts.join('   ·   '), tableWidth - 240),
    padX + tableWidth - 16,
    curY + metaHeight / 2,
  );

  curY += metaHeight + gapAfterMeta;

  // Table header
  const tableStartY = curY;
  let colX = padX;
  for (const col of COLUMNS) {
    ctx.fillStyle = col.highlight ? '#DDEAE0' : '#EEF2EE';
    ctx.fillRect(colX, curY, col.width, headerHeight);

    ctx.fillStyle = col.highlight ? '#143B21' : '#1D2820';
    ctx.font = `${col.highlight ? 700 : 600} 13px ${SANS_FONT}`;
    ctx.textAlign = col.align === 'left' ? 'left' : 'center';
    ctx.textBaseline = 'middle';

    const textX = col.align === 'left' ? colX + 10 : colX + col.width / 2;
    if (col.lines.length === 1) {
      ctx.fillText(col.lines[0], textX, curY + headerHeight / 2);
    } else {
      ctx.fillText(col.lines[0], textX, curY + headerHeight / 2 - 9.5);
      ctx.fillText(col.lines[1], textX, curY + headerHeight / 2 + 10.5);
    }

    ctx.strokeStyle = '#9BA89D';
    ctx.lineWidth = 1;
    ctx.strokeRect(colX + 0.5, curY + 0.5, col.width - 1, headerHeight - 1);
    colX += col.width;
  }
  curY += headerHeight;

  // Table body (all filled rows, zero truncation)
  if (rowLayouts.length === 0) {
    ctx.fillStyle = '#FAFBFA';
    ctx.fillRect(padX, curY, tableWidth, emptyHeight);
    ctx.strokeStyle = '#CFD6CE';
    ctx.strokeRect(padX + 0.5, curY + 0.5, tableWidth - 1, emptyHeight - 1);
    ctx.fillStyle = '#647067';
    ctx.font = `500 14px ${SANS_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('තවම සටහන් කිසිවක් ඇතුළත් කර නැත', canvasWidth / 2, curY + emptyHeight / 2);
    curY += emptyHeight;
  } else {
    rowLayouts.forEach(({ row, nameLines, height }, idx) => {
      const showNet = hasAnyWeight(row);
      const netVal = showNet ? calculateRowNetWeight(row) : 0;
      const isNegative = showNet && netVal < 0;
      const zebraBg = idx % 2 === 1 ? '#F9FBF9' : '#FFFFFF';

      const values: Record<string, string> = {
        index: String(idx + 1),
        cardNo: row.cardNo,
        bagCount: row.bagCount,
        grossWeight: row.grossWeight,
        bagWeight: row.bagWeight,
        rejectedWeight: row.rejectedWeight,
        waterWeight: row.waterWeight,
        otherWeight: row.otherWeight,
        netWeight: showNet ? formatWeightFixed(netVal) : '',
      };

      colX = padX;
      for (const col of COLUMNS) {
        if (col.highlight) {
          ctx.fillStyle = isNegative ? '#FDF7E8' : '#F2F7F4';
        } else {
          ctx.fillStyle = zebraBg;
        }
        ctx.fillRect(colX, curY, col.width, height);

        if (col.key === 'name') {
          ctx.fillStyle = '#17201A';
          ctx.font = `500 13.5px ${SANS_FONT}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const blockH = nameLines.length * lineExtraHeight;
          const startY = curY + (height - blockH) / 2 + lineExtraHeight / 2;
          nameLines.forEach((line, lIdx) => {
            ctx.fillText(line, colX + 10, startY + lIdx * lineExtraHeight);
          });
        } else {
          if (col.key === 'netWeight') {
            ctx.fillStyle = isNegative ? '#8A5200' : '#143B21';
            ctx.font = `700 14px ${MONO_FONT}`;
          } else if (col.key === 'index') {
            ctx.fillStyle = '#647067';
            ctx.font = `500 12.5px ${MONO_FONT}`;
          } else if (col.key === 'cardNo') {
            ctx.fillStyle = '#143B21';
            ctx.font = `600 13.5px ${MONO_FONT}`;
          } else if (col.key === 'grossWeight') {
            ctx.fillStyle = '#17201A';
            ctx.font = `600 13.5px ${MONO_FONT}`;
          } else {
            ctx.fillStyle = '#37423A';
            ctx.font = `500 13.5px ${MONO_FONT}`;
          }
          drawCellText(ctx, values[col.key] ?? '', colX, curY, col.width, height, col.align, 8);
        }

        ctx.strokeStyle = '#CFD6CE';
        ctx.lineWidth = 1;
        ctx.strokeRect(colX + 0.5, curY + 0.5, col.width - 1, height - 1);
        colX += col.width;
      }
      curY += height;
    });
  }

  // Totals footer row
  const mergedLabelWidth = COLUMNS[0].width + COLUMNS[1].width + COLUMNS[2].width;
  ctx.fillStyle = '#EBF0EC';
  ctx.fillRect(padX, curY, mergedLabelWidth, footerHeight);
  ctx.strokeStyle = '#9BA89D';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX + 0.5, curY + 0.5, mergedLabelWidth - 1, footerHeight - 1);

  ctx.fillStyle = '#143B21';
  ctx.font = `700 13.5px ${SANS_FONT}`;
  drawCellText(
    ctx,
    `මුළු එකතුව (සටහන් ${totals.filledCount})`,
    padX,
    curY,
    mergedLabelWidth,
    footerHeight,
    'right',
    12,
  );

  const totalValues: Record<string, string> = {
    bagCount: totals.bagCount > 0 ? formatWeightFixed(totals.bagCount) : '0',
    grossWeight: totals.grossWeight > 0 ? formatWeightFixed(totals.grossWeight) : '0',
    bagWeight: totals.bagWeight > 0 ? formatWeightFixed(totals.bagWeight) : '0',
    rejectedWeight: totals.rejectedWeight > 0 ? formatWeightFixed(totals.rejectedWeight) : '0',
    waterWeight: totals.waterWeight > 0 ? formatWeightFixed(totals.waterWeight) : '0',
    otherWeight: totals.otherWeight > 0 ? formatWeightFixed(totals.otherWeight) : '0',
    netWeight: formatWeightFixed(totals.netWeight),
  };

  colX = padX + mergedLabelWidth;
  for (let i = 3; i < COLUMNS.length; i++) {
    const col = COLUMNS[i];
    ctx.fillStyle = col.highlight ? '#DCE8DF' : '#EBF0EC';
    ctx.fillRect(colX, curY, col.width, footerHeight);

    ctx.fillStyle =
      col.highlight && totals.netWeight < 0 ? '#8A5200' : '#143B21';
    ctx.font = `700 ${col.highlight ? 15.5 : 13.5}px ${MONO_FONT}`;
    drawCellText(
      ctx,
      totalValues[col.key] ?? '',
      colX,
      curY,
      col.width,
      footerHeight,
      'right',
      8,
    );

    ctx.strokeStyle = '#9BA89D';
    ctx.lineWidth = 1;
    ctx.strokeRect(colX + 0.5, curY + 0.5, col.width - 1, footerHeight - 1);
    colX += col.width;
  }

  // Emphasized outer border and top divider on totals row
  ctx.strokeStyle = '#6C7D70';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, curY);
  ctx.lineTo(padX + tableWidth, curY);
  ctx.stroke();

  ctx.strokeRect(
    padX + 0.5,
    tableStartY + 0.5,
    tableWidth - 1,
    headerHeight + bodyHeight + footerHeight - 1,
  );

  curY += footerHeight;

  // Optional notes wrapped cleanly
  if (noteLines.length > 0) {
    ctx.fillStyle = '#37423A';
    ctx.font = `500 12.5px ${SANS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, padX, curY + 12 + idx * 19);
    });
    curY += notesHeight;
  }

  // Signature lines footer
  const sigY = curY + 48;
  ctx.strokeStyle = '#525E55';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 24, sigY);
  ctx.lineTo(padX + 244, sigY);
  ctx.moveTo(padX + tableWidth - 244, sigY);
  ctx.lineTo(padX + tableWidth - 24, sigY);
  ctx.stroke();

  ctx.fillStyle = '#37423A';
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('රැස්කරන්නාගේ අත්සන', padX + 134, sigY + 7);
  ctx.fillText('පරීක්ෂා කළ අයගේ අත්සන', padX + tableWidth - 134, sigY + 7);

  const blob = await canvasToPngBlob(canvas);
  const url = URL.createObjectURL(blob);
  const filename = buildAsciiFilename(sheet.date || getTodayISO());
  let file: File | null = null;
  try {
    file = new File([blob], filename, { type: 'image/png' });
  } catch {
    file = null;
  }

  let cachedDataUrl: string | null = null;
  const getDataUrl = async (): Promise<string> => {
    if (cachedDataUrl) return cachedDataUrl;
    cachedDataUrl = await blobToDataUrl(blob);
    return cachedDataUrl;
  };

  return {
    blob,
    url,
    filename,
    file,
    width: canvas.width,
    height: canvas.height,
    rowCount: filledRows.length,
    getDataUrl,
  };
}

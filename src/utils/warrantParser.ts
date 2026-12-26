import type { ParsedWarrantData } from '../types';
import { pad2 } from './remitanCalc';

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    pdfjsLib?: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Tesseract?: any;
  }
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mac: 3,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  julai: 7,
  july: 7,
  ogo: 8,
  ogos: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dis: 12,
  disember: 12,
  dec: 12,
  december: 12,
};

function parseMalayDateToISO(input: string): string | undefined {
  if (!input) return undefined;
  const s = input.replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim();

  // Pattern 1: DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY (including single-digit day/month like 04.8.2026)
  let m = s.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  // Pattern 2: DD Month YYYY or DD-Month-YYYY (e.g. 8 Disember 2026, 8 hari bulan Disember 2026, 23-Jun-2026)
  m = s.match(
    /\b(\d{1,2})[-\s]+(?:hari\s+bulan\s+)?([A-Za-z]+)[-\s]+(\d{4})\b/i
  );
  if (m) {
    const d = Number(m[1]);
    const moKey = m[2].toLowerCase();
    const mo = MONTH_MAP[moKey] || MONTH_MAP[moKey.slice(0, 3)];
    const y = Number(m[3]);
    if (mo && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  return undefined;
}

function isoToDotDate(iso: string | undefined, fallbackRaw: string): string {
  if (!iso) return fallbackRaw.trim();
  const parts = iso.split('-');
  if (parts.length !== 3) return fallbackRaw.trim();
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function pickFirstParsedDate(
  patterns: Array<[RegExp, number]>,
  source: string
): string | undefined {
  for (const [rx, grp] of patterns) {
    const m = source.match(rx);
    if (m && m[grp]) {
      const iso = parseMalayDateToISO(m[grp]);
      if (iso) return iso;
    }
  }
  return undefined;
}

/**
 * Regex pintar bagi format Waran Mempenjarakan Mahkamah 131 (Pin. 2/87)
 */
export function parseWarrantText(rawText: string): ParsedWarrantData {
  const text = rawText
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();

  const result: ParsedWarrantData = { rawText: text };

  // 0. No. Waran (ePD...) tidak dimasukkan ke medan NOMBOR/SMPP — biarkan NOMBOR kosong
  // (No. Kes seperti PD-83D-1573-08/2026 diekstrak ke medan noKes)

  // 1. Nama Banduan & Nama Bapa
  const namaMatch =
    text.match(
      /Banduan\s+([A-Z][A-Z\s'@/.-]{2,65}?)(?=\s*(?:\(?\s*No\.?\s*(?:Kad|KP|K\/P)|Kes\s*No|dalam\s+Kes|\n|$))/i
    ) ||
    text.match(
      /bernama\s+([A-Z][A-Z\s'@/.-]{2,65}?)(?=\s*(?:\(?\s*No\.?\s*(?:Kad|KP|K\/P)|Kes\s*No|dalam\s+Kes|\n|$))/i
    ) ||
    text.match(
      /banduan\s+([A-Z][A-Z\s'@/.-]{2,65}?)\s*(?:\(?\s*No\.?\s*(?:Kad|KP)|dalam\s+Kes)/i
    );
  if (namaMatch) {
    const clean = namaMatch[1]
      .replace(/\s+/g, ' ')
      .replace(/[.,;:\-]+$/, '')
      .trim();
    result.nama = clean.toUpperCase();
    const binMatch = clean.match(
      /\b(?:BIN|BINTI|BT|BTE|A\/L|A\/P|S\/O|D\/O)\s+([A-Z][A-Z\s'.-]+)$/i
    );
    if (binMatch) {
      result.namaBapa = binMatch[1].trim().toUpperCase();
    }
  }

  // 2. No. Kad Pengenalan
  const icMatch =
    text.match(
      /(?:No\.?\s*Kad\s*Pengenalan|Kad\s*Pengenalan|No\.?\s*KP|NRIC)[:.\s-]*([0-9]{6}[-\s]?[0-9]{2}[-\s]?[0-9]{4})/i
    ) || text.match(/\b(\d{12})\b/);
  if (icMatch) {
    result.noKp = icMatch[1].replace(/[-\s]/g, '');
  }

  // 3. No. Kes (cth: PD-83D-1573-08/2026, PE-83D-878-06/2026, PA-83RS-275-11/2026)
  const kesMatch =
    text.match(
      /(?:Kes\s*No\.?|No\.?\s*Kes)[:.\s]*([A-Z]{1,4}\s*[-/]\s*[0-9A-Z]{2,8}\s*[-/]\s*[0-9]{1,6}\s*[-/]\s*[0-9]{1,2}\s*\/\s*[0-9]{4})/i
    ) ||
    text.match(
      /\b([A-Z]{2,4}\s*-\s*[0-9A-Z]{2,6}\s*-\s*\d{1,6}\s*-\s*\d{1,2}\s*\/\s*\d{4})/i
    );
  if (kesMatch) {
    result.noKes = kesMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 4. Jenis & Lokasi Mahkamah (utamakan "DALAM MAHKAMAH ..." penuh ikut atas waran, elak terpotong pada cop meterai)
  const courtMatch =
    text.match(
      /DALAM[ \t]+(MAHKAMAH[ \t]+(?:MAJISTRET|SESYEN|TINGGI|RAYUAN|PERSEKUTUAN|SYARIAH|TENTERA)(?:[ \t]+(?:MALAYA[ \t]+)?(?:DI[ \t]+)?[A-Za-z][A-Za-z \t]{1,45})?)/i
    ) ||
    text.match(
      /(?:Majistret|Hakim)[ \t]*\n[ \t]*(Mahkamah[ \t]+(?:Majistret|Sesyen|Tinggi)[ \t]*(?:\n[ \t]*|[ \t]+)(?:Di[ \t]+)?[A-Za-z][A-Za-z \t]{2,35})/i
    ) ||
    text.match(
      /(?<!METERAI\s)(MAHKAMAH[ \t]+(?:MAJISTRET|SESYEN|TINGGI|RAYUAN|PERSEKUTUAN|SYARIAH|TENTERA)[ \t]+(?:DI[ \t]+)?[A-Za-z][A-Za-z \t]{2,45})/i
    ) ||
    text.match(
      /(?<!METERAI\s)(MAHKAMAH[ \t]+(?:MAJISTRET|SESYEN|TINGGI|RAYUAN|PERSEKUTUAN|SYARIAH|TENTERA))/i
    );
  if (courtMatch) {
    let court = courtMatch[1]
      .replace(/\s+(?:WARAN|KEPADA|DI\s+ATAS|BAHAWASANYA|INI|PULAU PINANG\s+WARAN).*$/i, '')
      .replace(/\b(Majistret|Sesyen|Tinggi|Rayuan|Persekutuan|Syariah|Tentera|Malaya)\s+Di\s+/gi, '$1 ')
      .replace(/\s+/g, ' ')
      .trim();
    court = court
      .toLowerCase()
      .replace(/\b([a-z])/g, (c) => c.toUpperCase());
    result.mahkamah = court;
  }

  // 5. Seksyen Kesalahan
  const secMatch =
    text.match(
      /((?:Seksyen|Sek\.?)\s+[0-9]+[A-Za-z0-9()/\s.-]{0,25}?(?:Kanun\s+Keseksaan|Akta\s+Dadah\s+Berbahaya\s+1952|ADB\s*1952|Akta\s+[A-Za-z\s]{3,45}?\d{4}))/i
    ) || text.match(/Kesalahan\s*(?::|\n+)\s*([^\n]{5,120})/i);
  if (secMatch) {
    result.kesalahan = secMatch[1].replace(/\s+/g, ' ').trim();
  }

  // 6. Tarikh Waran Dikeluarkan -> Tarikh Masuk
  result.tarikhMasuk = pickFirstParsedDate(
    [
      [/Tarikh\s+(?:Waran\s+)?Dikeluarkan[ \t:.-]*(?:\n[ \t]*)?([^\n]{5,45})/i, 1],
      [/Meterai\s+Mahkamah\s+pada\s+([^\n.]{5,45})/i, 1],
      [/Bertarikh\s+pada\s+([^\n.]{5,45})/i, 1],
      [/\b(\d{1,2}[./-]\d{1,2}[./-]\d{4})\s+\d{1,2}:\d{2}:\d{2}\b/, 1],
    ],
    text
  );

  // 7. Tarikh Mula & Tarikh Hukum (ikut dari dalam hukuman waran seperti Dari Tarikh Tangkap/Dituduh)
  const tangkapMatch = text.match(
    /((?:DARI|MULAI)\s+TARIKH\s+(?:TANGKAP|DITUDUH|HUKUM|SABITAN)(?:\s+PADA)?\s*[\(:\s]*([0-9]{1,2}[./-][0-9]{1,2}[./-][0-9]{4}|[0-9]{1,2}[-\s]+[A-Za-z]+[-\s]+[0-9]{4})\)?)/i
  );
  const mempenjarakanDate = pickFirstParsedDate(
    [[/Tarikh\s+Mempenjarakan[ \t:.-]*(?:\n[ \t]*)?([^\n]{5,35})/i, 1]],
    text
  );
  if (tangkapMatch) {
    const rawClause = tangkapMatch[1];
    const kind = /DITUDUH/i.test(rawClause)
      ? 'Dituduh'
      : /SABITAN/i.test(rawClause)
        ? 'Sabitan'
        : /HUKUM/i.test(rawClause)
          ? 'Hukum'
          : 'Tangkap';
    const parsedMula = parseMalayDateToISO(tangkapMatch[2]);
    result.tarikhMula = parsedMula;
    result.asasMulaHukuman = `Dari Tarikh ${kind} ${isoToDotDate(parsedMula, tangkapMatch[2])}`;
  } else if (mempenjarakanDate) {
    result.tarikhMula = mempenjarakanDate;
  }

  const sabitanDate = pickFirstParsedDate(
    [
      [/Tarikh\s+Sabitan[ \t:.-]*(?:\n[ \t]*)?([^\n]{5,40})/i, 1],
      [/Bahawasanya\s+pada\s+([^\n]{5,35}?)\s+banduan/i, 1],
    ],
    text
  );

  // Tarikh Hukum ikut tarikh dalam hukuman waran jika ada, jika tiada guna Tarikh Sabitan / Tarikh Masuk
  result.tarikhHukum = result.tarikhMula || sabitanDate || result.tarikhMasuk;
  if (!result.tarikhMula && result.tarikhHukum) {
    result.tarikhMula = result.tarikhHukum;
  }
  if (!result.tarikhMasuk) {
    result.tarikhMasuk = sabitanDate || result.tarikhHukum;
  }

  // 8. Denda & Gagal Bayar (guna horizontal whitespace supaya tidak melompat baris jika kosong)
  const dendaAmountMatch = text.match(
    /(?:DENDA\s*RM|Banyaknya\s+Denda)[ \t:.-]*(?:RM[ \t]*)?([0-9][0-9,]*\.?[0-9]{0,2})/i
  );
  if (dendaAmountMatch) {
    const val = dendaAmountMatch[1].trim();
    if (val && val !== '0') result.dendaRM = val;
  }

  const dendaDefaultMatch = text.match(
    /GAGAL\s+BAYAR\s+(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?TAHUN)?[,\s]*(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?BULAN)?[,\s]*(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?HARI)?/i
  );
  if (
    dendaDefaultMatch &&
    (dendaDefaultMatch[1] || dendaDefaultMatch[2] || dendaDefaultMatch[3])
  ) {
    result.dendaY = Number(dendaDefaultMatch[1] || 0);
    result.dendaM = Number(dendaDefaultMatch[2] || 0);
    result.dendaD = Number(dendaDefaultMatch[3] || 0);
  }

  // 9. Tempoh Hukuman Penjara (skip "Tempoh Penjara" label & exclude "GAGAL BAYAR ...")
  const textWithoutFine = text.replace(
    /DENDA\s+RM[\s\S]{0,60}?GAGAL\s+BAYAR[\s\S]{0,60}?PENJARA/gi,
    ' '
  );
  const prisonMatches = textWithoutFine.matchAll(
    /(?:PENJARA|HUKUM(?:AN)?(?:\s+PENJARA)?)\s+(?=\d)(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?TAHUN)?[,\s]*(?:dan\s+)?(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?BULAN)?[,\s]*(?:dan\s+)?(?:(\d+)\s*(?:\([A-Z\s]+\)\s*)?HARI)?/gi
  );
  for (const pm of prisonMatches) {
    if (pm[1] || pm[2] || pm[3]) {
      result.hukumanY = Number(pm[1] || 0);
      result.hukumanM = Number(pm[2] || 0);
      result.hukumanD = Number(pm[3] || 0);
      break;
    }
  }

  // 10. Pengawasan AADK
  const pengawasanMatch = text.match(
    /(\d+\s+(?:\([A-Z\s]+\)\s*)?TAHUN\s+PENGAWASAN(?:\s+AADK)?)/i
  );
  if (pengawasanMatch) {
    result.catatanPengawasan = pengawasanMatch[1]
      .replace(/\s*\([A-Z\s]+\)\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
      .replace(/\b([a-z])/g, (c) => c.toUpperCase())
      .replace(/Aadk/g, 'AADK');
  }

  return result;
}

/** Rotate a canvas by degrees (0, 90, 180, 270) */
function rotateCanvas(src: HTMLCanvasElement, angle: number): HTMLCanvasElement {
  const norm = ((angle % 360) + 360) % 360;
  if (norm === 0) return src;
  const out = document.createElement('canvas');
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  if (norm === 90 || norm === 270) {
    out.width = src.height;
    out.height = src.width;
  } else {
    out.width = src.width;
    out.height = src.height;
  }
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((norm * Math.PI) / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

/** Crop a vertical strip (xStartRatio..xEndRatio) and upscale slightly for crisp column OCR */
function cropHorizontalColumn(
  src: HTMLCanvasElement,
  xStartRatio: number,
  xEndRatio: number
): HTMLCanvasElement {
  const sx = Math.max(0, Math.floor(src.width * xStartRatio));
  const sw = Math.max(1, Math.min(src.width - sx, Math.ceil(src.width * (xEndRatio - xStartRatio))));
  const scale = sw < 1000 ? Math.min(2.2, 1100 / sw) : 1;
  const out = document.createElement('canvas');
  out.width = Math.round(sw * scale);
  out.height = Math.round(src.height * scale);
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(src, sx, 0, sw, src.height, 0, 0, out.width, out.height);
  }
  return out;
}

/** Simple keyword score to pick best OCR orientation for sideways court scans */
function scoreWarrantText(text: string): number {
  const keywords = [
    'MAHKAMAH',
    'BANDUAN',
    'WARAN',
    'PENGENALAN',
    'PENJARA',
    'SEKSYEN',
    'KES',
    'DENDA',
    'BULAN',
    'TAHUN',
    'SABITAN',
    'PULAU PINANG',
  ];
  const upper = text.toUpperCase();
  return keywords.reduce((sum, kw) => sum + (upper.includes(kw) ? 1 : 0), 0);
}

/** Sort PDF.js text items column-by-column when page is landscape 3-column Mahkamah 131 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractPdfPageTextColumnAware(items: any[], pageWidth: number, pageHeight: number): string {
  const isLandscape = pageWidth > pageHeight * 1.15;
  if (!isLandscape) {
    return items.map((it) => it.str || '').join(' ');
  }

  const buckets: [typeof items, typeof items, typeof items] = [[], [], []];
  for (const it of items) {
    const str = (it.str || '').trim();
    if (!str) continue;
    const x = Array.isArray(it.transform) ? Number(it.transform[4] || 0) : 0;
    if (x < pageWidth * 0.34) buckets[0].push(it);
    else if (x < pageWidth * 0.67) buckets[1].push(it);
    else buckets[2].push(it);
  }

  return buckets
    .map((col) => {
      const sorted = [...col].sort((a, b) => {
        const yA = Array.isArray(a.transform) ? Number(a.transform[5] || 0) : 0;
        const yB = Array.isArray(b.transform) ? Number(b.transform[5] || 0) : 0;
        if (Math.abs(yA - yB) > 6) return yB - yA;
        const xA = Array.isArray(a.transform) ? Number(a.transform[4] || 0) : 0;
        const xB = Array.isArray(b.transform) ? Number(b.transform[4] || 0) : 0;
        return xA - xB;
      });
      let lastY: number | null = null;
      const lines: string[] = [];
      let current = '';
      for (const it of sorted) {
        const y = Array.isArray(it.transform) ? Number(it.transform[5] || 0) : 0;
        if (lastY !== null && Math.abs(lastY - y) > 6) {
          if (current.trim()) lines.push(current.trim());
          current = '';
        }
        current += (current ? ' ' : '') + (it.str || '');
        lastY = y;
      }
      if (current.trim()) lines.push(current.trim());
      return lines.join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

export async function extractTextFromFile(
  file: File,
  rotationOption: 'auto' | 0 | 90 | 270,
  onProgress: (msg: string, pct: number) => void
): Promise<string> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    if (!window.pdfjsLib) {
      throw new Error('Pustaka PDF.js belum dimuatkan. Sila pastikan sambungan internet aktif.');
    }
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    onProgress('Membaca dokumen PDF...', 15);
    const buffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;

    let digitalText = '';
    for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      digitalText += extractPdfPageTextColumnAware(tc.items, vp.width, vp.height) + '\n';
    }

    if (digitalText.replace(/\s+/g, '').length > 60 && scoreWarrantText(digitalText) >= 2) {
      onProgress('Teks digital PDF berjaya diekstrak.', 100);
      return digitalText;
    }

    // Fallback to OCR for scanned PDFs (like denda.pdf, jawi.pdf, sesyen.pdf)
    if (!window.Tesseract) {
      throw new Error('PDF ini berbentuk imbasan tetapi Tesseract.js tidak tersedia.');
    }

    onProgress('PDF imbasan dikesan. Menyediakan imej untuk OCR...', 28);
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Gagal mencipta kanvas OCR.');
    await page.render({ canvasContext: ctx, viewport }).promise;

    return runOcrWithOrientation(canvas, rotationOption, onProgress);
  }

  // Image file OCR
  if (!window.Tesseract) {
    throw new Error('Pustaka Tesseract.js belum dimuatkan. Sila pastikan sambungan internet aktif.');
  }

  onProgress('Memuatkan imej waran...', 15);
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membuka fail imej.'));
      el.src = imgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Gagal mencipta kanvas imej.');
    ctx.drawImage(img, 0, 0);

    return await runOcrWithOrientation(canvas, rotationOption, onProgress);
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

async function runOcrWithOrientation(
  baseCanvas: HTMLCanvasElement,
  rotationOption: 'auto' | 0 | 90 | 270,
  onProgress: (msg: string, pct: number) => void
): Promise<string> {
  const angles = rotationOption === 'auto' ? [0, 90, 270] : [rotationOption];
  let bestText = '';
  let bestScore = -1;
  let bestCanvas = baseCanvas;

  for (let i = 0; i < angles.length; i++) {
    const angle = angles[i];
    const targetCanvas = rotateCanvas(baseCanvas, angle);
    onProgress(
      angles.length > 1
        ? `Mengesan orientasi waran (${angle}°)...`
        : `Menjalankan OCR (eng+msa) pada putaran ${angle}°...`,
      25 + Math.round((i / angles.length) * 35)
    );

    const res = await window.Tesseract.recognize(targetCanvas, 'eng+msa', {
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          const base = 25 + (i / angles.length) * 35;
          const span = 35 / angles.length;
          onProgress(
            `Mengimbas teks waran (${angle}°)...`,
            Math.min(60, Math.round(base + m.progress * span))
          );
        }
      },
    });

    const txt: string = res?.data?.text || '';
    const sc = scoreWarrantText(txt);
    if (sc > bestScore) {
      bestScore = sc;
      bestText = txt;
      bestCanvas = targetCanvas;
    }
    if (sc >= 4) break;
  }

  // For landscape 3-column Mahkamah 131 warrants, OCR each column separately so columns never mix horizontally
  if (bestCanvas.width > bestCanvas.height * 1.15) {
    const slices: Array<{ label: string; start: number; end: number }> = [
      { label: 'LAJUR KIRI', start: 0, end: 0.36 },
      { label: 'LAJUR TENGAH', start: 0.32, end: 0.68 },
      { label: 'LAJUR KANAN', start: 0.64, end: 1.0 },
    ];
    const colTexts: string[] = [];
    for (let i = 0; i < slices.length; i++) {
      const s = slices[i];
      onProgress(
        `Mengimbas ${s.label.toLowerCase()} waran 3-lajur (${i + 1}/3)...`,
        62 + Math.round((i / slices.length) * 35)
      );
      const colCanvas = cropHorizontalColumn(bestCanvas, s.start, s.end);
      const r = await window.Tesseract.recognize(colCanvas, 'eng+msa');
      const ct = (r?.data?.text || '').trim();
      if (ct) colTexts.push(`[${s.label}]\n${ct}`);
    }
    const mergedCols = colTexts.join('\n\n');
    if (scoreWarrantText(mergedCols) >= bestScore) {
      onProgress('Imbasan selesai.', 100);
      return mergedCols;
    }
  }

  onProgress('Imbasan selesai.', 100);
  return bestText;
}

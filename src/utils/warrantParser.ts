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

  // Pattern 1: DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY
  let m = s.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  // Pattern 2: DD Month YYYY or DD-Month-YYYY (e.g. 20 November 2026, 23-Jun-2026)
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

  // 1. Nama Banduan
  const namaMatch =
    text.match(/Banduan\s+([A-Z][A-Z\s'@/.-]{3,60}?)(?=\s+(?:No\.?\s*Kad|No\.?\s*KP|Kes\s*No|\(No\.))/i) ||
    text.match(/bernama\s+([A-Z][A-Z\s'@/.-]{3,60}?)\s*\(\s*No\.?\s*Kad/i) ||
    text.match(/Banduan\s+([A-Z][A-Z\s'@/.-]{3,60})/i);
  if (namaMatch) {
    const clean = namaMatch[1].replace(/\s+/g, ' ').replace(/[.,;:\-]+$/, '').trim();
    result.nama = clean.toUpperCase();
    const binMatch = clean.match(/\b(?:BIN|BINTI|BT|A\/L|A\/P|S\/O|D\/O)\s+([A-Z][A-Z\s'.-]+)$/i);
    if (binMatch) {
      result.namaBapa = binMatch[1].trim().toUpperCase();
    }
  }

  // 2. No. Kad Pengenalan
  const icMatch =
    text.match(/(?:No\.?\s*Kad\s*Pengenalan|Kad\s*Pengenalan|No\.?\s*KP|NRIC)[:.\s-]*([0-9]{6}[-\s]?[0-9]{2}[-\s]?[0-9]{4})/i) ||
    text.match(/\b(\d{12})\b/);
  if (icMatch) {
    result.noKp = icMatch[1].replace(/[-\s]/g, '');
  }

  // 3. No. Kes
  const kesMatch =
    text.match(/(?:Kes\s*No\.?|No\.?\s*Kes)[:.\s]*([A-Z0-9]{1,5}[-/][A-Z0-9]{2,8}[-/][0-9]{1,6}[-/][0-9]{1,2}[-/][0-9]{4})/i) ||
    text.match(/\b([A-Z]{2,3}-[0-9A-Z]{2,6}-\d{1,5}-\d{1,2}\/\d{4})\b/i);
  if (kesMatch) {
    result.noKes = kesMatch[1].trim().toUpperCase();
  }

  // 4. Jenis & Lokasi Mahkamah
  const courtMatch = text.match(
    /(?:DALAM\s+)?(MAHKAMAH\s+(?:MAJISTRET|SESYEN|TINGGI|RAYUAN|PERSEKUTUAN|SYARIAH|TENTERA)(?:\s+[A-Z][A-Za-z\s]{1,35})?)/i
  );
  if (courtMatch) {
    let court = courtMatch[1]
      .replace(/\s+(?:WARAN|KEPADA|DI\s+ATAS|BAHAWASANYA|INI).*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    // Title-case nicely
    court = court
      .toLowerCase()
      .replace(/\b([a-z])/g, (c) => c.toUpperCase());
    result.mahkamah = court;
  }

  // 5. Seksyen Kesalahan
  const secMatch =
    text.match(
      /(Seksyen\s+[0-9]+[A-Za-z0-9()/\s.-]{0,20}?(?:Kanun\s+Keseksaan|Akta\s+Dadah\s+Berbahaya\s+1952|Akta\s+[A-Za-z\s]{3,40}?\d{4}))/i
    ) ||
    text.match(/Kesalahan\s*[:\n]\s*([^\n]{5,120})/i);
  if (secMatch) {
    result.kesalahan = secMatch[1].replace(/\s+/g, ' ').trim();
  }

  // 6. Tarikh Waran Dikeluarkan -> Tarikh Masuk
  const dikeluarkanMatch =
    text.match(/Tarikh\s+(?:Waran\s+)?Dikeluarkan[:.\s-]*([^\n]{6,45})/i) ||
    text.match(/Bertarikh\s+pada\s+([^\n.]{6,45})/i) ||
    text.match(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{4})\s+\d{1,2}:\d{2}:\d{2}\b/);
  if (dikeluarkanMatch) {
    result.tarikhMasuk = parseMalayDateToISO(dikeluarkanMatch[1]);
  }

  // 7. Tarikh Mula & Tarikh Hukum (ikut dari dalam hukuman waran seperti Dari Tarikh Tangkap/Dituduh atau Tarikh Mempenjarakan)
  const tangkapMatch = text.match(
    /(DARI\s+TARIKH\s+(?:TANGKAP|DITUDUH)\s*[\(:\s]*([0-9]{1,2}[./-][0-9]{1,2}[./-][0-9]{4})\)?)/i
  );
  const mempenjarakanMatch = text.match(/Tarikh\s+Mempenjarakan[:.\s]*([^\n]{6,35})/i);
  if (tangkapMatch) {
    const kind = /DITUDUH/i.test(tangkapMatch[1]) ? 'Dituduh' : 'Tangkap';
    result.asasMulaHukuman = `Dari Tarikh ${kind} ${tangkapMatch[2]}`;
    result.tarikhMula = parseMalayDateToISO(tangkapMatch[2]);
  } else if (mempenjarakanMatch) {
    result.tarikhMula = parseMalayDateToISO(mempenjarakanMatch[1]);
  }

  const sabitanMatch =
    text.match(/Tarikh\s+Sabitan[:.\s-]*([^\n]{6,40})/i) ||
    text.match(/Bahawasanya\s+pada\s+([^\n]{6,35}?)\s+banduan/i);
  const sabitanDate = sabitanMatch ? parseMalayDateToISO(sabitanMatch[1]) : undefined;

  // Tarikh Hukum ikut tarikh dalam hukuman waran jika ada, jika tiada guna Tarikh Sabitan / Tarikh Masuk
  result.tarikhHukum = result.tarikhMula || sabitanDate || result.tarikhMasuk;
  if (!result.tarikhMula && result.tarikhHukum) {
    result.tarikhMula = result.tarikhHukum;
  }
  if (!result.tarikhMasuk) {
    result.tarikhMasuk = sabitanDate || result.tarikhHukum;
  }

  // 8. Denda & Gagal Bayar
  const dendaAmountMatch = text.match(
    /(?:DENDA\s*RM|Banyaknya\s+Denda)[:.\s]*([0-9][0-9,]*\.?[0-9]{0,2})/i
  );
  if (dendaAmountMatch) {
    const val = dendaAmountMatch[1].trim();
    if (val && val !== '0') result.dendaRM = val;
  }

  const dendaDefaultMatch = text.match(
    /GAGAL\s+BAYAR\s+(?:(\d+)\s*(?:\([A-Z]+\)\s*)?TAHUN)?[,\s]*(?:(\d+)\s*(?:\([A-Z]+\)\s*)?BULAN)?[,\s]*(?:(\d+)\s*(?:\([A-Z]+\)\s*)?HARI)?/i
  );
  if (dendaDefaultMatch && (dendaDefaultMatch[1] || dendaDefaultMatch[2] || dendaDefaultMatch[3])) {
    result.dendaY = Number(dendaDefaultMatch[1] || 0);
    result.dendaM = Number(dendaDefaultMatch[2] || 0);
    result.dendaD = Number(dendaDefaultMatch[3] || 0);
  }

  // 9. Tempoh Hukuman Penjara (exclude the "GAGAL BAYAR ..." substring)
  const textWithoutFine = text.replace(
    /DENDA\s+RM[\s\S]{0,60}?GAGAL\s+BAYAR[\s\S]{0,60}?PENJARA/gi,
    ' '
  );
  const prisonMatch = textWithoutFine.match(
    /PENJARA\s+(?:(\d+)\s*(?:\([A-Z]+\)\s*)?TAHUN)?[,\s]*(?:(\d+)\s*(?:\([A-Z]+\)\s*)?BULAN)?[,\s]*(?:(\d+)\s*(?:\([A-Z]+\)\s*)?HARI)?/i
  );
  if (prisonMatch && (prisonMatch[1] || prisonMatch[2] || prisonMatch[3])) {
    result.hukumanY = Number(prisonMatch[1] || 0);
    result.hukumanM = Number(prisonMatch[2] || 0);
    result.hukumanD = Number(prisonMatch[3] || 0);
  }

  // 10. Pengawasan AADK
  const pengawasanMatch = text.match(
    /(\d+\s+TAHUN\s+PENGAWASAN(?:\s+AADK)?)/i
  );
  if (pengawasanMatch) {
    result.catatanPengawasan = pengawasanMatch[1]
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
      const tc = await page.getTextContent();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const str = tc.items.map((it: any) => it.str || '').join(' ');
      digitalText += str + '\n';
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

  for (let i = 0; i < angles.length; i++) {
    const angle = angles[i];
    const targetCanvas = rotateCanvas(baseCanvas, angle);
    onProgress(
      angles.length > 1
        ? `Menjalankan OCR (eng+msa) — putaran ${angle}° (${i + 1}/${angles.length})...`
        : `Menjalankan OCR (eng+msa) pada putaran ${angle}°...`,
      30 + Math.round((i / angles.length) * 60)
    );

    const res = await window.Tesseract.recognize(targetCanvas, 'eng+msa', {
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          const base = 30 + (i / angles.length) * 60;
          const span = 60 / angles.length;
          onProgress(
            `Mengimbas teks waran (${angle}°)...`,
            Math.min(98, Math.round(base + m.progress * span))
          );
        }
      },
    });

    const txt: string = res?.data?.text || '';
    const sc = scoreWarrantText(txt);
    if (sc > bestScore) {
      bestScore = sc;
      bestText = txt;
    }
    // Early exit on strong match
    if (sc >= 5) break;
  }

  onProgress('Imbasan selesai.', 100);
  return bestText;
}

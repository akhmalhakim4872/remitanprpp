import type {
  AdditionalWarrant,
  CalculationResult,
  FormState,
  ReleaseStatusKind,
  RemarkResult,
  SlipRow,
  YMD,
} from '../types';

export const MALAY_MONTHS = [
  'Januari',
  'Februari',
  'Mac',
  'April',
  'Mei',
  'Jun',
  'Julai',
  'Ogos',
  'September',
  'Oktober',
  'November',
  'Disember',
];

export const pad2 = (n: number): string => String(Math.max(0, Math.trunc(n))).padStart(2, '0');

export const cleanNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
};

/** Parse YYYY-MM-DD safely at UTC midnight to eliminate timezone drift */
export function parseISODate(iso?: string): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function toISODate(dt: Date | null): string {
  if (!dt) return '';
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function daysInMonthUTC(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function addYMD(base: Date, y: number, m: number, d: number): Date {
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() + y * 12 + m;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInMonthUTC(newYear, newMonth);
  const clampedDay = Math.min(base.getUTCDate(), maxDay);
  const dt = new Date(Date.UTC(newYear, newMonth, clampedDay));
  if (d !== 0) {
    dt.setUTCDate(dt.getUTCDate() + d);
  }
  return dt;
}

export function subYMD(base: Date, y: number, m: number, d: number): Date {
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() - (y * 12 + m);
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInMonthUTC(newYear, newMonth);
  const clampedDay = Math.min(base.getUTCDate(), maxDay);
  const dt = new Date(Date.UTC(newYear, newMonth, clampedDay));
  if (d !== 0) {
    dt.setUTCDate(dt.getUTCDate() - d);
  }
  return dt;
}

export function diffDaysUTC(start: Date, end: Date): number {
  const msPerDay = 86400000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function normalizeYMD(y: number, m: number, d: number): YMD {
  let ny = cleanNum(y);
  let nm = cleanNum(m);
  const nd = cleanNum(d);
  if (nm >= 12) {
    ny += Math.floor(nm / 12);
    nm = nm % 12;
  }
  return { y: ny, m: nm, d: nd };
}

export function addDuration(a: YMD, b: YMD): YMD {
  return normalizeYMD(a.y + b.y, a.m + b.m, a.d + b.d);
}

export function isZeroDuration(dur: YMD): boolean {
  return dur.y === 0 && dur.m === 0 && dur.d === 0;
}

/** Seksyen 44, Akta Penjara 1995: Remitan hanya bagi hukuman melebihi 1 bulan */
export function isOneMonthOrLess(dur: YMD): boolean {
  const norm = normalizeYMD(dur.y, dur.m, dur.d);
  if (norm.y > 0) return false;
  if (norm.m > 1) return false;
  if (norm.m === 1 && norm.d > 0) return false;
  // Special case: > 30/31 days entered purely as days (e.g. 45 days)
  if (norm.m === 0 && norm.d > 31) return false;
  return true;
}

/**
 * Pengiraan Remitan / PBSL 1/3 mengikut pecahan kalendar tahun/bulan/hari:
 * Contoh:
 *   6 bulan -> 2 bulan
 *   12 bulan -> 4 bulan
 *   3 tahun -> 1 tahun
 *   5 tahun -> 1 tahun 8 bulan
 *   4 bulan -> 1 bulan 10 hari
 */
export function calcOneThirdCalendar(dur: YMD): YMD {
  const norm = normalizeYMD(dur.y, dur.m, dur.d);
  const totalMonths = norm.y * 12 + norm.m;
  const thirdMonthsTotal = Math.floor(totalMonths / 3);
  const remMonths = totalMonths % 3;
  const thirdDays = Math.floor((remMonths * 30 + norm.d) / 3);
  return normalizeYMD(Math.floor(thirdMonthsTotal / 12), thirdMonthsTotal % 12, thirdDays);
}

/** Pengiraan Parol 1/2 daripada hukuman asal mengikut pecahan kalendar */
export function calcHalfCalendar(dur: YMD): YMD {
  const norm = normalizeYMD(dur.y, dur.m, dur.d);
  const totalMonths = norm.y * 12 + norm.m;
  const halfMonthsTotal = Math.floor(totalMonths / 2);
  const remMonths = totalMonths % 2;
  const halfDays = Math.floor((remMonths * 30 + norm.d) / 2);
  return normalizeYMD(Math.floor(halfMonthsTotal / 12), halfMonthsTotal % 12, halfDays);
}

export function formatDMYCells(dt: Date | null): { hari: string; bln: string; thn: string } {
  if (!dt) return { hari: '--', bln: '--', thn: '----' };
  return {
    hari: pad2(dt.getUTCDate()),
    bln: pad2(dt.getUTCMonth() + 1),
    thn: String(dt.getUTCFullYear()),
  };
}

export function formatDurationCells(dur: YMD): { hari: string; bln: string; thn: string } {
  const norm = normalizeYMD(dur.y, dur.m, dur.d);
  return {
    hari: pad2(norm.d),
    bln: pad2(norm.m),
    thn: pad2(norm.y),
  };
}

export function formatDateSlash(dt: Date | null): string {
  if (!dt) return '';
  return `${pad2(dt.getUTCDate())}/${pad2(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`;
}

export function formatDateMalay(dt: Date | null): string {
  if (!dt) return '';
  return `${dt.getUTCDate()} ${MALAY_MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export function formatDateOfficial(iso: string): string {
  const dt = parseISODate(iso);
  return dt ? formatDateSlash(dt) : '';
}

export function formatDurationWords(dur: YMD): string {
  const norm = normalizeYMD(dur.y, dur.m, dur.d);
  const parts: string[] = [];
  if (norm.y > 0) parts.push(`${norm.y} Tahun`);
  if (norm.m > 0) parts.push(`${norm.m} Bulan`);
  if (norm.d > 0) parts.push(`${norm.d} Hari`);
  return parts.length > 0 ? parts.join(' ') : '0 Hari';
}

export function buildWarrantSentenceText(
  prison: YMD,
  dendaRM: string,
  fine: YMD,
  kiraRemitanDenda: boolean,
  prefixLabel?: string,
  modeLabel?: string,
  asasMulaHukuman?: string
): string {
  const chunks: string[] = [];
  if (!isZeroDuration(prison)) {
    const base = `Penjara ${formatDurationWords(prison)}`;
    chunks.push(
      asasMulaHukuman && asasMulaHukuman.trim()
        ? `${base} ${asasMulaHukuman.trim()}`
        : base
    );
  }
  if (!isZeroDuration(fine) || (dendaRM && dendaRM.trim())) {
    const rmText = dendaRM && dendaRM.trim() ? `Denda RM ${dendaRM.trim()}` : 'Denda';
    const failText = !isZeroDuration(fine)
      ? ` gagal bayar ${formatDurationWords(fine)} penjara${
          kiraRemitanDenda ? '' : ' (tanpa remitan)'
        }`
      : '';
    chunks.push(`${rmText}${failText}`);
  }
  let text = chunks.join(' + ') || 'Tiada tempoh dinyatakan';
  if (modeLabel) text += ` [${modeLabel}]`;
  if (prefixLabel) return `${prefixLabel}: ${text}`;
  return text;
}

/**
 * Susun semua waran (utama + tambahan) mengikut tarikh mula terawal.
 * Jika waran tambahan mempunyai tarikh mula lebih awal daripada waran utama,
 * ia dipromosikan secara automatik sebagai waran utama.
 */
export function sortWarrantsByStartDate(state: FormState): FormState {
  if (!state.additionalWarrants.length) return state;

  type Unified = {
    isMain: boolean;
    noKes: string;
    mahkamah: string;
    kesalahan: string;
    tarikhMula: string;
    mode: 'consecutive' | 'concurrent';
    hukumanY: number;
    hukumanM: number;
    hukumanD: number;
    dendaRM: string;
    dendaY: number;
    dendaM: number;
    dendaD: number;
    kiraRemitanDenda: boolean;
  };

  const all: Unified[] = [
    {
      isMain: true,
      noKes: state.noKes,
      mahkamah: state.mahkamah,
      kesalahan: state.kesalahan,
      tarikhMula: state.tarikhMula || state.tarikhMasuk || state.tarikhHukum,
      mode: 'consecutive',
      hukumanY: state.hukumanY,
      hukumanM: state.hukumanM,
      hukumanD: state.hukumanD,
      dendaRM: state.dendaRM,
      dendaY: state.dendaY,
      dendaM: state.dendaM,
      dendaD: state.dendaD,
      kiraRemitanDenda: state.kiraRemitanDenda,
    },
    ...state.additionalWarrants.map((w) => ({
      isMain: false,
      noKes: w.noKes,
      mahkamah: w.mahkamah,
      kesalahan: w.kesalahan,
      tarikhMula: w.tarikhMula || state.tarikhMula || '9999-12-31',
      mode: w.mode,
      hukumanY: w.hukumanY,
      hukumanM: w.hukumanM,
      hukumanD: w.hukumanD,
      dendaRM: w.dendaRM,
      dendaY: w.dendaY,
      dendaM: w.dendaM,
      dendaD: w.dendaD,
      kiraRemitanDenda: w.kiraRemitanDenda,
    })),
  ];

  all.sort((a, b) => {
    const da = a.tarikhMula || '9999-12-31';
    const db = b.tarikhMula || '9999-12-31';
    if (da < db) return -1;
    if (da > db) return 1;
    return a.isMain ? -1 : b.isMain ? 1 : 0;
  });

  const [first, ...rest] = all;
  const newAdditional: AdditionalWarrant[] = rest.map((item, idx) => ({
    id: `w-${Date.now()}-${idx}`,
    noKes: item.noKes,
    mahkamah: item.mahkamah,
    kesalahan: item.kesalahan,
    tarikhMula: item.tarikhMula === '9999-12-31' ? '' : item.tarikhMula,
    mode: item.mode,
    hukumanY: item.hukumanY,
    hukumanM: item.hukumanM,
    hukumanD: item.hukumanD,
    dendaRM: item.dendaRM,
    dendaY: item.dendaY,
    dendaM: item.dendaM,
    dendaD: item.dendaD,
    kiraRemitanDenda: item.kiraRemitanDenda,
  }));

  return {
    ...state,
    noKes: first.noKes,
    mahkamah: first.mahkamah,
    kesalahan: first.kesalahan,
    tarikhMula: first.tarikhMula === '9999-12-31' ? state.tarikhMula : first.tarikhMula,
    hukumanY: first.hukumanY,
    hukumanM: first.hukumanM,
    hukumanD: first.hukumanD,
    dendaRM: first.dendaRM,
    dendaY: first.dendaY,
    dendaM: first.dendaM,
    dendaD: first.dendaD,
    kiraRemitanDenda: first.kiraRemitanDenda,
    additionalWarrants: newAdditional,
  };
}

export function calculateRemitan(state: FormState): CalculationResult {
  const startDate =
    parseISODate(state.tarikhMula) ||
    parseISODate(state.tarikhMasuk) ||
    parseISODate(state.tarikhHukum);

  const mainPrison = normalizeYMD(state.hukumanY, state.hukumanM, state.hukumanD);
  const mainFine = normalizeYMD(state.dendaY, state.dendaM, state.dendaD);

  let totalDuration = addDuration(mainPrison, mainFine);
  let remissionBaseDuration = state.kiraRemitanDenda
    ? addDuration(mainPrison, mainFine)
    : { ...mainPrison };

  const caseNumbers: string[] = [];
  if (state.noKes.trim()) caseNumbers.push(state.noKes.trim());

  const normalizeCourt = (val: string) =>
    val
      .trim()
      .replace(
        /\b(Mahkamah\s+(?:Majistret|Sesyen|Tinggi|Rayuan|Persekutuan|Syariah|Tentera)(?:\s+Malaya)?)\s+Di\s+/gi,
        '$1 '
      )
      .replace(/\s+/g, ' ');

  const courts: string[] = [];
  if (state.mahkamah.trim()) courts.push(normalizeCourt(state.mahkamah));

  const offences: string[] = [];
  if (state.kesalahan.trim()) {
    offences.push(
      state.additionalWarrants.length > 0 && state.noKes.trim()
        ? `(${state.noKes.trim()}) ${state.kesalahan.trim()}`
        : state.kesalahan.trim()
    );
  }

  const sentenceSummaries: string[] = [
    buildWarrantSentenceText(
      mainPrison,
      state.dendaRM,
      mainFine,
      state.kiraRemitanDenda,
      state.additionalWarrants.length > 0 ? 'Kes Utama' : undefined,
      undefined,
      state.asasMulaHukuman
    ),
  ];

  // Process additional warrants
  state.additionalWarrants.forEach((w, idx) => {
    const wPrison = normalizeYMD(w.hukumanY, w.hukumanM, w.hukumanD);
    const wFine = normalizeYMD(w.dendaY, w.dendaM, w.dendaD);
    const wTotal = addDuration(wPrison, wFine);
    const wRemBase = w.kiraRemitanDenda ? wTotal : wPrison;

    if (w.noKes.trim()) caseNumbers.push(w.noKes.trim());
    const wCourt = w.mahkamah.trim() ? normalizeCourt(w.mahkamah) : '';
    if (wCourt && !courts.includes(wCourt)) {
      courts.push(wCourt);
    }
    if (w.kesalahan.trim()) {
      offences.push(
        w.noKes.trim()
          ? `(${w.noKes.trim()}) ${w.kesalahan.trim()}`
          : `(${idx + 2}) ${w.kesalahan.trim()}`
      );
    }

    const modeLabel = w.mode === 'consecutive' ? 'Berturut-turut' : 'Serentak';
    sentenceSummaries.push(
      buildWarrantSentenceText(
        wPrison,
        w.dendaRM,
        wFine,
        w.kiraRemitanDenda,
        `Kes ${idx + 2}${w.noKes.trim() ? ` (${w.noKes.trim()})` : ''}`,
        modeLabel
      )
    );

    if (w.mode === 'consecutive') {
      totalDuration = addDuration(totalDuration, wTotal);
      remissionBaseDuration = addDuration(remissionBaseDuration, wRemBase);
    } else if (startDate) {
      // Concurrent: extend end date only if it finishes later than current accumulated end
      const currentEnd = addYMD(
        startDate,
        totalDuration.y,
        totalDuration.m,
        totalDuration.d
      );
      const wStart = parseISODate(w.tarikhMula) || startDate;
      const wEnd = addYMD(wStart, wTotal.y, wTotal.m, wTotal.d);
      const extraDays = diffDaysUTC(currentEnd, wEnd);
      if (extraDays > 0) {
        totalDuration = addDuration(totalDuration, { y: 0, m: 0, d: extraDays });
        if (w.kiraRemitanDenda || !isZeroDuration(wPrison)) {
          remissionBaseDuration = addDuration(remissionBaseDuration, {
            y: 0,
            m: 0,
            d: extraDays,
          });
        }
      }
    }
  });

  const combinedSentenceSummary = (() => {
    const base = sentenceSummaries.join(' | ');
    const pengawasan = state.catatanPengawasan.trim();
    if (!pengawasan) return base;
    return base ? `${base} dan ${pengawasan}` : pengawasan;
  })();

  const afterAddDate = startDate
    ? addYMD(startDate, totalDuration.y, totalDuration.m, totalDuration.d)
    : null;
  const totalCalendarDays =
    startDate && afterAddDate ? Math.max(0, diffDaysUTC(startDate, afterAddDate)) : 0;

  // Step 4 & 5: Tolak 1 Hari -> LPD
  const lpdDate = afterAddDate ? subYMD(afterAddDate, 0, 0, 1) : null;

  // Step 6: Remitan 1/3 (Seksyen 44, Akta Penjara 1995)
  const isSection44Excluded =
    !isZeroDuration(totalDuration) && isOneMonthOrLess(totalDuration);
  const rawRemission =
    isSection44Excluded || isZeroDuration(totalDuration)
      ? { y: 0, m: 0, d: 0 }
      : isOneMonthOrLess(remissionBaseDuration)
        ? { y: 0, m: 0, d: 0 }
        : calcOneThirdCalendar(remissionBaseDuration);

  // Guard: remission should never exceed (totalCalendarDays - 1)
  const remissionDuration = rawRemission;
  const isRemissionZeroBecauseFineExcluded =
    !isSection44Excluded &&
    !isZeroDuration(totalDuration) &&
    isZeroDuration(remissionDuration) &&
    !state.kiraRemitanDenda;

  // Step 7: Tarikh Selepas Tolak Remitan
  const afterRemDate = lpdDate
    ? subYMD(lpdDate, remissionDuration.y, remissionDuration.m, remissionDuration.d)
    : null;

  // Step 8 & 9: + 01 00 00 -> EPD (if remission > 0; if remission == 0, EPD equals LPD)
  const epdPlusOne = !isZeroDuration(remissionDuration);
  const epdDate = afterRemDate
    ? epdPlusOne
      ? addYMD(afterRemDate, 0, 0, 1)
      : new Date(afterRemDate.getTime())
    : null;

  // Step 10 & 11: + Pelucutan Remitan -> EPD Baru
  const forfeitureDuration = normalizeYMD(
    state.pelucutanY,
    state.pelucutanM,
    state.pelucutanD
  );
  const hasForfeiture = !isZeroDuration(forfeitureDuration);
  const epdBaruDate = epdDate
    ? hasForfeiture
      ? addYMD(
          epdDate,
          forfeitureDuration.y,
          forfeitureDuration.m,
          forfeitureDuration.d
        )
      : new Date(epdDate.getTime())
    : null;

  const effectiveEpdDate = hasForfeiture ? epdBaruDate : epdDate;

  // Parol (Seksyen 46E & 46F, Akta Penjara 1995): 1/2 daripada hukuman asal, layak jika >= 365 hari
  const parolEligible = totalCalendarDays >= 365;
  const parolDuration = calcHalfCalendar(totalDuration);
  const parolDate =
    startDate && parolEligible
      ? addYMD(startDate, parolDuration.y, parolDuration.m, parolDuration.d)
      : null;

  // PBSL: 1/3 daripada hukuman asal
  const pbslDuration = isZeroDuration(totalDuration)
    ? { y: 0, m: 0, d: 0 }
    : calcOneThirdCalendar(totalDuration);
  const pbslDate =
    startDate && !isZeroDuration(totalDuration)
      ? addYMD(startDate, pbslDuration.y, pbslDuration.m, pbslDuration.d)
      : null;

  // Check real-time release status vs Tarikh Semakan (and Tarikh Masuk)
  const semakanDate = parseISODate(state.tarikhSemakan) || parseISODate(getTodayISO());
  const masukDate = parseISODate(state.tarikhMasuk);
  const isBebasEpd = Boolean(
    lpdDate &&
      effectiveEpdDate &&
      semakanDate &&
      (semakanDate.getTime() >= effectiveEpdDate.getTime() ||
        (masukDate && masukDate.getTime() >= effectiveEpdDate.getTime()))
  );

  // Build exact 11-row official calculation slip table
  const cStart = formatDMYCells(startDate);
  const cTotal = formatDurationCells(totalDuration);
  const cAfterAdd = formatDMYCells(afterAddDate);
  const cLpd = formatDMYCells(lpdDate);
  const cRem = formatDurationCells(remissionDuration);
  const cAfterRem = formatDMYCells(afterRemDate);
  const cEpd = formatDMYCells(epdDate);
  const cForf = formatDurationCells(forfeitureDuration);
  const cEpdBaru = formatDMYCells(epdBaruDate);

  const slipRows: SlipRow[] = [
    {
      symbol: '',
      ...cStart,
      label: 'Tarikh Mula Jalani Hukuman',
    },
    {
      symbol: '+',
      ...cTotal,
      label: 'Hukuman',
      sublabel:
        state.additionalWarrants.length > 0 || !isZeroDuration(mainFine)
          ? '(Jumlah penjara + denda gagal bayar + waran tambahan)'
          : undefined,
    },
    {
      symbol: '=',
      ...cAfterAdd,
      label: 'Jumlah Tarikh Selepas Tambah Hukuman',
      bold: true,
    },
    {
      symbol: '-',
      hari: '01',
      bln: '00',
      thn: '00',
      label: 'Tolak 1 Hari',
    },
    {
      symbol: '=',
      ...cLpd,
      label: 'Tarikh Bebas Sehabis Lewat (LPD)',
      bold: true,
      highlight: true,
    },
    {
      symbol: '-',
      ...cRem,
      label: 'Remitan',
      sublabel: isSection44Excluded
        ? '(Tiada remitan — Seksyen 44, Akta Penjara 1995: hukuman ≤ 1 bulan)'
        : '(1/3 — Seksyen 44, Akta Penjara 1995)',
    },
    {
      symbol: '=',
      ...cAfterRem,
      label: 'Tarikh Selepas Tolak Remitan',
    },
    {
      symbol: '+',
      hari: epdPlusOne ? '01' : '00',
      bln: '00',
      thn: '00',
      label: epdPlusOne ? 'Ditambah 1 Hari' : 'Ditambah 1 Hari (Tiada Remitan — 0 Hari)',
    },
    {
      symbol: '=',
      ...cEpd,
      label: 'Tarikh Bebas Sehabis Awal (EPD)',
      bold: true,
      highlight: true,
      dangerHighlight: !hasForfeiture && isBebasEpd,
    },
    {
      symbol: '+',
      ...cForf,
      label: state.pelucutanKes.trim()
        ? `Pelucutan Remitan & No. Kes (${state.pelucutanKes.trim()})`
        : 'Pelucutan Remitan & No. Kes',
    },
    {
      symbol: '=',
      ...cEpdBaru,
      label: 'Tarikh Bebas Sehabis Awal (EPD) Baru',
      bold: true,
      highlight: hasForfeiture,
      dangerHighlight: hasForfeiture && isBebasEpd,
    },
  ];

  // Parol Table (Jadual 2)
  const cParolDur = formatDurationCells(parolDuration);
  const cParolDate = formatDMYCells(parolDate);
  const parolRows: SlipRow[] = [
    {
      symbol: '',
      ...cStart,
      label: 'Tarikh Mula Menjalani Hukuman',
    },
    {
      symbol: '+',
      hari: parolEligible ? cParolDur.hari : '--',
      bln: parolEligible ? cParolDur.bln : '--',
      thn: parolEligible ? cParolDur.thn : '--',
      label: '½ Daripada hukuman',
      sublabel: parolEligible
        ? '(Seksyen 46E & 46F, Akta Penjara 1995)'
        : '(Tidak Layak < 1 Tahun / < 365 hari)',
    },
    {
      symbol: '=',
      hari: parolEligible ? cParolDate.hari : '--',
      bln: parolEligible ? cParolDate.bln : '--',
      thn: parolEligible ? cParolDate.thn : '----',
      label: parolEligible
        ? 'Tarikh Layak Parol'
        : 'Tarikh Layak Parol (Tidak Layak < 1 Tahun)',
      bold: true,
    },
  ];

  // PBSL Table (Jadual 3)
  const cPbslDur = formatDurationCells(pbslDuration);
  const cPbslDate = formatDMYCells(pbslDate);
  const pbslRows: SlipRow[] = [
    {
      symbol: '',
      ...cStart,
      label: 'Tarikh Mula Menjalani Hukuman',
    },
    {
      symbol: '+',
      hari: !isZeroDuration(totalDuration) ? cPbslDur.hari : '--',
      bln: !isZeroDuration(totalDuration) ? cPbslDur.bln : '--',
      thn: !isZeroDuration(totalDuration) ? cPbslDur.thn : '--',
      label: '⅓ Daripada hukuman',
    },
    {
      symbol: '=',
      hari: !isZeroDuration(totalDuration) ? cPbslDate.hari : '--',
      bln: !isZeroDuration(totalDuration) ? cPbslDate.bln : '--',
      thn: !isZeroDuration(totalDuration) ? cPbslDate.thn : '----',
      label: 'Tarikh Layak PBSL',
      bold: true,
    },
  ];

  let statusKind: ReleaseStatusKind = 'DALAM_TEMPOH';
  let statusLabel = 'MASIH DALAM TEMPOH';
  let statusDetail = 'Hukuman sedang dijalankan.';

  if (lpdDate && effectiveEpdDate && semakanDate) {
    if (isBebasEpd) {
      statusKind = 'BEBAS';
      statusLabel = 'BEBAS (EPD)';
      statusDetail = `Tamat mengikut EPD (${formatDateSlash(effectiveEpdDate)}).`;
    } else {
      const bakiHari = diffDaysUTC(semakanDate, effectiveEpdDate);
      statusKind = 'DALAM_TEMPOH';
      statusLabel = 'MASIH DALAM TEMPOH';
      statusDetail = `Baki ${bakiHari} hari ke EPD (${formatDateSlash(effectiveEpdDate)}).`;
    }
  }

  // Nota / Remark box printed at the very top of Page 1
  const extraNote = state.catatanTambahan.trim();
  let remark: RemarkResult = {
    show: false,
    tone: 'info',
    title: '',
    subtitle: '',
    extraNote,
  };

  if (state.noteMode === 'tiada') {
    remark = { show: false, tone: 'info', title: '', subtitle: '', extraNote: '' };
  } else if (state.noteMode === 'bebas_lpd') {
    remark = {
      show: true,
      tone: 'danger',
      title: 'REMARK: BEBAS — TAMAT LPD',
      subtitle: lpdDate ? `LPD: ${formatDateSlash(lpdDate)}` : '',
      extraNote,
    };
  } else if (state.noteMode === 'cukup_tempoh') {
    remark = {
      show: true,
      tone: 'warning',
      title: 'REMARK: CUKUP TEMPOH — LAYAK EPD',
      subtitle: effectiveEpdDate ? `EPD: ${formatDateSlash(effectiveEpdDate)}` : '',
      extraNote,
    };
  } else if (state.noteMode === 'bebas_parol') {
    remark = {
      show: true,
      tone: 'info',
      title: 'REMARK: BEBAS PAROL (SEK. 46E/F)',
      subtitle: parolDate ? `Parol: ${formatDateSlash(parolDate)}` : '',
      extraNote,
    };
  } else if (state.noteMode === 'bebas_pbsl') {
    remark = {
      show: true,
      tone: 'info',
      title: 'REMARK: BEBAS PBSL',
      subtitle: pbslDate ? `PBSL: ${formatDateSlash(pbslDate)}` : '',
      extraNote,
    };
  } else {
    // Auto mode: tamat ikut EPD (bukan LPD)
    if (statusKind === 'BEBAS') {
      remark = {
        show: true,
        tone: 'danger',
        title: 'REMARK: BEBAS — TAMAT EPD',
        subtitle: `Semak: ${formatDateSlash(semakanDate)} | EPD: ${formatDateSlash(effectiveEpdDate)}`,
        extraNote,
      };
    } else if (extraNote) {
      remark = {
        show: true,
        tone: 'info',
        title: 'REMARK',
        subtitle: '',
        extraNote,
      };
    }
  }

  return {
    startDate,
    mainPrison,
    mainFine,
    totalDuration,
    remissionBaseDuration,
    remissionDuration,
    isSection44Excluded,
    isRemissionZeroBecauseFineExcluded,
    hasForfeiture,
    forfeitureDuration,
    totalCalendarDays,
    afterAddDate,
    lpdDate,
    afterRemDate,
    epdDate,
    epdBaruDate,
    effectiveEpdDate,
    parolEligible,
    parolDuration,
    parolDate,
    pbslDuration,
    pbslDate,
    slipRows,
    parolRows,
    pbslRows,
    combinedCaseNumbers: caseNumbers.join(' / '),
    combinedCourts: courts.join(' / '),
    combinedOffences: offences.join(' ; '),
    combinedSentenceSummary,
    statusKind,
    statusLabel,
    statusDetail,
    remark,
  };
}

export type WarrantMode = 'consecutive' | 'concurrent';

export type NoteMode =
  | 'auto'
  | 'cukup_tempoh'
  | 'bebas_lpd'
  | 'bebas_parol'
  | 'bebas_pbsl'
  | 'tiada';

export interface YMD {
  y: number;
  m: number;
  d: number;
}

export interface AdditionalWarrant {
  id: string;
  noKes: string;
  mahkamah: string;
  kesalahan: string;
  tarikhMula: string; // YYYY-MM-DD
  mode: WarrantMode;
  hukumanY: number;
  hukumanM: number;
  hukumanD: number;
  dendaRM: string;
  dendaY: number;
  dendaM: number;
  dendaD: number;
  kiraRemitanDenda: boolean;
}

export interface FormState {
  // Prisoner & Main Warrant
  nombor: string; // NOMBOR / SMPP
  nama: string;
  namaBapa: string;
  noKp: string;
  noKes: string;
  mahkamah: string;
  kesalahan: string;
  tarikhHukum: string; // YYYY-MM-DD
  tarikhMasuk: string; // YYYY-MM-DD
  tarikhMula: string; // Tarikh Mula Jalani Hukuman (YYYY-MM-DD)
  pindahDari: string;
  tarikhCetak: string; // YYYY-MM-DD
  asasMulaHukuman: string; // Contoh: Dari Tarikh Tangkap 08.03.2026
  catatanPengawasan: string;

  // Main Sentence
  hukumanY: number;
  hukumanM: number;
  hukumanD: number;
  dendaRM: string;
  dendaY: number;
  dendaM: number;
  dendaD: number;
  kiraRemitanDenda: boolean;

  // Additional Warrants (Multi-waran, same prisoner)
  additionalWarrants: AdditionalWarrant[];

  // Forfeiture of Remission (Pelucutan Remitan)
  pelucutanY: number;
  pelucutanM: number;
  pelucutanD: number;
  pelucutanKes: string;

  // Nota / Remark & Comparison Date
  tarikhSemakan: string; // YYYY-MM-DD
  noteMode: NoteMode;
  catatanTambahan: string;
}

export type ReleaseStatusKind = 'BEBAS' | 'CUKUP_TEMPOH' | 'DALAM_TEMPOH';

export interface RemarkResult {
  show: boolean;
  tone: 'danger' | 'warning' | 'info';
  title: string;
  subtitle: string;
  extraNote: string;
}

export interface SlipRow {
  symbol: string;
  hari: string;
  bln: string;
  thn: string;
  label: string;
  sublabel?: string;
  highlight?: boolean;
  dangerHighlight?: boolean;
  bold?: boolean;
  underlineValue?: boolean;
  separatorTop?: boolean;
}

export interface CalculationResult {
  startDate: Date | null;
  // Duration summaries
  mainPrison: YMD;
  mainFine: YMD;
  totalDuration: YMD; // Combined effective duration added to startDate
  remissionBaseDuration: YMD; // Duration eligible for 1/3 remission
  remissionDuration: YMD; // Computed 1/3 remission (or 0 if <= 1 month)
  isSection44Excluded: boolean; // true when total sentence <= 1 month
  isRemissionZeroBecauseFineExcluded: boolean;
  hasForfeiture: boolean;
  forfeitureDuration: YMD;
  totalCalendarDays: number;

  // Key dates
  afterAddDate: Date | null;
  lpdDate: Date | null;
  afterRemDate: Date | null;
  epdDate: Date | null;
  epdBaruDate: Date | null;
  effectiveEpdDate: Date | null;

  // Parole (Seksyen 46E & 46F)
  parolEligible: boolean;
  parolDuration: YMD;
  parolDate: Date | null;

  // PBSL
  pbslDuration: YMD;
  pbslDate: Date | null;

  // Official 11 rows
  slipRows: SlipRow[];
  parolRows: SlipRow[];
  pbslRows: SlipRow[];

  // Combined text summaries for Page 1 & Page 2
  combinedCaseNumbers: string;
  combinedCourts: string;
  combinedOffences: string;
  combinedSentenceSummary: string;

  // Status & Nota / Remark
  statusKind: ReleaseStatusKind;
  statusLabel: string;
  statusDetail: string;
  remark: RemarkResult;
}

export interface ParsedWarrantData {
  nombor?: string;
  nama?: string;
  namaBapa?: string;
  noKp?: string;
  noKes?: string;
  mahkamah?: string;
  kesalahan?: string;
  tarikhHukum?: string;
  tarikhMasuk?: string;
  tarikhMula?: string;
  asasMulaHukuman?: string;
  hukumanY?: number;
  hukumanM?: number;
  hukumanD?: number;
  dendaRM?: string;
  dendaY?: number;
  dendaM?: number;
  dendaD?: number;
  catatanPengawasan?: string;
  rawText: string;
}

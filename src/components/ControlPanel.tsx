import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileUp,
  Plus,
  ScanText,
  Trash2,
} from 'lucide-react';
import type {
  AdditionalWarrant,
  CalculationResult,
  FormState,
  NoteMode,
  WarrantMode,
} from '../types';
import { PRESETS } from '../utils/presets';
import { cleanNum, formatDurationWords, getTodayISO, sortWarrantsByStartDate } from '../utils/remitanCalc';
import { extractTextFromFile, parseWarrantText } from '../utils/warrantParser';

interface ControlPanelProps {
  state: FormState;
  calc: CalculationResult;
  onChange: (next: FormState) => void;
  onLoadPreset: (presetId: string) => void;
  onToast: (message: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#0f2544] focus:outline-none focus:ring-2 focus:ring-[#0f2544]/15 transition-colors';

const labelCls = 'mb-1 block text-[11.5px] font-semibold text-slate-700';

const numInputCls =
  'w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-[13px] font-semibold tabular-nums text-slate-900 focus:border-[#0f2544] focus:outline-none focus:ring-2 focus:ring-[#0f2544]/15';

function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <h2 className="text-[13.5px] font-bold text-[#0f2544]">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-[11.5px] text-slate-500">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  state,
  calc,
  onChange,
  onLoadPreset,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [addAsAdditional, setAddAsAdditional] = useState(false);
  const [rotationMode, setRotationMode] = useState<'auto' | 0 | 90 | 270>('auto');
  const [isScanning, setIsScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  const [scanPct, setScanPct] = useState(0);
  const [lastRawText, setLastRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [showLegalNotes, setShowLegalNotes] = useState(false);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    onChange({ ...state, [key]: value });
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setIsScanning(true);
    setScanPct(5);
    setScanMsg('Memulakan imbasan waran...');
    setLastRawText('');

    try {
      const rawText = await extractTextFromFile(file, rotationMode, (msg, pct) => {
        setScanMsg(msg);
        setScanPct(pct);
      });
      setLastRawText(rawText);
      const parsed = parseWarrantText(rawText);

      const foundFields: string[] = [];
      if (parsed.nombor) foundFields.push('No. Waran');
      if (parsed.nama) foundFields.push('Nama');
      if (parsed.noKp) foundFields.push('No. KP');
      if (parsed.noKes) foundFields.push('No. Kes');
      if (parsed.mahkamah) foundFields.push('Mahkamah');
      if (parsed.kesalahan) foundFields.push('Kesalahan');
      if (parsed.tarikhMasuk) foundFields.push('Tarikh Dikeluarkan');
      if (parsed.hukumanY || parsed.hukumanM || parsed.hukumanD) foundFields.push('Hukuman');
      if (parsed.dendaRM || parsed.dendaM || parsed.dendaY) foundFields.push('Denda');

      if (addAsAdditional) {
        const newWarrant: AdditionalWarrant = {
          id: `scan-${Date.now()}`,
          noKes: parsed.noKes || '',
          mahkamah: parsed.mahkamah || state.mahkamah,
          kesalahan: parsed.kesalahan || '',
          tarikhMula: parsed.tarikhMula || parsed.tarikhHukum || state.tarikhMula,
          mode: 'consecutive',
          hukumanY: parsed.hukumanY || 0,
          hukumanM: parsed.hukumanM || 0,
          hukumanD: parsed.hukumanD || 0,
          dendaRM: parsed.dendaRM || '',
          dendaY: parsed.dendaY || 0,
          dendaM: parsed.dendaM || 0,
          dendaD: parsed.dendaD || 0,
          kiraRemitanDenda: true,
        };
        onChange({
          ...state,
          nama: state.nama || parsed.nama || '',
          namaBapa: state.namaBapa || parsed.namaBapa || '',
          noKp: state.noKp || parsed.noKp || '',
          additionalWarrants: [...state.additionalWarrants, newWarrant],
        });
        onToast(
          `Waran tambahan berjaya ditambah (${foundFields.length} medan dikesan).`,
          'success'
        );
      } else {
        const todayIso = getTodayISO();
        const nextTarikhMasuk =
          parsed.tarikhMasuk || parsed.tarikhHukum || todayIso;
        const nextTarikhHukum =
          parsed.tarikhHukum || parsed.tarikhMasuk || todayIso;
        const nextTarikhMula =
          parsed.tarikhMula || parsed.tarikhHukum || parsed.tarikhMasuk || todayIso;

        onChange({
          ...state,
          nombor: parsed.nombor ?? '',
          nama: parsed.nama ?? '',
          namaBapa: parsed.namaBapa ?? '',
          noKp: parsed.noKp ?? '',
          noKes: parsed.noKes ?? '',
          mahkamah: parsed.mahkamah ?? '',
          kesalahan: parsed.kesalahan ?? '',
          tarikhHukum: nextTarikhHukum,
          tarikhMula: nextTarikhMula,
          asasMulaHukuman: parsed.asasMulaHukuman ?? '',
          tarikhMasuk: nextTarikhMasuk,
          tarikhCetak: nextTarikhMasuk,
          tarikhSemakan: todayIso,
          pindahDari: '',
          hukumanY: parsed.hukumanY ?? 0,
          hukumanM: parsed.hukumanM ?? 0,
          hukumanD: parsed.hukumanD ?? 0,
          dendaRM: parsed.dendaRM ?? '',
          dendaY: parsed.dendaY ?? 0,
          dendaM: parsed.dendaM ?? 0,
          dendaD: parsed.dendaD ?? 0,
          kiraRemitanDenda: true,
          catatanPengawasan: parsed.catatanPengawasan ?? '',
          additionalWarrants: [],
          pelucutanY: 0,
          pelucutanM: 0,
          pelucutanD: 0,
          pelucutanKes: '',
          catatanTambahan: '',
        });
        onToast(
          foundFields.length > 0
            ? `Imbasan berjaya: ${foundFields.join(', ')}.`
            : 'Imbasan selesai. Sila semak teks mentah jika medan perlu dilaras.',
          foundFields.length > 0 ? 'success' : 'warning'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengimbas fail waran.';
      setScanMsg(msg);
      onToast(msg, 'error');
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const addAdditionalWarrant = () => {
    const newW: AdditionalWarrant = {
      id: `w-${Date.now()}`,
      noKes: '',
      mahkamah: state.mahkamah,
      kesalahan: '',
      tarikhMula: state.tarikhMula,
      mode: 'consecutive',
      hukumanY: 0,
      hukumanM: 6,
      hukumanD: 0,
      dendaRM: '',
      dendaY: 0,
      dendaM: 0,
      dendaD: 0,
      kiraRemitanDenda: true,
    };
    updateField('additionalWarrants', [...state.additionalWarrants, newW]);
    onToast('Waran tambahan ditambah.', 'info');
  };

  const updateAdditionalWarrant = (
    id: string,
    patch: Partial<AdditionalWarrant>
  ) => {
    updateField(
      'additionalWarrants',
      state.additionalWarrants.map((w) => (w.id === id ? { ...w, ...patch } : w))
    );
  };

  const removeAdditionalWarrant = (id: string) => {
    updateField(
      'additionalWarrants',
      state.additionalWarrants.filter((w) => w.id !== id)
    );
    onToast('Waran tambahan dipadam.', 'info');
  };

  const handleSortWarrants = () => {
    if (state.additionalWarrants.length === 0) {
      onToast('Tiada waran tambahan untuk disusun.', 'info');
      return;
    }
    const sorted = sortWarrantsByStartDate(state);
    onChange(sorted);
    onToast('Semua waran disusun mengikut tarikh mula terawal.', 'success');
  };

  return (
    <div className="panel-scroll no-print flex h-full w-full flex-col gap-3.5 overflow-y-auto bg-[#eef2f6] p-4 lg:w-[460px] lg:shrink-0 lg:border-r lg:border-slate-300/80 xl:w-[495px]">
      {/* 1. Preset Ujian Pantas */}
      <SectionCard
        title="Preset Ujian Pantas"
        subtitle="Klik untuk memuatkan contoh waran rasmi Mahkamah 131"
      >
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onLoadPreset(preset.id)}
              className="flex flex-col items-start rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition-colors hover:border-[#c59b27] hover:bg-[#fcf7e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c59b27]"
            >
              <span className="text-[12px] font-bold text-[#0f2544]">
                {preset.label}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[10.5px] text-slate-500">
                {preset.sublabel}
              </span>
            </button>
          ))}
        </div>
      </SectionCard>

      {/* 2. Imbasan Waran Pintar (PDF & Imej OCR) */}
      <SectionCard
        title="Imbasan Waran Pintar (PDF / OCR)"
        subtitle="Format Waran Mempenjarakan Mahkamah 131 (Pin. 2/87)"
      >
        <div className="flex flex-col gap-2.5">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#0f2544]/35 bg-[#f7f9fc] px-3 py-4 text-center"
          >
            <ScanText className="mb-1.5 h-6 w-6 text-[#0f2544]" />
            <p className="text-[12px] font-medium text-slate-700">
              Seret fail PDF digital atau imej waran (JPG/PNG)
            </p>
            <p className="mt-0.5 text-[10.5px] text-slate-500">
              Menyokong PDF.js &amp; Tesseract.js (eng+msa)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#0f2544] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#17345e] disabled:opacity-60 whitespace-nowrap"
            >
              <FileUp className="h-3.5 w-3.5" />
              {isScanning ? 'Sedang Mengimbas...' : 'Pilih Fail Waran'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <label className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={addAsAdditional}
                onChange={(e) => setAddAsAdditional(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0f2544] focus:ring-[#0f2544]"
              />
              <span>Tambah hasil imbasan sebagai waran tambahan (satu nama, banyak kes)</span>
            </label>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600">
              Putaran imbasan OCR:
            </span>
            <select
              value={String(rotationMode)}
              onChange={(e) => {
                const v = e.target.value;
                setRotationMode(v === 'auto' ? 'auto' : (Number(v) as 0 | 90 | 270));
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11.5px] text-slate-800"
            >
              <option value="auto">Auto (0° / 90° / 270°)</option>
              <option value="0">0° (Tegak)</option>
              <option value="90">90° (Kanan)</option>
              <option value="270">270° (Kiri)</option>
            </select>
          </div>

          {isScanning && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-700">
                <span>{scanMsg}</span>
                <span className="tabular-nums">{scanPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-[#c59b27] transition-all duration-200"
                  style={{ width: `${scanPct}%` }}
                />
              </div>
            </div>
          )}

          {lastRawText && (
            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="flex items-center gap-1 text-[11.5px] font-semibold text-[#0f2544] hover:underline"
              >
                {showRawText ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                {showRawText ? 'Sembunyikan teks mentah OCR' : 'Lihat teks mentah hasil imbasan'}
              </button>
              {showRawText && (
                <pre className="mt-1.5 max-h-36 overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[10.5px] text-slate-700">
                  {lastRawText}
                </pre>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* 3. Tetapan Nota / Remark Automatik */}
      <SectionCard
        title="Tetapan Nota / Remark (Atas Muka Surat 1)"
        subtitle="Dipaparkan automatik apabila Tarikh Semakan melepasi EPD atau LPD"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Tarikh Semakan</label>
            <input
              type="date"
              value={state.tarikhSemakan}
              onChange={(e) => updateField('tarikhSemakan', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Mod Nota / Remark</label>
            <select
              value={state.noteMode}
              onChange={(e) => updateField('noteMode', e.target.value as NoteMode)}
              className={inputCls}
            >
              <option value="auto">Auto (Tamat ikut EPD)</option>
              <option value="cukup_tempoh">Cukup Tempoh (EPD)</option>
              <option value="bebas_lpd">Bebas (Tamat LPD)</option>
              <option value="bebas_parol">Bebas Parol</option>
              <option value="bebas_pbsl">Bebas PBSL</option>
              <option value="tiada">Tiada Nota</option>
            </select>
          </div>
        </div>
        <div className="mt-2.5">
          <label className={labelCls}>Catatan Tambahan (Opsyenal)</label>
          <input
            type="text"
            placeholder="Catatan tambahan (jika ada)"
            value={state.catatanTambahan}
            onChange={(e) => updateField('catatanTambahan', e.target.value)}
            className={inputCls}
          />
        </div>
      </SectionCard>

      {/* 4. Maklumat Banduan & Waran Utama */}
      <SectionCard title="Maklumat Banduan & Waran Utama">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>NOMBOR / SMPP</label>
            <input
              type="text"
              placeholder="PPP/2026/0001"
              value={state.nombor}
              onChange={(e) => updateField('nombor', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>No. Kad Pengenalan</label>
            <input
              type="text"
              placeholder="851001095001"
              value={state.noKp}
              onChange={(e) => updateField('noKp', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Nama Banduan</label>
            <input
              type="text"
              placeholder="MOHD IKRAM BIN ZAKARIA"
              value={state.nama}
              onChange={(e) => updateField('nama', e.target.value)}
              className={`${inputCls} uppercase`}
            />
          </div>
          <div>
            <label className={labelCls}>Nama Bapa</label>
            <input
              type="text"
              placeholder="ZAKARIA"
              value={state.namaBapa}
              onChange={(e) => updateField('namaBapa', e.target.value)}
              className={`${inputCls} uppercase`}
            />
          </div>
          <div>
            <label className={labelCls}>No. Kes (Waran Utama)</label>
            <input
              type="text"
              placeholder="PA-83RS-275-11/2026"
              value={state.noKes}
              onChange={(e) => updateField('noKes', e.target.value)}
              className={`${inputCls} uppercase`}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Jenis &amp; Lokasi Mahkamah</label>
            <input
              type="text"
              list="mahkamah-list"
              placeholder="Mahkamah Majistret Pulau Pinang"
              value={state.mahkamah}
              onChange={(e) => updateField('mahkamah', e.target.value)}
              className={inputCls}
            />
            <datalist id="mahkamah-list">
              <option value="Mahkamah Majistret Pulau Pinang (Georgetown)" />
              <option value="Mahkamah Majistret Jawi" />
              <option value="Mahkamah Majistret Bukit Mertajam" />
              <option value="Mahkamah Majistret Balik Pulau" />
              <option value="Mahkamah Sesyen Pulau Pinang (Georgetown)" />
              <option value="Mahkamah Sesyen Butterworth" />
              <option value="Mahkamah Tinggi Pulau Pinang" />
              <option value="Mahkamah Rayuan" />
              <option value="Mahkamah Persekutuan" />
              <option value="Mahkamah Syariah Pulau Pinang" />
              <option value="Mahkamah Tentera" />
            </datalist>
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Seksyen Kesalahan</label>
            <textarea
              rows={2}
              placeholder="Seksyen 379 Kanun Keseksaan / Seksyen 15(1)(a) Akta Dadah Berbahaya 1952"
              value={state.kesalahan}
              onChange={(e) => updateField('kesalahan', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tarikh Hukum (Ikut Dalam Waran)</label>
            <input
              type="date"
              value={state.tarikhHukum}
              onChange={(e) => updateField('tarikhHukum', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tarikh Masuk (Waran Dikeluarkan)</label>
            <input
              type="date"
              value={state.tarikhMasuk}
              onChange={(e) => updateField('tarikhMasuk', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tarikh Mula Jalani Hukuman</label>
            <input
              type="date"
              value={state.tarikhMula}
              onChange={(e) => updateField('tarikhMula', e.target.value)}
              className={`${inputCls} border-[#0f2544]/40 font-semibold`}
            />
          </div>
          <div>
            <label className={labelCls}>Tarikh Cetakan Dokumen</label>
            <input
              type="date"
              value={state.tarikhCetak}
              onChange={(e) => updateField('tarikhCetak', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Pindah Dari</label>
            <input
              type="text"
              placeholder="Contoh: Lokap IPD Timur Laut / Mahkamah Majistret Georgetown"
              value={state.pindahDari}
              onChange={(e) => updateField('pindahDari', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Asas / Keterangan Mula Hukuman</label>
            <input
              type="text"
              placeholder="Contoh: Dari Tarikh Tangkap 08.03.2026"
              value={state.asasMulaHukuman}
              onChange={(e) => updateField('asasMulaHukuman', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Pengawasan AADK / Catatan Hukuman</label>
            <input
              type="text"
              placeholder="Contoh: 2 Tahun Pengawasan AADK"
              value={state.catatanPengawasan}
              onChange={(e) => updateField('catatanPengawasan', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
      </SectionCard>

      {/* 5. Tempoh Hukuman, Denda Gagal Bayar & Remitan */}
      <SectionCard
        title="Pengiraan Hukuman & Remitan"
        subtitle="Pengiraan 1/3 kalendar — Akta Penjara 1995 (Seksyen 44)"
      >
        <div className="flex flex-col gap-3">
          {/* Tempoh Penjara Utama */}
          <div>
            <span className={labelCls}>Hukuman Penjara Utama</span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.hukumanY}
                  onChange={(e) => updateField('hukumanY', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Tahun
                </span>
              </div>
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.hukumanM}
                  onChange={(e) => updateField('hukumanM', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Bulan
                </span>
              </div>
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.hukumanD}
                  onChange={(e) => updateField('hukumanD', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Hari
                </span>
              </div>
            </div>
          </div>

          {/* Denda Gagal Bayar */}
          <div className="border-t border-slate-100 pt-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-slate-700">
                Denda Gagal Bayar (Waran Utama)
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-500">RM</span>
                <input
                  type="text"
                  placeholder="3,000.00"
                  value={state.dendaRM}
                  onChange={(e) => updateField('dendaRM', e.target.value)}
                  className="w-24 rounded border border-slate-300 px-2 py-0.5 text-right text-[12px] tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.dendaY}
                  onChange={(e) => updateField('dendaY', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Tahun
                </span>
              </div>
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.dendaM}
                  onChange={(e) => updateField('dendaM', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Bulan
                </span>
              </div>
              <div>
                <input
                  type="number"
                  min={0}
                  value={state.dendaD}
                  onChange={(e) => updateField('dendaD', cleanNum(e.target.value))}
                  className={numInputCls}
                />
                <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
                  Hari
                </span>
              </div>
            </div>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11.5px] text-slate-700">
              <input
                type="checkbox"
                checked={state.kiraRemitanDenda}
                onChange={(e) => updateField('kiraRemitanDenda', e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0f2544] focus:ring-[#0f2544]"
              />
              <span>Kira Remitan 1/3 bagi Hukuman Denda Gagal Bayar</span>
            </label>
          </div>

          {/* Seksyen 44 Warning */}
          {calc.isSection44Excluded && (
            <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[11.5px] text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <strong className="font-bold">
                  Amaran Seksyen 44, Akta Penjara 1995:
                </strong>{' '}
                Jumlah hukuman tidak melebihi 1 bulan ({formatDurationWords(calc.totalDuration)}).
                Remitan ditetapkan secara automatik kepada <strong>00 | 00 | 00</strong>.
              </div>
            </div>
          )}

          {/* Quick statutory readout */}
          <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
            <div>
              <span className="block text-slate-500">Jumlah Hukuman</span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatDurationWords(calc.totalDuration)}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Remitan (1/3)</span>
              <span className="font-bold tabular-nums text-[#0f2544]">
                {formatDurationWords(calc.remissionDuration)}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Parol (1/2)</span>
              <span
                className={`font-bold tabular-nums ${
                  calc.parolEligible ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {calc.parolEligible
                  ? formatDurationWords(calc.parolDuration)
                  : 'Tidak Layak (<1 Thn)'}
              </span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 6. Multi-Waran / Banyak Kes (Satu Nama) */}
      <SectionCard
        title={`Multi-Waran / Banyak Kes (${state.additionalWarrants.length + 1})`}
        subtitle="Tambah waran berturut-turut atau serentak bagi nama yang sama"
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSortWarrants}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              title="Susun semua waran mengikut tarikh mula terawal"
            >
              <ArrowUpDown className="h-3 w-3" />
              Susun
            </button>
            <button
              type="button"
              onClick={addAdditionalWarrant}
              className="inline-flex items-center gap-1 rounded bg-[#0f2544] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#17345e] whitespace-nowrap"
            >
              <Plus className="h-3 w-3" />
              Tambah
            </button>
          </div>
        }
      >
        {state.additionalWarrants.length === 0 ? (
          <p className="py-2 text-center text-[11.5px] text-slate-500">
            Tiada waran tambahan. Klik <strong>Tambah</strong> atau tandakan kotak
            semak di bahagian imbasan waran.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {state.additionalWarrants.map((w, idx) => (
              <div
                key={w.id}
                className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-[#0f2544]">
                    Waran Tambahan #{idx + 2}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={w.mode}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          mode: e.target.value as WarrantMode,
                        })
                      }
                      className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-800"
                    >
                      <option value="consecutive">Berturut-turut</option>
                      <option value="concurrent">Serentak</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeAdditionalWarrant(w.id)}
                      className="rounded p-1 text-red-600 hover:bg-red-100"
                      title="Padam waran tambahan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>No. Kes</label>
                    <input
                      type="text"
                      value={w.noKes}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, { noKes: e.target.value })
                      }
                      className={`${inputCls} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tarikh Mula</label>
                    <input
                      type="date"
                      value={w.tarikhMula}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, { tarikhMula: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Mahkamah</label>
                    <input
                      type="text"
                      value={w.mahkamah}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, { mahkamah: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Kesalahan</label>
                    <input
                      type="text"
                      value={w.kesalahan}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, { kesalahan: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="mt-2">
                  <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Tempoh Penjara (Thn / Bln / Hari)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={w.hukumanY}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          hukumanY: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                      title="Tahun"
                    />
                    <input
                      type="number"
                      min={0}
                      value={w.hukumanM}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          hukumanM: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                      title="Bulan"
                    />
                    <input
                      type="number"
                      min={0}
                      value={w.hukumanD}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          hukumanD: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                      title="Hari"
                    />
                  </div>
                </div>

                <div className="mt-2 border-t border-slate-200/80 pt-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Denda Gagal Bayar (Thn / Bln / Hari)
                    </span>
                    <input
                      type="text"
                      placeholder="RM"
                      value={w.dendaRM}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, { dendaRM: e.target.value })
                      }
                      className="w-20 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right text-[11px] tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={w.dendaY}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          dendaY: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                    />
                    <input
                      type="number"
                      min={0}
                      value={w.dendaM}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          dendaM: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                    />
                    <input
                      type="number"
                      min={0}
                      value={w.dendaD}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          dendaD: cleanNum(e.target.value),
                        })
                      }
                      className={numInputCls}
                    />
                  </div>
                  <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
                    <input
                      type="checkbox"
                      checked={w.kiraRemitanDenda}
                      onChange={(e) =>
                        updateAdditionalWarrant(w.id, {
                          kiraRemitanDenda: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0f2544]"
                    />
                    <span>Kira Remitan 1/3 bagi denda ini</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 7. Pelucutan Remitan */}
      <SectionCard
        title="Pelucutan Remitan"
        subtitle="Ditambah ke atas EPD untuk menghasilkan Tarikh EPD Baru"
      >
        <div className="grid grid-cols-3 gap-2">
          <div>
            <input
              type="number"
              min={0}
              value={state.pelucutanY}
              onChange={(e) => updateField('pelucutanY', cleanNum(e.target.value))}
              className={numInputCls}
            />
            <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
              Tahun
            </span>
          </div>
          <div>
            <input
              type="number"
              min={0}
              value={state.pelucutanM}
              onChange={(e) => updateField('pelucutanM', cleanNum(e.target.value))}
              className={numInputCls}
            />
            <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
              Bulan
            </span>
          </div>
          <div>
            <input
              type="number"
              min={0}
              value={state.pelucutanD}
              onChange={(e) => updateField('pelucutanD', cleanNum(e.target.value))}
              className={numInputCls}
            />
            <span className="mt-0.5 block text-center text-[10.5px] text-slate-500">
              Hari
            </span>
          </div>
        </div>
        <div className="mt-2.5">
          <label className={labelCls}>No. Kes / Rujukan Tatatertib</label>
          <input
            type="text"
            placeholder="Contoh: TT/PPP/14/2026"
            value={state.pelucutanKes}
            onChange={(e) => updateField('pelucutanKes', e.target.value)}
            className={inputCls}
          />
        </div>
      </SectionCard>

      {/* 8. Nota Rujukan Undang-Undang */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowLegalNotes((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-[13px] font-bold text-[#0f2544] hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#c59b27]" />
            Nota Rujukan Undang-Undang (Akta Penjara 1995)
          </span>
          {showLegalNotes ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>
        {showLegalNotes && (
          <div className="space-y-2 border-t border-slate-100 px-4 py-3 text-[11.5px] leading-relaxed text-slate-600">
            <p>
              <strong className="text-slate-900">Seksyen 44, Akta Penjara 1995 (Akta 537):</strong>{' '}
              Remitan sebanyak <strong>1/3</strong> diberikan kepada banduan yang menjalani
              hukuman <strong>melebihi 1 bulan</strong> dan berkelakuan baik. Hukuman 1 bulan
              atau kurang tidak layak menerima remitan (00 | 00 | 00).
            </p>
            <p>
              <strong className="text-slate-900">Seksyen 46E &amp; 46F, Akta Penjara 1995:</strong>{' '}
              Banduan hanya layak dipertimbangkan untuk Perintah Parol selepas menjalani{' '}
              <strong>1/2 daripada hukuman asal</strong> (tanpa mengira remitan), tertakluk
              kepada tempoh hukuman <strong>sekurang-kurangnya 1 tahun (≥ 365 hari)</strong>.
            </p>
            <p>
              <strong className="text-slate-900">PBSL (Pelepasan Banduan Secara Lesen):</strong>{' '}
              Tarikh layak dikira pada <strong>1/3 daripada hukuman asal</strong>.
            </p>
            <p>
              <strong className="text-slate-900">Peraturan 25, Peraturan-Peraturan Penjara 2000:</strong>{' '}
              Semakan pengiraan hukuman dan remitan wajib disahkan oleh Pegawai Yang Menjaga.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};

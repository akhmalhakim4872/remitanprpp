import { onAuthStateChanged, type User } from 'firebase/auth';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  Info,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { OfficialDocumentPreview } from './components/OfficialDocumentPreview';
import { ProjectRecordsCard } from './components/ProjectRecordsCard';
import {
  auth,
  deleteRemitanRecord,
  listSavedRemitanRecords,
  sanitizeFormForFirestore,
  saveRemitanRecord,
  signInWithGoogle,
  signOutUser,
  type SavedRemitanRecord,
} from './firebase';
import type { FormState } from './types';
import { exportOfficialPdf } from './utils/pdfExporter';
import { createEmptyState, PRESETS } from './utils/presets';
import { calculateRemitan, formatDateSlash } from './utils/remitanCalc';

const DRAFT_STORAGE_KEY = 'ppp_remitan_draft_v1';

function loadInitialFormState(): FormState {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FormState>;
      if (parsed && typeof parsed === 'object') {
        return sanitizeFormForFirestore({ ...createEmptyState(), ...parsed });
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return PRESETS[0].data();
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export default function App() {
  // Restore auto-saved draft if available, otherwise start with Waran Denda preset
  const [formState, setFormState] = useState<FormState>(loadInitialFormState);
  const [zoom, setZoom] = useState<number>(0.78);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);

  // Firebase Auth & Firestore project records state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [savedRecords, setSavedRecords] = useState<SavedRemitanRecord[]>([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [isSavingRecord, setIsSavingRecord] = useState(false);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);

  const calc = useMemo(() => calculateRemitan(formState), [formState]);

  const showToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = ++toastSeq.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Automatically pick a comfortable A4 zoom based on viewport width
  useEffect(() => {
    const syncZoom = () => {
      const w = window.innerWidth;
      if (w >= 1600) setZoom(0.92);
      else if (w >= 1360) setZoom(0.8);
      else if (w >= 1100) setZoom(0.68);
      else if (w >= 768) setZoom(0.75);
      else setZoom(0.42);
    };
    syncZoom();
    window.addEventListener('resize', syncZoom);
    return () => window.removeEventListener('resize', syncZoom);
  }, []);

  // Auto-save working draft locally (debounced) so unsaved edits survive refresh
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formState));
      } catch {
        // Ignore quota errors
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [formState]);

  // Subscribe to Firebase Auth state and load user's saved records when authenticated
  const refreshRecordsForUser = useCallback(
    async (uid: string) => {
      setIsLoadingRecords(true);
      try {
        const list = await listSavedRemitanRecords(uid);
        setSavedRecords(list);
      } catch {
        showToast('Gagal memuatkan rekod awan. Sila cuba sebentar lagi.', 'error');
      } finally {
        setIsLoadingRecords(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void refreshRecordsForUser(nextUser.uid);
      } else {
        setSavedRecords([]);
        setActiveRecordId(null);
      }
    });
    return unsub;
  }, [refreshRecordsForUser]);

  const handleSignIn = async () => {
    try {
      const cred = await signInWithGoogle();
      showToast(`Log masuk berjaya: ${cred.user.email || 'Pengguna'}`, 'success');
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Log masuk dibatalkan atau gagal.';
      showToast(msg, 'error');
      return null;
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setActiveRecordId(null);
      showToast('Anda telah log keluar.', 'info');
    } catch {
      showToast('Gagal log keluar.', 'error');
    }
  };

  const handleSaveRecord = async (asNew = false) => {
    let targetUser = user;
    if (!targetUser) {
      targetUser = await handleSignIn();
      if (!targetUser) return;
    }
    setIsSavingRecord(true);
    try {
      const targetId = asNew ? null : activeRecordId;
      const result = await saveRemitanRecord(targetUser.uid, targetId, formState, calc);
      setActiveRecordId(result.id);
      await refreshRecordsForUser(targetUser.uid);
      showToast(
        result.mode === 'updated'
          ? `Rekod "${formState.nama}" berjaya dikemas kini di awan.`
          : `Rekod "${formState.nama}" berjaya disimpan ke awan.`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Gagal menyimpan rekod ke awan.';
      showToast(msg, 'error');
    } finally {
      setIsSavingRecord(false);
    }
  };

  const handleLoadRecord = (rec: SavedRemitanRecord) => {
    setFormState(sanitizeFormForFirestore({ ...createEmptyState(), ...rec.form }));
    setActiveRecordId(rec.id);
    showToast(`Rekod "${rec.nama}" dimuatkan.`, 'success');
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!user) return;
    try {
      await deleteRemitanRecord(recordId);
      if (activeRecordId === recordId) setActiveRecordId(null);
      await refreshRecordsForUser(user.uid);
      showToast('Rekod berjaya dipadam daripada awan.', 'info');
    } catch {
      showToast('Gagal memadam rekod.', 'error');
    }
  };

  const handleExportJson = () => {
    const payload = {
      app: 'Penjara Pulau Pinang — Sistem Pengiraan Remitan',
      version: 1,
      exportedAt: new Date().toISOString(),
      formState,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (formState.nama || 'BANDUAN')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .slice(0, 28);
    a.href = url;
    a.download = `DataProjek_${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Fail data projek DataProjek_${safeName}.json dimuat turun.`, 'success');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { formState?: Partial<FormState> } | Partial<FormState>;
      const rawForm =
        parsed && typeof parsed === 'object' && 'formState' in parsed && parsed.formState
          ? parsed.formState
          : (parsed as Partial<FormState>);
      if (!rawForm || typeof rawForm !== 'object') {
        throw new Error('Format fail JSON tidak sah.');
      }
      setFormState(sanitizeFormForFirestore({ ...createEmptyState(), ...rawForm }));
      setActiveRecordId(null);
      showToast(`Data projek dari "${file.name}" berjaya dimuatkan.`, 'success');
    } catch {
      showToast('Gagal membaca fail JSON. Pastikan format fail sah.', 'error');
    }
  };

  const handleLoadPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setFormState(found.data());
    setActiveRecordId(null);
    showToast(`Preset "${found.label}" dimuatkan.`, 'success');
  };

  const handleReset = () => {
    setFormState(createEmptyState());
    setActiveRecordId(null);
    showToast('Semua medan borang telah dikosongkan.', 'info');
  };

  const handleSavePdf = async () => {
    setIsExportingPdf(true);
    try {
      const filename = await exportOfficialPdf(formState, calc);
      showToast(`PDF berjaya dijana: ${filename}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menjana fail PDF.';
      showToast(msg, 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      showToast('Gunakan butang Simpan PDF jika cetakan pelayar disekat.', 'warning');
    }
  };

  const handleDownloadStandalone = () => {
    const link = document.createElement('a');
    link.href = '/remetan1_generator.html';
    link.download = 'remetan1_generator.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Memuat turun fail remetan1_generator.html...', 'success');
  };

  const bannerTheme =
    calc.statusKind === 'BEBAS'
      ? {
          wrap: 'border-red-300 bg-red-50 text-red-900',
          badge: 'bg-red-700 text-white',
          icon: <AlertTriangle className="h-4 w-4 shrink-0" />,
        }
      : calc.statusKind === 'CUKUP_TEMPOH'
        ? {
            wrap: 'border-amber-300 bg-amber-50 text-amber-950',
            badge: 'bg-amber-600 text-white',
            icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
          }
        : {
            wrap: 'border-[#0f2544]/20 bg-white text-[#0f2544]',
            badge: 'bg-[#0f2544] text-[#f8efd2]',
            icon: <Clock className="h-4 w-4 shrink-0" />,
          };

  return (
    <div className="print-root flex min-h-screen flex-col bg-[#eef2f6] lg:h-screen lg:overflow-hidden">
      {/* Top Corporate Header Bar */}
      <header className="no-print z-20 flex h-[60px] shrink-0 items-center justify-between gap-4 border-b-2 border-[#c59b27] bg-[#0f2544] px-4 text-white lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white p-0.5 shadow-sm ring-1 ring-[#c59b27]/70">
            <img
              src="/assets/aistudio/LOGO_PENJARA_d7d1a1c5.png"
              alt="Logo Jabatan Penjara Malaysia"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#17345e] ring-1 ring-[#c59b27]/80 shadow-sm">
            <img
              src="/assets/aistudio/logo_RO_9439e6d7.jpeg"
              alt="Logo Pejabat Pendaftar Penjara Pulau Pinang"
              className="h-full w-full scale-[1.32] object-cover object-center"
            />
          </div>
          <div className="flex min-w-0 flex-col pl-0.5 leading-tight">
            <span className="truncate whitespace-nowrap text-[14.5px] font-bold tracking-tight text-white lg:text-[15.5px]">
              Penjara Pulau Pinang
            </span>
            <span className="truncate whitespace-nowrap text-[10.5px] italic text-[#f8efd2]/90 lg:text-[11px]">
              Penjara Selamat, Berdaya Huni Dan Menginspirasikan Harapan
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={isSavingRecord}
            onClick={() => void handleSaveRecord(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/50 bg-emerald-700 px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-emerald-600 disabled:opacity-60 whitespace-nowrap shrink-0"
            title="Simpan rekod projek semasa ke awan (Firebase)"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isSavingRecord ? 'Menyimpan...' : 'Simpan Data'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadStandalone}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#c59b27]/60 bg-[#17345e] px-3 py-1.5 text-[12px] font-semibold text-[#f8efd2] transition-colors hover:bg-[#22477a] whitespace-nowrap shrink-0"
            title="Muat turun fail HTML tunggal remetan1_generator.html"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Muat Turun HTML</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
            title="Cetak terus melalui pelayar"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cetak</span>
          </button>

          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleSavePdf}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#c59b27] px-3.5 py-1.5 text-[12px] font-bold text-[#09172b] transition-colors hover:bg-[#d9b44a] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{isExportingPdf ? 'Menjana PDF...' : 'Simpan PDF (2 Muka A4)'}</span>
          </button>
        </div>
      </header>

      {/* Main 2-Panel Workspace */}
      <main className="print-root flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* LEFT PANEL: Controls & Smart OCR */}
        <ControlPanel
          state={formState}
          calc={calc}
          onChange={setFormState}
          onLoadPreset={handleLoadPreset}
          onToast={showToast}
          projectSlot={
            <ProjectRecordsCard
              user={user}
              authReady={authReady}
              records={savedRecords}
              isLoadingRecords={isLoadingRecords}
              isSaving={isSavingRecord}
              activeRecordId={activeRecordId}
              currentState={formState}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onSaveCurrent={(asNew) => void handleSaveRecord(asNew)}
              onRefreshRecords={() => {
                if (user) void refreshRecordsForUser(user.uid);
              }}
              onLoadRecord={handleLoadRecord}
              onDeleteRecord={(id) => void handleDeleteRecord(id)}
              onExportJson={handleExportJson}
              onImportJson={(f) => void handleImportJson(f)}
            />
          }
        />

        {/* RIGHT PANEL: Real-time Status Banner + Live 2-Page A4 Preview */}
        <div className="print-root flex min-h-0 flex-1 flex-col overflow-hidden bg-[#dfe5ed]">
          {/* Status Banner & Zoom Bar */}
          <div className="no-print shrink-0 border-b border-slate-300/80 bg-[#f6f8fb] px-4 py-3 lg:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Real-time status readout */}
              <div
                className={`flex flex-1 flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border px-3 py-2 ${bannerTheme.wrap}`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase whitespace-nowrap ${bannerTheme.badge}`}
                >
                  {bannerTheme.icon}
                  {calc.statusLabel}
                </span>
                <span className="text-[12.5px] font-medium">
                  {calc.statusDetail}
                </span>
              </div>

              {/* Zoom selector */}
              <div className="flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white p-0.5 text-[11.5px] font-semibold">
                {[
                  { label: '70%', value: 0.7 },
                  { label: '80%', value: 0.8 },
                  { label: '92%', value: 0.92 },
                  { label: '100%', value: 1 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setZoom(opt.value)}
                    className={`rounded px-2 py-1 tabular-nums transition-colors ${
                      Math.abs(zoom - opt.value) < 0.03
                        ? 'bg-[#0f2544] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Key date strip (unboxed clean metadata with tabular figures) */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-slate-600">
              <span>
                EPD:{' '}
                <strong
                  className={`tabular-nums ${
                    calc.statusKind === 'BEBAS' ? 'text-red-700' : 'text-[#0f2544]'
                  }`}
                >
                  {formatDateSlash(calc.effectiveEpdDate) || '—'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                LPD:{' '}
                <strong className="tabular-nums text-[#0f2544]">
                  {formatDateSlash(calc.lpdDate) || '—'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                Parol:{' '}
                <strong className="tabular-nums text-[#0f2544]">
                  {calc.parolEligible
                    ? formatDateSlash(calc.parolDate)
                    : 'Tidak Layak (< 1 Thn)'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                PBSL:{' '}
                <strong className="tabular-nums text-[#0f2544]">
                  {formatDateSlash(calc.pbslDate) || '—'}
                </strong>
              </span>
              {calc.isSection44Excluded && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-bold text-red-700">
                    Seksyen 44: Remitan = 0
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Scrollable A4 Preview Canvas */}
          <div className="panel-scroll print-root flex-1 overflow-auto p-4 lg:p-7">
            <div
              className="print-root mx-auto flex justify-center"
              style={{
                minHeight: `calc(${297 * 2}mm * ${zoom} + 48px)`,
              }}
            >
              <div
                className="print-scale-box"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top center',
                  width: '210mm',
                }}
              >
                <OfficialDocumentPreview state={formState} calc={calc} />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Toast Notification Stack (No alert()) */}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => {
          const style =
            t.tone === 'success'
              ? 'border-emerald-300 bg-[#0f2544] text-white'
              : t.tone === 'error'
                ? 'border-red-300 bg-red-800 text-white'
                : t.tone === 'warning'
                  ? 'border-amber-300 bg-amber-800 text-white'
                  : 'border-[#c59b27]/50 bg-[#0f2544] text-white';

          const Icon =
            t.tone === 'success'
              ? CheckCircle2
              : t.tone === 'error' || t.tone === 'warning'
                ? AlertTriangle
                : Info;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium shadow-lg ${style}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b44a]" />
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="opacity-70 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

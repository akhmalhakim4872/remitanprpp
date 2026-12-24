import React, { useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  Download,
  FolderOpen,
  LogIn,
  LogOut,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SavedRemitanRecord } from '../firebase';
import type { FormState } from '../types';

interface ProjectRecordsCardProps {
  user: User | null;
  authReady: boolean;
  records: SavedRemitanRecord[];
  isLoadingRecords: boolean;
  isSaving: boolean;
  activeRecordId: string | null;
  currentState: FormState;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveCurrent: (asNew?: boolean) => void;
  onRefreshRecords: () => void;
  onLoadRecord: (rec: SavedRemitanRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export const ProjectRecordsCard: React.FC<ProjectRecordsCardProps> = ({
  user,
  authReady,
  records,
  isLoadingRecords,
  isSaving,
  activeRecordId,
  currentState,
  onSignIn,
  onSignOut,
  onSaveCurrent,
  onRefreshRecords,
  onLoadRecord,
  onDeleteRecord,
  onExportJson,
  onImportJson,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) ||
        r.nombor.toLowerCase().includes(q) ||
        r.noKes.toLowerCase().includes(q)
    );
  }, [records, searchTerm]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === activeRecordId) || null,
    [records, activeRecordId]
  );

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <div className="flex items-center gap-1.5">
            <Cloud className="h-4 w-4 text-[#0f2544]" />
            <h2 className="text-[13.5px] font-bold text-[#0f2544]">
              Simpanan Data Projek
            </h2>
          </div>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            Draf semasa disimpan automatik; simpan rekod ke awan atau fail JSON.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            title={`Log keluar (${user.email || 'Akaun'})`}
          >
            <LogOut className="h-3 w-3" />
            <span>Log Keluar</span>
          </button>
        )}
      </div>

      {/* Cloud Storage Section */}
      {!authReady ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-500">
          Menyemak sambungan akaun...
        </div>
      ) : !user ? (
        <div className="rounded-md border border-[#0f2544]/15 bg-[#f7f9fc] p-3">
          <p className="mb-2.5 text-[12px] leading-relaxed text-slate-700">
            Log masuk dengan akaun Google untuk menyimpan dan mencapai rekod banduan anda secara kekal merentas sesi.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0f2544] px-3 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-[#17345e]"
          >
            <LogIn className="h-3.5 w-3.5 text-[#d9b44a]" />
            <span>Log Masuk Google (Simpan ke Awan)</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Account indicator + Active Record badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
            <span className="truncate font-medium text-slate-700">
              Akaun: <strong className="text-[#0f2544]">{user.email}</strong>
            </span>
            {activeRecord ? (
              <span className="rounded bg-[#c59b27]/20 px-1.5 py-0.5 font-semibold text-[#7a5d07]">
                Aktif: {activeRecord.nama}
              </span>
            ) : (
              <span className="text-slate-500">Rekod baharu</span>
            )}
          </div>

          {/* Save Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isSaving || !currentState.nama.trim()}
              onClick={() => onSaveCurrent(false)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#0f2544] px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-[#17345e] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-[#d9b44a]" />
              <span>
                {isSaving
                  ? 'Menyimpan...'
                  : activeRecord
                    ? 'Kemas Kini Rekod'
                    : 'Simpan Rekod ke Awan'}
              </span>
            </button>
            {activeRecord && (
              <button
                type="button"
                disabled={isSaving || !currentState.nama.trim()}
                onClick={() => onSaveCurrent(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[#0f2544]/25 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0f2544] hover:bg-slate-50 disabled:opacity-50"
                title="Simpan salinan sebagai rekod baharu"
              >
                Simpan Baharu
              </button>
            )}
            <button
              type="button"
              disabled={isLoadingRecords}
              onClick={onRefreshRecords}
              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title="Muat semula senarai rekod"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingRecords ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Search & Saved List */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Cari rekod tersimpan (${records.length})...`}
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-[12px] text-slate-800 placeholder:text-slate-400 focus:border-[#0f2544] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
            {isLoadingRecords ? (
              <div className="py-3 text-center text-[11.5px] text-slate-500">
                Memuatkan rekod tersimpan...
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 py-3 text-center text-[11.5px] text-slate-500">
                {records.length === 0
                  ? 'Belum ada rekod disimpan di awan.'
                  : 'Tiada rekod sepadan dengan carian.'}
              </div>
            ) : (
              filteredRecords.map((rec) => {
                const isActive = rec.id === activeRecordId;
                const statusBadge =
                  rec.statusKind === 'BEBAS'
                    ? 'bg-red-100 text-red-700 border-red-200'
                    : rec.statusKind === 'CUKUP_TEMPOH'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-[#0f2544] border-slate-200';

                return (
                  <div
                    key={rec.id}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-[11.5px] transition-colors ${
                      isActive
                        ? 'border-[#0f2544] bg-[#0f2544]/5'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-[#0f2544]">
                          {rec.nama}
                        </span>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.2 text-[9.5px] font-bold uppercase ${statusBadge}`}
                        >
                          {rec.statusKind === 'BEBAS'
                            ? 'BEBAS'
                            : rec.statusKind === 'CUKUP_TEMPOH'
                              ? 'LAYAK EPD'
                              : 'AKTIF'}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] text-slate-500">
                        {rec.nombor || 'Tiada SMPP'} · {rec.noKes || 'Tiada No. Kes'} · EPD:{' '}
                        {rec.epdStr || '—'}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onLoadRecord(rec);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#0f2544]/25 bg-white px-2 py-1 text-[11px] font-semibold text-[#0f2544] hover:bg-[#0f2544] hover:text-white"
                      >
                        <FolderOpen className="h-3 w-3" />
                        Muat
                      </button>

                      {confirmDeleteId === rec.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteRecord(rec.id);
                          }}
                          className="rounded bg-red-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-800"
                        >
                          Sahkan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                          title="Padam rekod"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Offline JSON Backup / Restore */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span className="text-[11px] font-medium text-slate-500">
          Sandaran fail tempatan (.json):
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3 w-3" />
            Eksport
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </section>
  );
};

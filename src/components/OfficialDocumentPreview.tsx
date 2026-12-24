import React from 'react';
import type { CalculationResult, FormState, SlipRow } from '../types';
import { formatDateOfficial, formatDateSlash } from '../utils/remitanCalc';

interface OfficialDocumentPreviewProps {
  state: FormState;
  calc: CalculationResult;
}

const DOTTED_ROW_HEIGHT_PX = 24;

function DottedTextBlock({
  label,
  value,
  lines,
}: {
  label: string;
  value: string;
  lines: number;
}) {
  const minHeight = lines * DOTTED_ROW_HEIGHT_PX;
  const fullText = value || '';

  return (
    <div className="relative text-[11.5pt] leading-[24px] text-black">
      <div
        className="w-full"
        style={{
          minHeight: `${minHeight}px`,
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 21px, transparent 21px, transparent 24px)',
        }}
      >
        {/* Draw fixed dotted ruled lines beneath text */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col justify-start"
        >
          {Array.from({ length: lines }).map((_, idx) => (
            <div
              key={idx}
              className="w-full"
              style={{
                height: `${DOTTED_ROW_HEIGHT_PX}px`,
                borderBottom: '1.25px dotted #000',
              }}
            />
          ))}
        </div>

        {/* Actual text flowing naturally across the dotted lines */}
        <div className="relative z-10 break-words whitespace-pre-wrap leading-[24px]">
          <span className="bg-white pr-1 font-normal">{label} :</span>
          <span className="font-bold uppercase tracking-[0.01em]">{fullText}</span>
        </div>
      </div>
    </div>
  );
}

function DottedSingleField({
  label,
  value,
  multilineLabel,
  valueClassName,
}: {
  label: string;
  value: string;
  multilineLabel?: string[];
  valueClassName?: string;
}) {
  return (
    <div className="flex items-end gap-1 text-[11.5pt] leading-[1.3] text-black">
      <span className="shrink-0 whitespace-nowrap font-normal">
        {multilineLabel ? (
          <span className="inline-flex flex-col leading-[1.2]">
            {multilineLabel.map((line, i) => (
              <span key={i}>
                {line}
                {i === multilineLabel.length - 1 ? ' :' : ''}
              </span>
            ))}
          </span>
        ) : (
          `${label} :`
        )}
      </span>
      <span
        className={`min-w-0 flex-1 break-words pb-[1px] pl-1 font-bold uppercase tracking-[0.01em] ${valueClassName || ''}`}
        style={{ borderBottom: '1.25px dotted #000', minHeight: '1.3em' }}
      >
        {value}
      </span>
    </div>
  );
}

function UniformSlipTable({
  title,
  headerLabel,
  rows,
  compact = false,
}: {
  title?: string;
  headerLabel: string;
  rows: SlipRow[];
  compact?: boolean;
}) {
  const cellPad = compact ? 'py-[2.2px] px-[5px]' : 'py-[2.6px] px-[5.5px]';
  const rowText = compact ? 'text-[8.5pt]' : 'text-[8.75pt]';

  return (
    <table className="w-full border-collapse border border-black font-slip text-black">
      {title && (
        <thead>
          <tr>
            <th
              colSpan={5}
              className="border border-black px-2 py-[3.2px] text-center text-[9pt] font-bold uppercase tracking-[0.02em]"
            >
              {title}
            </th>
          </tr>
        </thead>
      )}
      <thead>
        <tr>
          <th className="w-[9mm] border border-black py-[2.8px] text-center text-[8.5pt] font-bold">
            &nbsp;
          </th>
          <th className="w-[15mm] border border-black py-[2.8px] text-center text-[8.5pt] font-bold">
            Hari
          </th>
          <th className="w-[15mm] border border-black py-[2.8px] text-center text-[8.5pt] font-bold">
            Bln
          </th>
          <th className="w-[18mm] border border-black py-[2.8px] text-center text-[8.5pt] font-bold">
            Thn
          </th>
          <th className="border border-black px-2 py-[2.8px] text-center text-[8.8pt] font-bold uppercase tracking-[0.02em]">
            {headerLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, idx) => (
          <tr
            key={idx}
            className={`${
              row.dangerHighlight
                ? 'bg-red-50 text-red-700'
                : row.highlight
                  ? 'bg-[#f2f2f2]'
                  : 'bg-white'
            } ${rowText}`}
          >
            <td
              className={`border border-black ${cellPad} text-center font-bold tabular-nums`}
            >
              {row.symbol || '\u00A0'}
            </td>
            <td
              className={`border border-black ${cellPad} text-center tabular-nums ${
                row.bold ? 'font-bold' : ''
              } ${row.underlineValue ? 'underline decoration-black underline-offset-2' : ''}`}
            >
              {row.hari}
            </td>
            <td
              className={`border border-black ${cellPad} text-center tabular-nums ${
                row.bold ? 'font-bold' : ''
              } ${row.underlineValue ? 'underline decoration-black underline-offset-2' : ''}`}
            >
              {row.bln}
            </td>
            <td
              className={`border border-black ${cellPad} text-center tabular-nums ${
                row.bold ? 'font-bold' : ''
              } ${row.underlineValue ? 'underline decoration-black underline-offset-2' : ''}`}
            >
              {row.thn}
            </td>
            <td className={`border border-black ${cellPad} leading-tight`}>
              <span className={row.bold ? 'font-bold' : 'font-normal'}>
                {row.label}
              </span>
              {row.sublabel && (
                <span
                  className={`mt-[1px] block text-[7.8pt] font-normal ${
                    row.dangerHighlight ? 'text-red-700/90' : 'text-black/85'
                  }`}
                >
                  {row.sublabel}
                </span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const OfficialDocumentPreview: React.FC<OfficialDocumentPreviewProps> = ({
  state,
  calc,
}) => {
  const effectiveEpdText = formatDateSlash(calc.effectiveEpdDate);
  const lpdText = formatDateSlash(calc.lpdDate);
  const tarikhHukumText = formatDateOfficial(state.tarikhHukum);
  const tarikhMasukText = formatDateOfficial(state.tarikhMasuk);
  const tarikhCetakText = formatDateOfficial(state.tarikhCetak);

  const remarkBorderClass =
    calc.remark.tone === 'danger'
      ? 'border-[2px] border-red-700 bg-red-50 text-red-700'
      : calc.remark.tone === 'warning'
        ? 'border-[1.75px] border-amber-600 bg-amber-50 text-amber-950'
        : 'border border-black bg-white text-black';

  return (
    <div className="print-zoom-wrapper flex flex-col items-center gap-7">
      {/* ======================= MUKA SURAT 1 ======================= */}
      <section
        className="a4-sheet font-official flex flex-col justify-between px-[12mm] pb-[14mm] pt-[10mm]"
        aria-label="Muka Surat 1 — Salinan Surat Kuasa"
      >
        <div>
          {/* Top Nota / Remark box (always printed cleanly at the very top when active) */}
          {calc.remark.show && (
            <div
              className={`mb-[5mm] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-[3.5mm] py-[1.8mm] text-center font-slip ${remarkBorderClass}`}
            >
              <span className="text-[9.5pt] font-bold uppercase tracking-[0.03em]">
                {calc.remark.title}
              </span>
              {calc.remark.subtitle && (
                <span className="text-[8.5pt] font-semibold">
                  · {calc.remark.subtitle}
                </span>
              )}
              {calc.remark.extraNote && (
                <span className="text-[8.25pt] italic">
                  · {calc.remark.extraNote}
                </span>
              )}
            </div>
          )}

          {/* Plain centered (PPT 168) without any dotted line */}
          <div className="mb-[5mm] text-center text-[12pt] font-normal tracking-[0.02em] text-black">
            (PPT 168)
          </div>

          {/* Strict 2-column layout: LEFT 50% ONLY, RIGHT 50% COMPLETELY BLANK */}
          <div className="grid grid-cols-2">
            {/* LEFT 50% */}
            <div className="flex flex-col pr-[6mm]">
              <div className="mb-[1.5mm] text-[13.5pt] font-normal uppercase underline decoration-black decoration-[1.25px] underline-offset-[3px]">
                SALINAN SURAT KUASA
              </div>
              <div className="mb-[5mm] text-[11.5pt] font-normal uppercase tracking-[0.02em]">
                PENJARA PULAU PINANG
              </div>

              <div className="flex flex-col gap-[2.8mm]">
                <DottedSingleField label="NOMBOR" value={state.nombor} />
                <DottedSingleField label="Nama" value={state.nama} />
                <DottedSingleField label="Nama Bapa" value={state.namaBapa} />
                <DottedSingleField
                  label="Mahkamah"
                  value={calc.combinedCourts || state.mahkamah}
                />

                <div className="pt-[0.5mm]">
                  <DottedTextBlock
                    label="Kesalahan"
                    value={calc.combinedOffences || state.kesalahan}
                    lines={5}
                  />
                </div>

                <div className="pt-[0.5mm]">
                  <DottedTextBlock
                    label="Hukuman"
                    value={calc.combinedSentenceSummary}
                    lines={5}
                  />
                </div>

                <div className="pt-[1.5mm]">
                  <DottedSingleField label="Tarikh Hukum" value={tarikhHukumText} />
                </div>
                <DottedSingleField label="Tarikh Masuk" value={tarikhMasukText} />

                <div className="pt-[1mm]">
                  <DottedSingleField
                    label="Tarikh Bebas Sehabis Awal (EPD)"
                    multilineLabel={['Tarikh Bebas', 'Sehabis Awal (EPD)']}
                    value={effectiveEpdText}
                    valueClassName={calc.statusKind === 'BEBAS' ? 'text-red-700' : ''}
                  />
                </div>

                <div className="pt-[1mm]">
                  <DottedSingleField
                    label="Tarikh Bebas Sehabis Lewat (LPD)"
                    multilineLabel={['Tarikh Bebas', 'Sehabis Lewat (LPD)']}
                    value={lpdText}
                  />
                </div>

                <div className="pt-[1mm]">
                  <DottedSingleField label="Pindah Dari" value={state.pindahDari} />
                </div>
              </div>

              {/* Signature block */}
              <div className="mt-[13mm] flex flex-col items-center text-center text-[11pt] leading-[1.35]">
                <div className="h-[11mm] w-[52mm]" />
                <div className="font-normal">b.p. Pengarah</div>
                <div className="font-normal">Penjara Pulau Pinang</div>
              </div>

              <div className="mt-[9mm]">
                <DottedSingleField label="TARIKH" value={tarikhCetakText} />
              </div>
            </div>

            {/* RIGHT 50% — WAJIB DIKOSONGKAN SEPENUHNYA */}
            <div aria-hidden="true" className="min-h-[100px]" />
          </div>
        </div>
      </section>

      {/* ======================= MUKA SURAT 2 ======================= */}
      <section
        className="a4-sheet font-slip flex flex-col justify-between px-[14mm] pb-[9mm] pt-[10mm] text-black"
        aria-label="Muka Surat 2 — Slip Pengiraan Hukuman dan Remitan"
      >
        <div className="flex flex-col gap-[2.5mm]">
          {/* Prisoner Header Lines */}
          <div className="flex flex-col gap-[1.8mm] text-[9.5pt]">
            <div className="flex items-end gap-2">
              <span className="w-[20mm] shrink-0 font-bold">SMPP</span>
              <span className="font-bold">:</span>
              <span className="min-w-0 flex-1 border-b border-black pb-[1px] pl-1 font-bold uppercase">
                {state.nombor}
              </span>
            </div>
            <div className="flex items-end gap-2">
              <span className="w-[20mm] shrink-0 font-bold">NAMA</span>
              <span className="font-bold">:</span>
              <span className="min-w-0 flex-1 border-b border-black pb-[1px] pl-1 font-bold uppercase">
                {state.nama}
                {state.noKp ? ` (${state.noKp})` : ''}
              </span>
            </div>
          </div>

          {/* Jadual 1: SLIP PENGIRAAN HUKUMAN DAN REMITAN (11 baris tepat) */}
          <UniformSlipTable
            headerLabel="SLIP PENGIRAAN HUKUMAN DAN REMITAN"
            rows={calc.slipRows}
          />

          {/* Jadual 2: PENGIRAAN TARIKH LAYAK PAROL */}
          <UniformSlipTable
            title="PENGIRAAN TARIKH LAYAK PAROL"
            headerLabel="PENGIRAAN"
            rows={calc.parolRows}
            compact
          />

          {/* Jadual 3: PENGIRAAN TARIKH LAYAK PBSL */}
          <UniformSlipTable
            title="PENGIRAAN TARIKH LAYAK PBSL"
            headerLabel="PENGIRAAN"
            rows={calc.pbslRows}
            compact
          />

          {/* Jadual 4: SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN SEMASA MASUK */}
          <table className="w-full border-collapse border border-black font-slip text-[8.5pt] text-black">
            <thead>
              <tr>
                <th
                  colSpan={3}
                  className="border border-black px-2 py-[3.5px] text-center text-[9pt] font-bold uppercase tracking-[0.02em]"
                >
                  SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN SEMASA MASUK
                </th>
              </tr>
              <tr>
                <th className="w-[46%] border border-black px-2 py-[3px] text-left font-bold uppercase">
                  PENGIRAAN DIBUAT OLEH :
                </th>
                <th className="w-[32%] border border-black px-2 py-[3px] text-center font-bold uppercase">
                  TANDATANGAN
                </th>
                <th className="w-[22%] border border-black px-2 py-[3px] text-center font-bold uppercase">
                  TARIKH
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="h-[8mm] border border-black px-2 align-middle">
                  Pegawai Dokumentasi
                </td>
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
              <tr>
                <td
                  colSpan={3}
                  className="border border-black bg-[#f7f7f7] px-2 py-[2px] font-bold uppercase"
                >
                  DISEMAK OLEH :
                </td>
              </tr>
              <tr>
                <td className="h-[8mm] border border-black px-2 align-middle">
                  Pegawai Rekod
                </td>
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
              <tr>
                <td className="h-[8mm] border border-black px-2 align-middle">
                  Tim. Penguasa Penjara
                </td>
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
              <tr>
                <td
                  colSpan={3}
                  className="border border-black bg-[#f7f7f7] px-2 py-[2px] font-bold uppercase"
                >
                  DISAHKAN OLEH :
                </td>
              </tr>
              <tr>
                <td className="h-[8mm] border border-black px-2 align-middle">
                  Peg. Yang Menjaga
                </td>
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
            </tbody>
          </table>

          {/* Jadual 5: SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN MENGIKUT PERATURAN 25 */}
          <table className="w-full border-collapse border border-black font-slip text-[8.5pt] text-black">
            <thead>
              <tr>
                <th
                  colSpan={3}
                  className="border border-black px-2 py-[3px] text-center text-[8.4pt] font-bold uppercase tracking-[0.015em]"
                >
                  SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN MENGIKUT PERATURAN 25,
                  PERATURAN-PERATURAN PENJARA 2000
                </th>
              </tr>
              <tr>
                <th className="w-[46%] border border-black px-2 py-[2.8px] text-left font-bold uppercase">
                  DISEMAK OLEH :
                </th>
                <th className="w-[32%] border border-black px-2 py-[2.8px] text-center font-bold uppercase">
                  TANDATANGAN
                </th>
                <th className="w-[22%] border border-black px-2 py-[2.8px] text-center font-bold uppercase">
                  TARIKH
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="h-[8.5mm] border border-black px-2 align-middle">
                  Peg. Yang Menjaga
                </td>
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
            </tbody>
          </table>
        </div>

        {/* Quiet official reference footer */}
        <div className="mt-1 flex items-center justify-between border-t border-black/30 pt-[1.5mm] text-[7pt] text-black/80">
          <span>Penjara Pulau Pinang — Akta Penjara 1995 (Akta 537)</span>
          {state.catatanTambahan ? (
            <span className="tabular-nums">{`Catatan: ${state.catatanTambahan}`}</span>
          ) : null}
        </div>
      </section>
    </div>
  );
};

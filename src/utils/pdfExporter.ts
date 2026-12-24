import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type { CalculationResult, FormState, SlipRow } from '../types';
import { formatDateOfficial, formatDateSlash } from './remitanCalc';

function drawDottedLine(doc: jsPDF, x1: number, x2: number, y: number) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.32);
  doc.setLineDashPattern([0.7, 0.9], 0);
  doc.line(x1, y, x2, y);
  doc.setLineDashPattern([], 0);
}

function drawSingleDottedField(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  maxX: number,
  y: number,
  labelLines?: string[],
  valueColor?: [number, number, number]
): number {
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);

  let labelWidth = 0;
  let lineY = y;

  if (labelLines && labelLines.length > 1) {
    labelLines.forEach((ln, idx) => {
      const txt = idx === labelLines.length - 1 ? `${ln} :` : ln;
      doc.text(txt, x, lineY);
      labelWidth = Math.max(labelWidth, doc.getTextWidth(txt));
      if (idx < labelLines.length - 1) lineY += 4.3;
    });
  } else {
    const txt = `${label} :`;
    doc.text(txt, x, lineY);
    labelWidth = doc.getTextWidth(txt);
  }

  const valX = x + labelWidth + 1.5;
  const valMaxW = Math.max(10, maxX - valX);
  const upperVal = (value || '').toUpperCase().trim();

  if (upperVal) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    if (valueColor) {
      doc.setTextColor(valueColor[0], valueColor[1], valueColor[2]);
    } else {
      doc.setTextColor(0, 0, 0);
    }
    const wrapped = doc.splitTextToSize(upperVal, valMaxW) as string[];
    wrapped.forEach((wln, idx) => {
      const wy = lineY + idx * 5.2;
      doc.text(wln, valX, wy);
      drawDottedLine(doc, idx === 0 ? valX - 0.5 : x, maxX, wy + 1.0);
    });
    doc.setTextColor(0, 0, 0);
    return lineY + (wrapped.length - 1) * 5.2 + 7.2;
  }

  drawDottedLine(doc, valX - 0.5, maxX, lineY + 1.0);
  return lineY + 7.2;
}

function drawMultilineDottedBlock(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  maxX: number,
  startY: number,
  minLines = 5
): number {
  const lineH = 6.2;
  const labelText = `${label} :`;
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  const labelW = doc.getTextWidth(labelText) + 1.5;

  const upperVal = (value || '').toUpperCase().trim();
  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);

  // First line shares width with label
  const firstLineW = Math.max(15, maxX - (x + labelW));
  const fullW = maxX - x;

  const linesOut: string[] = [];
  if (upperVal) {
    const words = upperVal.split(/\s+/);
    let cur = '';
    let isFirst = true;
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      const limit = isFirst ? firstLineW : fullW;
      if (doc.getTextWidth(candidate) <= limit || !cur) {
        cur = candidate;
      } else {
        linesOut.push(cur);
        cur = w;
        isFirst = false;
      }
    }
    if (cur) linesOut.push(cur);
  }

  const totalLines = Math.max(minLines, linesOut.length);
  for (let i = 0; i < totalLines; i++) {
    const y = startY + i * lineH;
    drawDottedLine(doc, x, maxX, y + 1.1);
    if (i === 0) {
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      doc.text(labelText, x, y);
      if (linesOut[0]) {
        doc.setFont('times', 'bold');
        doc.setFontSize(9.5);
        doc.text(linesOut[0], x + labelW, y);
      }
    } else if (linesOut[i]) {
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.text(linesOut[i], x, y);
    }
  }

  return startY + totalLines * lineH + 2.5;
}

function buildSlipBody(rows: SlipRow[]): RowInput[] {
  return rows.map((r) => {
    const bg: [number, number, number] = r.dangerHighlight
      ? [254, 242, 242]
      : r.highlight
        ? [242, 242, 242]
        : [255, 255, 255];
    const fg: [number, number, number] = r.dangerHighlight ? [185, 28, 28] : [0, 0, 0];
    const fontStyle: 'bold' | 'normal' = r.bold ? 'bold' : 'normal';
    return [
      {
        content: r.symbol || '',
        styles: {
          halign: 'center',
          fontStyle: 'bold',
          fillColor: bg,
          textColor: fg,
        },
      },
      {
        content: r.hari,
        styles: {
          halign: 'center',
          fontStyle,
          fillColor: bg,
          textColor: fg,
        },
      },
      {
        content: r.bln,
        styles: {
          halign: 'center',
          fontStyle,
          fillColor: bg,
          textColor: fg,
        },
      },
      {
        content: r.thn,
        styles: {
          halign: 'center',
          fontStyle,
          fillColor: bg,
          textColor: fg,
        },
      },
      {
        content: r.sublabel ? `${r.label}\n${r.sublabel}` : r.label,
        styles: {
          fontStyle,
          fillColor: bg,
          textColor: fg,
        },
      },
    ];
  });
}

export function getSuggestedPdfFilename(state: FormState): string {
  const cleanName = (state.nama || 'BANDUAN')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  const cleanNo = (state.nombor || 'PPP')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20);
  return `Remitan_${cleanName}_${cleanNo}.pdf`;
}

export async function exportOfficialPdf(
  state: FormState,
  calc: CalculationResult
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // ======================= MUKA SURAT 1 =======================
  let y = 12;

  // Compact Remark strip at top of Page 1
  if (calc.remark.show) {
    const parts = [calc.remark.title];
    if (calc.remark.subtitle) parts.push(calc.remark.subtitle);
    if (calc.remark.extraNote) parts.push(calc.remark.extraNote);
    const remarkLine = parts.join('  ·  ');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const maxRemarkW = 178;
    const wrapped = doc.splitTextToSize(remarkLine, maxRemarkW) as string[];
    const boxH = Math.max(7.5, wrapped.length * 4 + 3.5);

    const isDanger = calc.remark.tone === 'danger';
    if (isDanger) {
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(185, 28, 28);
      doc.setLineWidth(0.55);
      doc.rect(12, y - 3.5, 186, boxH, 'FD');
      doc.setTextColor(185, 28, 28);
    } else {
      doc.setFillColor(250, 250, 250);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.rect(12, y - 3.5, 186, boxH, 'FD');
      doc.setTextColor(0, 0, 0);
    }
    wrapped.forEach((ln, idx) => {
      doc.text(ln, 105, y + 1 + idx * 4, { align: 'center' });
    });
    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(0, 0, 0);
    y += boxH + 4;
  }

  // Centered plain (PPT 168) without dotted line
  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(0, 0, 0);
  doc.text('(PPT 168)', 105, y, { align: 'center' });
  y += 10;

  // STRICT LEFT 50% ONLY (RIGHT 50% COMPLETELY BLANK)
  const leftX = 12;
  const leftMaxX = 99;

  doc.setFont('times', 'normal');
  doc.setFontSize(13);
  const heading = 'SALINAN SURAT KUASA';
  doc.text(heading, leftX, y);
  const hW = doc.getTextWidth(heading);
  doc.setLineWidth(0.35);
  doc.line(leftX, y + 0.9, leftX + hW, y + 0.9);
  y += 5.5;

  doc.setFontSize(11);
  doc.text('PENJARA PULAU PINANG', leftX, y);
  y += 9;

  y = drawSingleDottedField(doc, 'NOMBOR', state.nombor, leftX, leftMaxX, y);
  y = drawSingleDottedField(doc, 'Nama', state.nama, leftX, leftMaxX, y);
  y = drawSingleDottedField(doc, 'Nama Bapa', state.namaBapa, leftX, leftMaxX, y);
  y = drawSingleDottedField(
    doc,
    'Mahkamah',
    calc.combinedCourts || state.mahkamah,
    leftX,
    leftMaxX,
    y
  );

  y += 1.5;
  y = drawMultilineDottedBlock(
    doc,
    'Kesalahan',
    calc.combinedOffences || state.kesalahan,
    leftX,
    leftMaxX,
    y,
    5
  );

  y += 1.5;
  y = drawMultilineDottedBlock(
    doc,
    'Hukuman',
    calc.combinedSentenceSummary,
    leftX,
    leftMaxX,
    y,
    5
  );

  y += 2;
  y = drawSingleDottedField(
    doc,
    'Tarikh Hukum',
    formatDateOfficial(state.tarikhHukum),
    leftX,
    leftMaxX,
    y
  );
  y = drawSingleDottedField(
    doc,
    'Tarikh Masuk',
    formatDateOfficial(state.tarikhMasuk),
    leftX,
    leftMaxX,
    y
  );
  y += 0.5;
  y = drawSingleDottedField(
    doc,
    'Tarikh Bebas Sehabis Awal (EPD)',
    formatDateSlash(calc.effectiveEpdDate),
    leftX,
    leftMaxX,
    y,
    ['Tarikh Bebas', 'Sehabis Awal (EPD)'],
    calc.statusKind === 'BEBAS' ? [185, 28, 28] : undefined
  );
  y += 0.5;
  y = drawSingleDottedField(
    doc,
    'Tarikh Bebas Sehabis Lewat (LPD)',
    formatDateSlash(calc.lpdDate),
    leftX,
    leftMaxX,
    y,
    ['Tarikh Bebas', 'Sehabis Lewat (LPD)']
  );
  y += 0.5;
  y = drawSingleDottedField(doc, 'Pindah Dari', state.pindahDari, leftX, leftMaxX, y);

  // Signature block centered in left column (clamped inside A4 height)
  const sigCenter = (leftX + leftMaxX) / 2;
  y = Math.min(Math.max(y + 16, 224), 258);
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text('b.p. Pengarah', sigCenter, y, { align: 'center' });
  doc.text('Penjara Pulau Pinang', sigCenter, y + 5, { align: 'center' });

  y = Math.min(y + 16, 278);
  drawSingleDottedField(
    doc,
    'TARIKH',
    formatDateOfficial(state.tarikhCetak),
    leftX,
    leftMaxX,
    y
  );

  // ======================= MUKA SURAT 2 =======================
  doc.addPage('a4', 'portrait');
  const mL = 13;
  const contentW = 184;
  let y2 = 12;

  // SMPP & NAMA (tiada baris No. Kes mengikut borang rasmi)
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.text('SMPP', mL, y2);
  doc.text(':', mL + 18, y2);
  doc.text((state.nombor || '').toUpperCase(), mL + 22, y2);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(mL + 21, y2 + 1, mL + contentW, y2 + 1);
  y2 += 5.5;

  doc.text('NAMA', mL, y2);
  doc.text(':', mL + 18, y2);
  const namaFull = `${(state.nama || '').toUpperCase()}${state.noKp ? ` (${state.noKp})` : ''}`;
  doc.text(namaFull, mL + 22, y2);
  doc.line(mL + 21, y2 + 1, mL + contentW, y2 + 1);
  y2 += 4;

  const commonTableOpts = {
    theme: 'grid' as const,
    pageBreak: 'avoid' as const,
    rowPageBreak: 'avoid' as const,
    margin: { left: mL, right: 210 - (mL + contentW) },
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 1.25,
      lineColor: [0, 0, 0] as [number, number, number],
      lineWidth: 0.25,
      textColor: [0, 0, 0] as [number, number, number],
      valign: 'middle' as const,
    },
    headStyles: {
      fillColor: [255, 255, 255] as [number, number, number],
      textColor: [0, 0, 0] as [number, number, number],
      fontStyle: 'bold' as const,
      halign: 'center' as const,
      lineColor: [0, 0, 0] as [number, number, number],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 15 },
      2: { cellWidth: 15 },
      3: { cellWidth: 18 },
      4: { cellWidth: contentW - 57 },
    },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getFinalY = (): number => (doc as any).lastAutoTable?.finalY ?? y2;

  // Jadual 1: SLIP PENGIRAAN HUKUMAN DAN REMITAN (11 baris)
  autoTable(doc, {
    ...commonTableOpts,
    startY: y2,
    head: [['', 'Hari', 'Bln', 'Thn', 'SLIP PENGIRAAN HUKUMAN DAN REMITAN']],
    body: buildSlipBody(calc.slipRows),
  });
  y2 = getFinalY() + 2.8;

  // Jadual 2: PAROL
  autoTable(doc, {
    ...commonTableOpts,
    startY: y2,
    head: [
      [
        {
          content: 'PENGIRAAN TARIKH LAYAK PAROL',
          colSpan: 5,
          styles: { halign: 'center', fontSize: 8.5 },
        },
      ],
      ['', 'Hari', 'Bln', 'Thn', 'PENGIRAAN'],
    ],
    body: buildSlipBody(calc.parolRows),
  });
  y2 = getFinalY() + 2.8;

  // Jadual 3: PBSL
  autoTable(doc, {
    ...commonTableOpts,
    startY: y2,
    head: [
      [
        {
          content: 'PENGIRAAN TARIKH LAYAK PBSL',
          colSpan: 5,
          styles: { halign: 'center', fontSize: 8.5 },
        },
      ],
      ['', 'Hari', 'Bln', 'Thn', 'PENGIRAAN'],
    ],
    body: buildSlipBody(calc.pbslRows),
  });
  y2 = getFinalY() + 2.8;

  // Jadual 4: SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN SEMASA MASUK
  autoTable(doc, {
    theme: 'grid',
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    startY: y2,
    margin: { left: mL, right: 210 - (mL + contentW) },
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 1.25,
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      textColor: [0, 0, 0],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: contentW * 0.46 },
      1: { cellWidth: contentW * 0.32 },
      2: { cellWidth: contentW * 0.22 },
    },
    head: [
      [
        {
          content: 'SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN SEMASA MASUK',
          colSpan: 3,
          styles: { halign: 'center', fontSize: 8.4 },
        },
      ],
      [
        { content: 'PENGIRAAN DIBUAT OLEH :', styles: { halign: 'left' } },
        { content: 'TANDATANGAN', styles: { halign: 'center' } },
        { content: 'TARIKH', styles: { halign: 'center' } },
      ],
    ],
    body: [
      [{ content: 'Pegawai Dokumentasi', styles: { minCellHeight: 8.2 } }, '', ''],
      [
        {
          content: 'DISEMAK OLEH :',
          colSpan: 3,
          styles: { fillColor: [247, 247, 247], fontStyle: 'bold' },
        },
      ],
      [{ content: 'Pegawai Rekod', styles: { minCellHeight: 8.2 } }, '', ''],
      [{ content: 'Tim. Penguasa Penjara', styles: { minCellHeight: 8.2 } }, '', ''],
      [
        {
          content: 'DISAHKAN OLEH :',
          colSpan: 3,
          styles: { fillColor: [247, 247, 247], fontStyle: 'bold' },
        },
      ],
      [{ content: 'Peg. Yang Menjaga', styles: { minCellHeight: 8.2 } }, '', ''],
    ],
  });
  y2 = getFinalY() + 2.8;

  // Jadual 5: PERATURAN 25
  autoTable(doc, {
    theme: 'grid',
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    startY: y2,
    margin: { left: mL, right: 210 - (mL + contentW) },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 1.25,
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      textColor: [0, 0, 0],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: contentW * 0.46 },
      1: { cellWidth: contentW * 0.32 },
      2: { cellWidth: contentW * 0.22 },
    },
    head: [
      [
        {
          content:
            'SEMAKAN PENGIRAAN HUKUMAN DAN REMITAN MENGIKUT PERATURAN 25, PERATURAN-PERATURAN PENJARA 2000',
          colSpan: 3,
          styles: { halign: 'center', fontSize: 7.9 },
        },
      ],
      [
        { content: 'DISEMAK OLEH :', styles: { halign: 'left' } },
        { content: 'TANDATANGAN', styles: { halign: 'center' } },
        { content: 'TARIKH', styles: { halign: 'center' } },
      ],
    ],
    body: [[{ content: 'Peg. Yang Menjaga', styles: { minCellHeight: 8.5 } }, '', '']],
  });

  // Footer
  const footerY = 289;
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.2);
  doc.line(mL, footerY - 3, mL + contentW, footerY - 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(70, 70, 70);
  doc.text('Penjara Pulau Pinang — Akta Penjara 1995 (Akta 537)', mL, footerY);
  if (state.catatanTambahan.trim()) {
    doc.text(
      `Catatan: ${state.catatanTambahan.trim()}`,
      mL + contentW,
      footerY,
      { align: 'right' }
    );
  }

  const filename = getSuggestedPdfFilename(state);
  doc.save(filename);
  return filename;
}

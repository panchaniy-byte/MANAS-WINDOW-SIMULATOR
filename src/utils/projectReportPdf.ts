import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  MeasurementSettings,
  ProjectComponentsSummary,
  ProjectRecord,
  ProjectReportType,
  WindowSystem,
} from '../types/window';
import { formatPointInches } from './inchDora';

function formatMeasurementAscii(
  units: number,
  settings: MeasurementSettings
): string {
  if (!Number.isFinite(units)) return '0';
  if (settings.mode === 'point') {
    return `${formatPointInches(units / 16, settings.pointPrecision)} in`;
  }
  const rounded = Math.round(units);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const inches = Math.floor(abs / 16);
  const rem = abs % 16;
  const dora = Math.floor(rem / 2);
  const half = rem % 2;
  if (dora === 0 && half === 0) return `${sign}${inches}"`;
  if (half === 0) return `${sign}${inches}.${dora}d`;
  return `${sign}${inches}.${dora}.5d`;
}

function formatWinRefs(refs: { name: string; qty: number }[]): string {
  if (refs.length === 1) return refs[0].name;
  return refs.map((r) => `${r.name}(${r.qty})`).join(', ');
}

export function exportProjectReportPdf(
  project: ProjectRecord,
  summary: ProjectComponentsSummary,
  systems: WindowSystem[],
  measurementSettings: MeasurementSettings,
  reportType: ProjectReportType
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const systemMap = new Map(systems.map((s) => [s.id, s]));

  // Header Banner
  doc.setFillColor(15, 118, 110); // #0F766E
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('MANAS ALUMINIUM & WINDOW SIMULATION', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const reportTitle =
    reportType === 'aluminium'
      ? 'PROJECT ALUMINIUM PROFILE REQUIREMENTS REPORT'
      : reportType === 'glass'
        ? 'PROJECT GLASS REQUIREMENTS REPORT'
        : 'COMPLETE PROJECT MATERIAL REPORT (ALUMINIUM PROFILES & GLASS)';
  doc.text(reportTitle, 14, 18);

  // Project Meta Strip
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Project: ${project.name}`, 14, 33);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 150, 33);
  const metaSummaryLine =
    reportType === 'glass'
      ? `Total Windows: ${summary.totalWindowUnits}  |  Total Glass Pieces: ${summary.totalGlassPieces} pcs  |  Total Glass Area: ${summary.totalGlassSqFt.toFixed(2)} sq.ft (${summary.totalGlassSqMeters.toFixed(3)} sq.m)`
      : reportType === 'aluminium'
        ? `Total Windows: ${summary.totalWindowUnits}  |  Total Aluminium Pieces: ${summary.totalProfilePieces} pcs  |  Total Aluminium Length: ${summary.totalProfileLengthMeters.toFixed(2)} m`
        : `Total Windows: ${summary.totalWindowUnits}  |  Total Aluminium Length: ${summary.totalProfileLengthMeters.toFixed(2)} m  |  Total Glass Area: ${summary.totalGlassSqFt.toFixed(2)} sq.ft (${summary.totalGlassSqMeters.toFixed(2)} sq.m)`;
  doc.text(metaSummaryLine, 14, 39);

  let nextY = 46;

  // Complete report includes Window Schedule
  if (reportType === 'complete' && project.entries.length > 0) {
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('1. Window Specifications Schedule', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      head: [['Window No.', 'Series / Sub-Type', 'Size (W x H)', 'Qty']],
      body: project.entries.map((e) => {
        const sys = systemMap.get(e.systemId);
        const sub =
          sys?.subCategories?.find((sc) => sc.id === e.subCategoryId) ||
          sys?.subCategories?.[0];
        const series = [sys?.name || '-', sub?.name].filter(Boolean).join(' · ');
        const sizeStr = `${formatMeasurementAscii(e.widthUnits, measurementSettings)} x ${formatMeasurementAscii(e.heightUnits, measurementSettings)}`;
        return [
          e.name,
          series,
          sizeStr,
          String(e.qty),
        ];
      }),
    });

    nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Aluminium Profiles Section
  if (reportType === 'complete' || reportType === 'aluminium') {
    if (nextY > 245) {
      doc.addPage();
      nextY = 18;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      reportType === 'complete'
        ? '2. Aluminium Profiles — Combined Total Requirements'
        : '1. Aluminium Profiles — Combined Total Requirements',
      14,
      nextY
    );

    autoTable(doc, {
      startY: nextY + 3,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      head: [
        [
          'Profile Code',
          'Profile Name',
          'Series',
          'Qty',
          'Total Length (m)',
          'Window No.',
        ],
      ],
      body: summary.combinedProfiles.map((row) => [
        row.profileCode,
        row.profileName,
        row.seriesName,
        String(row.totalPieces),
        `${row.totalLengthMeters.toFixed(3)} m`,
        formatWinRefs(row.windowRefs),
      ]),
    });

    nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

    if (nextY > 245) {
      doc.addPage();
      nextY = 18;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Aluminium Profiles — Cut-Size Schedule', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255 },
      head: [
        [
          'Code',
          'Profile Name',
          'Req. Length (m)',
          'Cut Size',
          'Qty',
          'Total Length (m)',
          'Window No.',
        ],
      ],
      body: summary.profileCuts.map((row) => [
        row.profileCode,
        row.profileName,
        `${row.requiredLengthMeters.toFixed(3)} m`,
        formatMeasurementAscii(row.sizeUnits, measurementSettings),
        String(row.totalPieces),
        `${row.totalLengthMeters.toFixed(3)} m`,
        formatWinRefs(row.windowRefs),
      ]),
    });

    nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Glass Section
  if (reportType === 'complete' || reportType === 'glass') {
    if (nextY > 245) {
      doc.addPage();
      nextY = 18;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      reportType === 'complete'
        ? '3. Glass Requirements Schedule'
        : '1. Glass Requirements Schedule',
      14,
      nextY
    );

    autoTable(doc, {
      startY: nextY + 3,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      head: [
        [
          'Glass / Component',
          'Width',
          'Height',
          'Qty',
          'Area (sq.ft)',
          'Area (sq.m)',
          'Window No.',
        ],
      ],
      body: summary.glassRows.map((row) => [
        `${row.componentName} (${row.seriesName})`,
        formatMeasurementAscii(row.widthUnits, measurementSettings),
        formatMeasurementAscii(row.heightUnits, measurementSettings),
        String(row.totalPieces),
        row.totalSqFt.toFixed(2),
        row.totalSqMeters.toFixed(3),
        formatWinRefs(row.windowRefs),
      ]),
    });
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'MANAS ALUMINIUM · Care: YASH PATEL (+919664851027) · panchaniy@gmail.com',
      14,
      289
    );
    doc.text(`Page ${i} / ${pageCount}`, 182, 289);
  }

  const safeName = (project.name || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`manas-${safeName || 'project'}-${reportType}-report.pdf`);
}

export function buildShareableReportText(
  project: ProjectRecord,
  summary: ProjectComponentsSummary,
  measurementSettings: MeasurementSettings,
  reportType: ProjectReportType
): string {
  const lines: string[] = [
    `MANAS ALUMINIUM — PROJECT MATERIAL REPORT`,
    `Project: ${project.name}`,
    `Date: ${new Date().toLocaleDateString()}`,
    `Total Windows: ${summary.totalWindowUnits}`,
    `Total Aluminium Profile Length: ${summary.totalProfileLengthMeters.toFixed(2)} m`,
    `Total Glass Area: ${summary.totalGlassSqFt.toFixed(2)} sq.ft (${summary.totalGlassSqMeters.toFixed(2)} sq.m)`,
    '',
  ];

  if (reportType === 'complete' || reportType === 'aluminium') {
    lines.push('=== PROFILE DETAILS ===');
    if (summary.combinedProfiles.length === 0) {
      lines.push('No aluminium profiles.');
    } else {
      for (const p of summary.combinedProfiles) {
        lines.push(
          `• [${p.profileCode}] ${p.profileName} (${p.seriesName}) — Qty: ${p.totalPieces} pcs | Total: ${p.totalLengthMeters.toFixed(3)} m | Windows: ${formatWinRefs(p.windowRefs)}`
        );
      }
    }
    lines.push('');
  }

  if (reportType === 'complete' || reportType === 'glass') {
    lines.push('=== GLASS DETAILS ===');
    if (summary.glassRows.length === 0) {
      lines.push('No glass items.');
    } else {
      for (const g of summary.glassRows) {
        lines.push(
          `• ${g.componentName} (${g.seriesName}) — ${formatMeasurementAscii(g.widthUnits, measurementSettings)} x ${formatMeasurementAscii(g.heightUnits, measurementSettings)} | Qty: ${g.totalPieces} | Area: ${g.totalSqFt.toFixed(2)} sq.ft (${g.totalSqMeters.toFixed(3)} sq.m) | Windows: ${formatWinRefs(g.windowRefs)}`
        );
      }
    }
    lines.push('');
  }

  lines.push('MANAS Enterprise · Care: YASH PATEL (+919664851027)');
  return lines.join('\n');
}

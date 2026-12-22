import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SpcAnalysisResult, SpcStudy } from '../types/spc';

/**
 * Exports the full SPC Study to a multi-sheet Excel (.xlsx) workbook:
 * Sheet 1: Summary & Capability
 * Sheet 2: Subgroup Data & Control Limits
 * Sheet 3: Out-of-Control Alerts & Reaction Plans
 * Sheet 4: Audit Trail
 */
export function exportStudyToExcel(study: SpcStudy, analysis: SpcAnalysisResult): void {
  const wb = XLSX.utils.book_new();
  const { metadata, frozenLimits } = study;

  // Sheet 1: Summary & Capability
  const summaryRows: (string | number)[][] = [
    ['QUANTRA SPC — STATISTICAL PROCESS CONTROL REPORT'],
    ['Generated At', new Date().toLocaleString()],
    [],
    ['PART & PROCESS METADATA'],
    ['Part Number', metadata.partNumber, 'Part Name', metadata.partName],
    ['Characteristic', metadata.characteristic, 'Unit of Measure', metadata.uom],
    ['Process Step', metadata.processStep, 'Customer', metadata.customer],
    ['Control Plan Rev', metadata.controlPlanRev, 'Sampling Frequency', metadata.samplingFrequency],
    ['Chart Type', metadata.chartType.toUpperCase(), 'Subgroup Size (n)', metadata.subgroupSize],
    ['LSL', metadata.lsl ?? 'N/A', 'Nominal (T)', metadata.nominal ?? 'N/A'],
    ['USL', metadata.usl ?? 'N/A', 'Control Limits Status', frozenLimits.isLocked ? 'FROZEN / LOCKED' : 'DYNAMIC'],
    [],
    ['MEASUREMENT SYSTEM (MSA / GAGE R&R)'],
    ['Gauge ID', metadata.gauge.gaugeId, 'Gauge Name', metadata.gauge.gaugeName],
    ['Calibration Due', metadata.gauge.calibrationDue, '%GRR', `${metadata.gauge.gageRRPercent}%`],
    ['ndc', metadata.gauge.ndc, 'Resolution', metadata.gauge.resolution],
    [],
    ['CONTROL CHART LIMITS'],
    ['Primary Chart', analysis.primaryTitle, 'Status', analysis.inControl ? 'IN STATISTICAL CONTROL' : `OUT OF CONTROL (${analysis.violations.length} signals)`],
    ['Primary UCL', Number(analysis.primaryUCL.toFixed(5)), 'Primary CL', Number(analysis.primaryCL.toFixed(5))],
    ['Primary LCL', Number(analysis.primaryLCL.toFixed(5)), 'Primary Sigma', Number(analysis.primarySigma.toFixed(5))],
  ];

  if (analysis.hasSecondaryChart && analysis.secondaryCL !== null) {
    summaryRows.push(
      ['Secondary Chart', analysis.secondaryTitle ?? '', '', ''],
      ['Secondary UCL', Number((analysis.secondaryUCL ?? 0).toFixed(5)), 'Secondary CL', Number(analysis.secondaryCL.toFixed(5))],
      ['Secondary LCL', Number((analysis.secondaryLCL ?? 0).toFixed(5)), '', '']
    );
  }

  if (analysis.capability) {
    const cap = analysis.capability;
    summaryRows.push(
      [],
      ['PROCESS CAPABILITY & PERFORMANCE INDICES'],
      ['Total Readings (N)', cap.totalReadings, 'Grand Mean (X̄̄)', Number(cap.grandMean.toFixed(5))],
      ['Sigma Within (Short-Term)', Number(cap.sigmaWithin.toFixed(5)), 'Sigma Overall (Long-Term)', Number(cap.sigmaOverall.toFixed(5))],
      ['Cp', cap.cp !== null ? Number(cap.cp.toFixed(3)) : 'N/A', 'Cpk', cap.cpk !== null ? Number(cap.cpk.toFixed(3)) : 'N/A'],
      ['Cpu', cap.cpu !== null ? Number(cap.cpu.toFixed(3)) : 'N/A', 'Cpl', cap.cpl !== null ? Number(cap.cpl.toFixed(3)) : 'N/A'],
      ['Pp', cap.pp !== null ? Number(cap.pp.toFixed(3)) : 'N/A', 'Ppk', cap.ppk !== null ? Number(cap.ppk.toFixed(3)) : 'N/A'],
      ['Cpm (Taguchi)', cap.cpm !== null ? Number(cap.cpm.toFixed(3)) : 'N/A', 'Expected Yield %', cap.expectedYieldPercent !== null ? `${cap.expectedYieldPercent.toFixed(4)}%` : 'N/A'],
      ['Observed PPM', Math.round(cap.observedPPM), 'Expected Overall PPM', cap.expectedOverallPPM !== null ? Math.round(cap.expectedOverallPPM) : 'N/A'],
      ['Normality (Anderson-Darling A*²)', cap.normality ? Number(cap.normality.adAdjusted.toFixed(4)) : 'N/A', 'Normality p-value', cap.normality ? Number(cap.normality.pValue.toFixed(4)) : 'N/A']
    );
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary & Capability');

  // Sheet 2: Subgroup Data
  const isVar = analysis.capability !== null;
  const maxN = isVar ? Math.max(metadata.subgroupSize, ...study.subgroups.map((s) => s.readings.length)) : 0;
  const dataHeader: string[] = [
    'Subgroup #',
    'Timestamp',
    'Shift',
    'Operator',
    'Machine ID',
    'Lot Number',
    'Excluded',
  ];
  if (isVar) {
    for (let i = 1; i <= maxN; i++) dataHeader.push(`X${i}`);
    dataHeader.push('Primary Stat', 'Secondary Stat', 'UCL', 'CL', 'LCL', 'Zone', 'Violations');
  } else {
    dataHeader.push('Sample Size (n)', 'Defects/Defectives', 'Plotted Stat', 'UCL', 'CL', 'LCL', 'Violations');
  }

  const dataRows = analysis.points.map((pt) => {
    const base: (string | number)[] = [
      pt.index,
      pt.timestamp,
      pt.shift,
      pt.operator,
      pt.machineId,
      pt.lotNumber,
      pt.excluded ? `YES (${pt.excludeReason ?? ''})` : 'NO',
    ];
    if (isVar) {
      for (let i = 0; i < maxN; i++) {
        base.push(pt.readings[i] !== undefined ? pt.readings[i] : '');
      }
      base.push(
        Number(pt.primaryValue.toFixed(5)),
        pt.secondaryValue !== null ? Number(pt.secondaryValue.toFixed(5)) : '',
        Number(pt.primaryUCL.toFixed(5)),
        Number(pt.primaryCL.toFixed(5)),
        Number(pt.primaryLCL.toFixed(5)),
        pt.zone,
        pt.violations.map((v) => v.ruleName).join('; ')
      );
    } else {
      base.push(
        pt.sampleSize,
        pt.defectCount ?? 0,
        Number(pt.primaryValue.toFixed(5)),
        Number(pt.primaryUCL.toFixed(5)),
        Number(pt.primaryCL.toFixed(5)),
        Number(pt.primaryLCL.toFixed(5)),
        pt.violations.map((v) => v.ruleName).join('; ')
      );
    }
    return base;
  });

  const wsData = XLSX.utils.aoa_to_sheet([dataHeader, ...dataRows]);
  XLSX.utils.book_append_sheet(wb, wsData, 'Subgroup Data');

  // Sheet 3: Violations & Reaction Plans
  const alertHeader = [
    'Subgroup #',
    'Chart',
    'Rule',
    'Severity',
    'Description',
    'Root Cause',
    'Containment Action',
    'Corrective Action',
    'Status',
    'Logged By',
  ];
  const alertRows = analysis.violations.map((v) => {
    const sg = study.subgroups.find((s) => s.id === v.subgroupId);
    const rp = sg?.reactionPlan;
    return [
      v.subgroupIndex,
      v.chart.toUpperCase(),
      v.ruleName,
      v.severity.toUpperCase(),
      v.description,
      rp?.rootCause ?? 'Pending Investigation',
      rp?.containmentAction ?? '',
      rp?.correctiveAction ?? '',
      rp?.status.toUpperCase() ?? 'OPEN',
      rp?.loggedBy ?? '',
    ];
  });
  const wsAlerts = XLSX.utils.aoa_to_sheet([alertHeader, ...alertRows]);
  XLSX.utils.book_append_sheet(wb, wsAlerts, 'OOC & Reaction Plans');

  // Sheet 4: Audit Trail
  const auditHeader = ['Timestamp', 'User', 'Role', 'Action', 'Subgroup #', 'Details'];
  const auditRows = study.auditLog.map((a) => [
    a.timestamp,
    a.user,
    a.role,
    a.action,
    a.subgroupIndex ?? '',
    a.details,
  ]);
  const wsAudit = XLSX.utils.aoa_to_sheet([auditHeader, ...auditRows]);
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Audit Trail');

  const safePart = metadata.partNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `SPC_${safePart}_${metadata.chartType.toUpperCase()}_Report.xlsx`);
}

/**
 * Generates an engineering-grade PDF SPC Report using jsPDF + autoTable.
 */
export function exportStudyToPDF(study: SpcStudy, analysis: SpcAnalysisResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { metadata, frozenLimits } = study;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('QUANTRA SPC — STATISTICAL PROCESS CONTROL REPORT', 14, 12);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Part: ${metadata.partNumber} (${metadata.partName})  |  Characteristic: ${metadata.characteristic} (${metadata.uom})`,
    14,
    19
  );
  doc.text(
    `Chart: ${metadata.chartType.toUpperCase()}  |  Control Plan: ${metadata.controlPlanRev}  |  Generated: ${new Date().toLocaleString()}`,
    14,
    24
  );

  // Part & MSA Metadata Table
  autoTable(doc, {
    startY: 34,
    head: [['Process & Specification Metadata', 'Value', 'Measurement System (MSA)', 'Value']],
    body: [
      ['Customer', metadata.customer, 'Gauge ID', metadata.gauge.gaugeId],
      ['Process Step', metadata.processStep, 'Instrument', metadata.gauge.gaugeName],
      ['Nominal / Target (T)', metadata.nominal !== null ? `${metadata.nominal} ${metadata.uom}` : 'N/A', 'Calibration Due', metadata.gauge.calibrationDue],
      ['Specification (LSL / USL)', `${metadata.lsl ?? '—'} / ${metadata.usl ?? '—'} ${metadata.uom}`, '%GRR / ndc', `${metadata.gauge.gageRRPercent}%  /  ndc = ${metadata.gauge.ndc}`],
      ['Limits Mode', frozenLimits.isLocked ? `FROZEN (by ${frozenLimits.lockedBy})` : 'DYNAMIC', 'Statistical Control', analysis.inControl ? 'IN CONTROL' : `OUT OF CONTROL (${analysis.violations.length} signals)`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  let yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Control Limits & Capability Table
  if (analysis.capability) {
    const cap = analysis.capability;
    autoTable(doc, {
      startY: yPos,
      head: [['Control Limits', 'Value', 'Capability (Within)', 'Value', 'Performance (Overall)', 'Value']],
      body: [
        ['Primary UCL', analysis.primaryUCL.toFixed(4), 'Cp', cap.cp?.toFixed(3) ?? 'N/A', 'Pp', cap.pp?.toFixed(3) ?? 'N/A'],
        ['Primary CL', analysis.primaryCL.toFixed(4), 'Cpk', cap.cpk?.toFixed(3) ?? 'N/A', 'Ppk', cap.ppk?.toFixed(3) ?? 'N/A'],
        ['Primary LCL', analysis.primaryLCL.toFixed(4), 'Sigma Within', cap.sigmaWithin.toFixed(5), 'Sigma Overall', cap.sigmaOverall.toFixed(5)],
        ['Secondary UCL', analysis.secondaryUCL?.toFixed(4) ?? '—', 'Cpm (Taguchi)', cap.cpm?.toFixed(3) ?? 'N/A', 'Expected PPM', cap.expectedOverallPPM !== null ? Math.round(cap.expectedOverallPPM).toString() : 'N/A'],
        ['Secondary CL', analysis.secondaryCL?.toFixed(4) ?? '—', 'A-D Normality p', cap.normality ? cap.normality.pValue.toFixed(4) : 'N/A', 'Observed PPM', Math.round(cap.observedPPM).toString()],
      ],
      theme: 'striped',
      headStyles: { fillColor: [14, 116, 144], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      margin: { left: 14, right: 14 },
    });
    yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  } else if (analysis.attributeSummary) {
    const attr = analysis.attributeSummary;
    autoTable(doc, {
      startY: yPos,
      head: [['Attribute Control Metric', 'Value', 'Quality Performance', 'Value']],
      body: [
        ['Center Line (CL)', analysis.primaryCL.toFixed(5), 'Total Inspected', attr.totalInspected.toString()],
        ['Avg UCL / LCL', `${analysis.primaryUCL.toFixed(5)} / ${analysis.primaryLCL.toFixed(5)}`, 'Total Defects', attr.totalDefects.toString()],
        ['DPMO', Math.round(attr.dpmo).toString(), 'Est. Yield %', `${attr.yieldPercent.toFixed(3)}%`],
      ],
      theme: 'striped',
      headStyles: { fillColor: [14, 116, 144], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      margin: { left: 14, right: 14 },
    });
    yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // OOC Violations & Reaction Plans
  if (analysis.violations.length > 0) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text('Out-of-Control Signals & Reaction Plans', 14, yPos);
    yPos += 3;

    autoTable(doc, {
      startY: yPos,
      head: [['SG #', 'Rule', 'Description', 'Root Cause & Corrective Action', 'Status']],
      body: analysis.violations.map((v) => {
        const sg = study.subgroups.find((s) => s.id === v.subgroupId);
        const rp = sg?.reactionPlan;
        return [
          `#${v.subgroupIndex}`,
          v.ruleName,
          v.description,
          rp ? `RC: ${rp.rootCause} | CA: ${rp.correctiveAction}` : 'No reaction plan logged',
          rp?.status.toUpperCase() ?? 'OPEN',
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: [153, 27, 27], fontSize: 8 },
      bodyStyles: { fontSize: 7.5 },
      margin: { left: 14, right: 14 },
    });
    yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Recent Subgroups Table (last 20)
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  if (yPos > 235) {
    doc.addPage();
    yPos = 18;
  }
  doc.text(`Subgroup Observation Log (Showing last ${Math.min(20, analysis.points.length)} of ${analysis.points.length})`, 14, yPos);
  yPos += 3;

  const recentPoints = analysis.points.slice(-20);
  autoTable(doc, {
    startY: yPos,
    head: [['#', 'Timestamp', 'Shift', 'Operator', 'Lot', 'Primary', 'Secondary', 'Status']],
    body: recentPoints.map((pt) => [
      pt.index,
      pt.timestamp,
      pt.shift,
      pt.operator,
      pt.lotNumber,
      pt.primaryValue.toFixed(4),
      pt.secondaryValue !== null ? pt.secondaryValue.toFixed(4) : '—',
      pt.excluded ? 'EXCLUDED' : pt.violations.length > 0 ? `OOC (${pt.violations.length})` : 'OK',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 14, right: 14 },
  });

  const safePart = metadata.partNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`SPC_${safePart}_${metadata.chartType.toUpperCase()}_Report.pdf`);
}

import {
  CapabilityResult,
  ChartType,
  ComputedPoint,
  DataType,
  SpcAnalysisResult,
  SpcStudy,
} from '../types/spc';
import { getSpcConstants } from './constants';
import { buildHistogram, computeNormality, mean, median, normalCDF, sampleStdDev } from './math';
import { evaluateNelsonRules } from './nelsonRules';

/**
 * Recommends the optimal control chart based on data type, subgroup size, and whether sample size varies.
 */
export function recommendChartType(
  dataType: DataType,
  subgroupSize: number,
  isVariableSampleSize = false
): { chartType: ChartType; reason: string } {
  if (dataType === 'variable') {
    if (subgroupSize <= 1) {
      return {
        chartType: 'i-mr',
        reason: 'Continuous variable data with n = 1 uses Individuals & Moving Range (I-MR).',
      };
    }
    if (subgroupSize <= 10) {
      return {
        chartType: 'xbar-r',
        reason: `Continuous variable data with 2 ≤ n ≤ 10 (n = ${subgroupSize}) uses X̄-R chart.`,
      };
    }
    return {
      chartType: 'xbar-s',
      reason: `Continuous variable data with n > 10 (n = ${subgroupSize}) uses X̄-S for better variance efficiency.`,
    };
  }

  if (dataType === 'attribute_defective') {
    if (isVariableSampleSize) {
      return {
        chartType: 'p',
        reason: 'Defective units with variable sample size uses p-chart (proportion defective).',
      };
    }
    return {
      chartType: 'np',
      reason: 'Defective units with constant sample size uses np-chart (or p-chart).',
    };
  }

  // attribute_defects
  if (isVariableSampleSize) {
    return {
      chartType: 'u',
      reason: 'Defect count per variable inspection area/units uses u-chart (defects per unit).',
    };
  }
  return {
    chartType: 'c',
    reason: 'Defect count per constant inspection unit uses c-chart.',
  };
}

export function getChartTitles(chartType: ChartType): {
  primaryTitle: string;
  secondaryTitle: string | null;
} {
  switch (chartType) {
    case 'xbar-r':
      return { primaryTitle: 'X̄ Chart (Subgroup Mean)', secondaryTitle: 'R Chart (Subgroup Range)' };
    case 'xbar-s':
      return { primaryTitle: 'X̄ Chart (Subgroup Mean)', secondaryTitle: 'S Chart (Subgroup Std Dev)' };
    case 'i-mr':
      return { primaryTitle: 'I Chart (Individuals)', secondaryTitle: 'MR Chart (Moving Range)' };
    case 'p':
      return { primaryTitle: 'p-Chart (Proportion Defective)', secondaryTitle: null };
    case 'np':
      return { primaryTitle: 'np-Chart (Count of Defectives)', secondaryTitle: null };
    case 'c':
      return { primaryTitle: 'c-Chart (Count of Defects)', secondaryTitle: null };
    case 'u':
      return { primaryTitle: 'u-Chart (Defects per Unit)', secondaryTitle: null };
  }
}

function computeCapability(
  allReadings: number[],
  includedSubgroups: number,
  excludedSubgroups: number,
  grandMean: number,
  sigmaWithin: number,
  usl: number | null,
  lsl: number | null,
  nominal: number | null,
  inStatisticalControl: boolean
): CapabilityResult {
  const n = allReadings.length;
  const sigmaOverall = n >= 2 ? sampleStdDev(allReadings) : 0;
  const minVal = n > 0 ? Math.min(...allReadings) : 0;
  const maxVal = n > 0 ? Math.max(...allReadings) : 0;
  const medVal = median(allReadings);

  const hasUSL = usl !== null && !Number.isNaN(usl);
  const hasLSL = lsl !== null && !Number.isNaN(lsl);
  const hasBoth = hasUSL && hasLSL && usl! > lsl!;

  const cp = hasBoth && sigmaWithin > 1e-12 ? (usl! - lsl!) / (6 * sigmaWithin) : null;
  const cpu = hasUSL && sigmaWithin > 1e-12 ? (usl! - grandMean) / (3 * sigmaWithin) : null;
  const cpl = hasLSL && sigmaWithin > 1e-12 ? (grandMean - lsl!) / (3 * sigmaWithin) : null;
  const cpk =
    cpu !== null && cpl !== null ? Math.min(cpu, cpl) : cpu !== null ? cpu : cpl;

  const pp = hasBoth && sigmaOverall > 1e-12 ? (usl! - lsl!) / (6 * sigmaOverall) : null;
  const ppu = hasUSL && sigmaOverall > 1e-12 ? (usl! - grandMean) / (3 * sigmaOverall) : null;
  const ppl = hasLSL && sigmaOverall > 1e-12 ? (grandMean - lsl!) / (3 * sigmaOverall) : null;
  const ppk =
    ppu !== null && ppl !== null ? Math.min(ppu, ppl) : ppu !== null ? ppu : ppl;

  // Taguchi Cpm
  let cpm: number | null = null;
  if (hasBoth && nominal !== null && !Number.isNaN(nominal)) {
    const tau = Math.sqrt(sigmaOverall * sigmaOverall + Math.pow(grandMean - nominal, 2));
    if (tau > 1e-12) {
      cpm = (usl! - lsl!) / (6 * tau);
    }
  }

  // Observed out of spec
  let observedOutOfSpec = 0;
  for (const x of allReadings) {
    if ((hasUSL && x > usl!) || (hasLSL && x < lsl!)) {
      observedOutOfSpec++;
    }
  }
  const observedPPM = n > 0 ? (observedOutOfSpec / n) * 1_000_000 : 0;

  // Expected PPM (within and overall)
  let expectedWithinPPM: number | null = null;
  let expectedOverallPPM: number | null = null;
  if ((hasUSL || hasLSL) && sigmaWithin > 1e-12) {
    const pAbove = hasUSL ? 1 - normalCDF((usl! - grandMean) / sigmaWithin) : 0;
    const pBelow = hasLSL ? normalCDF((lsl! - grandMean) / sigmaWithin) : 0;
    expectedWithinPPM = (pAbove + pBelow) * 1_000_000;
  }
  if ((hasUSL || hasLSL) && sigmaOverall > 1e-12) {
    const pAbove = hasUSL ? 1 - normalCDF((usl! - grandMean) / sigmaOverall) : 0;
    const pBelow = hasLSL ? normalCDF((lsl! - grandMean) / sigmaOverall) : 0;
    expectedOverallPPM = (pAbove + pBelow) * 1_000_000;
  }

  const expectedYieldPercent =
    expectedOverallPPM !== null ? Math.max(0, 100 - expectedOverallPPM / 10_000) : null;

  const sigmaLevelWithin = cpk !== null ? cpk * 3 : null;
  const sigmaLevelOverall = ppk !== null ? ppk * 3 : null;

  let capabilityRating: CapabilityResult['capabilityRating'] = 'unrated';
  const benchmarkIndex = cpk ?? ppk;
  if (benchmarkIndex !== null) {
    if (benchmarkIndex >= 1.67) capabilityRating = 'highly_capable';
    else if (benchmarkIndex >= 1.33) capabilityRating = 'capable';
    else if (benchmarkIndex >= 1.0) capabilityRating = 'marginal';
    else capabilityRating = 'incapable';
  }

  const normality = computeNormality(allReadings);

  return {
    totalReadings: n,
    includedSubgroups,
    excludedSubgroups,
    grandMean,
    min: minVal,
    max: maxVal,
    median: medVal,
    sigmaWithin,
    sigmaOverall,
    cp,
    cpu,
    cpl,
    cpk,
    pp,
    ppu,
    ppl,
    ppk,
    cpm,
    observedOutOfSpec,
    observedPPM,
    expectedWithinPPM,
    expectedOverallPPM,
    expectedYieldPercent,
    sigmaLevelWithin,
    sigmaLevelOverall,
    capabilityRating,
    inStatisticalControl,
    normality,
  };
}

/**
 * Core SPC calculation engine for all 7 control chart types.
 */
export function analyzeStudy(study: SpcStudy): SpcAnalysisResult {
  const { metadata, subgroups, frozenLimits, nelsonConfig } = study;
  const chartType = metadata.chartType;
  const { primaryTitle, secondaryTitle } = getChartTitles(chartType);
  const isVariableChart = chartType === 'xbar-r' || chartType === 'xbar-s' || chartType === 'i-mr';
  const isVariableLimits = chartType === 'p' || chartType === 'u';

  if (subgroups.length === 0) {
    return {
      chartType,
      primaryTitle,
      secondaryTitle,
      hasSecondaryChart: secondaryTitle !== null,
      isVariableLimits,
      points: [],
      primaryCL: 0,
      primaryUCL: 0,
      primaryLCL: 0,
      primarySigma: 0,
      secondaryCL: secondaryTitle ? 0 : null,
      secondaryUCL: secondaryTitle ? 0 : null,
      secondaryLCL: secondaryTitle ? 0 : null,
      isFrozen: frozenLimits.isLocked,
      violations: [],
      primaryOocCount: 0,
      secondaryOocCount: 0,
      inControl: true,
      capability: null,
      attributeSummary: null,
      histogram: [],
      allIncludedReadings: [],
    };
  }

  const includedSubgroups = subgroups.filter((s) => !s.excluded);
  const excludedCount = subgroups.length - includedSubgroups.length;
  // Fallback to all subgroups if user excluded everything
  const activeForLimits = includedSubgroups.length > 0 ? includedSubgroups : subgroups;

  let primaryCL = 0;
  let primaryUCL = 0;
  let primaryLCL = 0;
  let primarySigma = 0;
  let secondaryCL: number | null = null;
  let secondaryUCL: number | null = null;
  let secondaryLCL: number | null = null;
  let sigmaWithin = 0;

  const points: ComputedPoint[] = [];
  const allIncludedReadings: number[] = [];

  if (isVariableChart) {
    const nNominal = Math.max(1, metadata.subgroupSize);

    // Precompute subgroup stats for all rows
    const rowStats = subgroups.map((sg, idx) => {
      const validReadings = sg.readings.filter((v) => typeof v === 'number' && !Number.isNaN(v));
      const xBar = validReadings.length > 0 ? mean(validReadings) : 0;
      const rVal =
        validReadings.length > 1
          ? Math.max(...validReadings) - Math.min(...validReadings)
          : 0;
      const sVal = validReadings.length > 1 ? sampleStdDev(validReadings) : 0;
      return { sg, idx, validReadings, xBar, rVal, sVal };
    });

    // Moving range for I-MR (span default 2)
    const mrSpan = Math.max(2, metadata.mrSpan ?? 2);
    const mrValues: (number | null)[] = rowStats.map((_, i) => {
      if (i < mrSpan - 1) return null;
      const slice = rowStats.slice(i - mrSpan + 1, i + 1).map((r) => r.xBar);
      return Math.max(...slice) - Math.min(...slice);
    });

    // Collect included readings for capability & histogram
    rowStats.forEach((r) => {
      if (!r.sg.excluded) {
        allIncludedReadings.push(...r.validReadings);
      }
    });

    const activeStats = rowStats.filter((r) => !r.sg.excluded);
    const calcStats = activeStats.length > 0 ? activeStats : rowStats;

    if (chartType === 'xbar-r') {
      const avgN = Math.max(
        2,
        Math.round(mean(calcStats.map((r) => r.validReadings.length)) || nNominal)
      );
      const consts = getSpcConstants(Math.min(25, avgN));
      const xDoubleBar = mean(calcStats.map((r) => r.xBar));
      const rBar = mean(calcStats.map((r) => r.rVal));
      const A2 = consts.A2 ?? 0.577;
      const D3 = consts.D3 ?? 0;
      const D4 = consts.D4 ?? 2.114;
      const d2 = consts.d2 ?? 2.326;

      primaryCL = xDoubleBar;
      primaryUCL = xDoubleBar + A2 * rBar;
      primaryLCL = xDoubleBar - A2 * rBar;
      secondaryCL = rBar;
      secondaryUCL = D4 * rBar;
      secondaryLCL = D3 * rBar;
      sigmaWithin = d2 > 0 ? rBar / d2 : 0;
      primarySigma = (primaryUCL - primaryCL) / 3;
    } else if (chartType === 'xbar-s') {
      const avgN = Math.max(
        2,
        Math.round(mean(calcStats.map((r) => r.validReadings.length)) || nNominal)
      );
      const consts = getSpcConstants(avgN);
      const xDoubleBar = mean(calcStats.map((r) => r.xBar));
      const sBar = mean(calcStats.map((r) => r.sVal));

      primaryCL = xDoubleBar;
      primaryUCL = xDoubleBar + consts.A3 * sBar;
      primaryLCL = xDoubleBar - consts.A3 * sBar;
      secondaryCL = sBar;
      secondaryUCL = consts.B4 * sBar;
      secondaryLCL = consts.B3 * sBar;
      sigmaWithin = consts.c4 > 0 ? sBar / consts.c4 : 0;
      primarySigma = (primaryUCL - primaryCL) / 3;
    } else {
      // I-MR
      const spanConsts = getSpcConstants(mrSpan);
      const d2 = spanConsts.d2 ?? 1.128;
      const D3 = spanConsts.D3 ?? 0;
      const D4 = spanConsts.D4 ?? 3.267;

      const xBar = mean(calcStats.map((r) => r.xBar));
      // Compute moving ranges across active consecutive points
      const activeMR: number[] = [];
      for (let i = mrSpan - 1; i < calcStats.length; i++) {
        const slice = calcStats.slice(i - mrSpan + 1, i + 1).map((r) => r.xBar);
        activeMR.push(Math.max(...slice) - Math.min(...slice));
      }
      const mrBar = activeMR.length > 0 ? mean(activeMR) : 0;

      primaryCL = xBar;
      const E2 = 3 / d2; // 2.6596 (~2.66 for span=2)
      primaryUCL = xBar + E2 * mrBar;
      primaryLCL = xBar - E2 * mrBar;
      secondaryCL = mrBar;
      secondaryUCL = D4 * mrBar;
      secondaryLCL = D3 * mrBar;
      sigmaWithin = mrBar / d2;
      primarySigma = (primaryUCL - primaryCL) / 3;
    }

    // Override with frozen baseline limits if locked
    if (frozenLimits.isLocked) {
      primaryCL = frozenLimits.primaryCL;
      primaryUCL = frozenLimits.primaryUCL;
      primaryLCL = frozenLimits.primaryLCL;
      primarySigma = frozenLimits.primarySigma ?? (primaryUCL - primaryCL) / 3;
      if (frozenLimits.secondaryCL !== undefined) secondaryCL = frozenLimits.secondaryCL;
      if (frozenLimits.secondaryUCL !== undefined) secondaryUCL = frozenLimits.secondaryUCL;
      if (frozenLimits.secondaryLCL !== undefined) secondaryLCL = frozenLimits.secondaryLCL;
      if (frozenLimits.sigmaWithin !== undefined && frozenLimits.sigmaWithin > 0) {
        sigmaWithin = frozenLimits.sigmaWithin;
      }
    }

    rowStats.forEach((r, i) => {
      const secVal =
        chartType === 'xbar-r'
          ? r.rVal
          : chartType === 'xbar-s'
          ? r.sVal
          : mrValues[i];

      points.push({
        subgroupId: r.sg.id,
        index: r.sg.index,
        timestamp: r.sg.timestamp,
        shift: r.sg.shift,
        operator: r.sg.operator,
        machineId: r.sg.machineId,
        lotNumber: r.sg.lotNumber,
        excluded: Boolean(r.sg.excluded),
        excludeReason: r.sg.excludeReason,
        readings: r.validReadings,
        sampleSize: r.validReadings.length,
        primaryValue: r.xBar,
        primaryUCL,
        primaryCL,
        primaryLCL,
        secondaryValue: secVal,
        secondaryUCL,
        secondaryCL,
        secondaryLCL,
        zone: 'CL',
        violations: [],
        hasReactionPlan: Boolean(r.sg.reactionPlan),
        reactionStatus: r.sg.reactionPlan?.status,
      });
    });

    const violations = evaluateNelsonRules(points, nelsonConfig);
    const primaryOocCount = new Set(
      violations.filter((v) => v.chart === 'primary').map((v) => v.subgroupId)
    ).size;
    const secondaryOocCount = new Set(
      violations.filter((v) => v.chart === 'secondary').map((v) => v.subgroupId)
    ).size;
    const inControl = violations.length === 0;

    const grandMeanForCap =
      allIncludedReadings.length > 0 ? mean(allIncludedReadings) : primaryCL;

    const capability = computeCapability(
      allIncludedReadings,
      includedSubgroups.length,
      excludedCount,
      grandMeanForCap,
      sigmaWithin,
      metadata.usl,
      metadata.lsl,
      metadata.nominal,
      inControl
    );

    const histogram = buildHistogram(allIncludedReadings);

    return {
      chartType,
      primaryTitle,
      secondaryTitle,
      hasSecondaryChart: true,
      isVariableLimits: false,
      points,
      primaryCL,
      primaryUCL,
      primaryLCL,
      primarySigma,
      secondaryCL,
      secondaryUCL,
      secondaryLCL,
      isFrozen: frozenLimits.isLocked,
      violations,
      primaryOocCount,
      secondaryOocCount,
      inControl,
      capability,
      attributeSummary: null,
      histogram,
      allIncludedReadings,
    };
  }

  // --- ATTRIBUTE CHARTS (p, np, c, u) ---
  const totalInspected = activeForLimits.reduce(
    (acc, sg) => acc + Math.max(1, sg.sampleSize ?? metadata.subgroupSize ?? 1),
    0
  );
  const totalDefects = activeForLimits.reduce((acc, sg) => acc + Math.max(0, sg.defectCount ?? 0), 0);
  const kActive = activeForLimits.length;

  let avgRate = 0;

  if (chartType === 'p') {
    const pBar = frozenLimits.isLocked ? frozenLimits.primaryCL : totalDefects / Math.max(1, totalInspected);
    avgRate = pBar;
    const avgN = totalInspected / Math.max(1, kActive);
    primaryCL = pBar;
    primarySigma = Math.sqrt((pBar * (1 - pBar)) / Math.max(1, avgN));
    primaryUCL = Math.min(1, pBar + 3 * primarySigma);
    primaryLCL = Math.max(0, pBar - 3 * primarySigma);

    subgroups.forEach((sg) => {
      const ni = Math.max(1, sg.sampleSize ?? metadata.subgroupSize ?? 1);
      const di = Math.max(0, sg.defectCount ?? 0);
      const pi = di / ni;
      const sigI = Math.sqrt((pBar * (1 - pBar)) / ni);
      const uclI = Math.min(1, pBar + 3 * sigI);
      const lclI = Math.max(0, pBar - 3 * sigI);

      points.push({
        subgroupId: sg.id,
        index: sg.index,
        timestamp: sg.timestamp,
        shift: sg.shift,
        operator: sg.operator,
        machineId: sg.machineId,
        lotNumber: sg.lotNumber,
        excluded: Boolean(sg.excluded),
        excludeReason: sg.excludeReason,
        readings: [],
        sampleSize: ni,
        defectCount: di,
        primaryValue: pi,
        primaryUCL: uclI,
        primaryCL: pBar,
        primaryLCL: lclI,
        secondaryValue: null,
        secondaryUCL: null,
        secondaryCL: null,
        secondaryLCL: null,
        zone: 'CL',
        violations: [],
        hasReactionPlan: Boolean(sg.reactionPlan),
        reactionStatus: sg.reactionPlan?.status,
      });
    });
  } else if (chartType === 'np') {
    const fixedN = Math.max(1, metadata.subgroupSize || (activeForLimits[0]?.sampleSize ?? 100));
    const pBar = totalDefects / Math.max(1, kActive * fixedN);
    const npBar = frozenLimits.isLocked ? frozenLimits.primaryCL : fixedN * pBar;
    avgRate = npBar;
    const pEff = Math.min(1, Math.max(0, npBar / fixedN));
    primaryCL = npBar;
    primarySigma = Math.sqrt(npBar * (1 - pEff));
    primaryUCL = frozenLimits.isLocked ? frozenLimits.primaryUCL : npBar + 3 * primarySigma;
    primaryLCL = frozenLimits.isLocked ? frozenLimits.primaryLCL : Math.max(0, npBar - 3 * primarySigma);

    subgroups.forEach((sg) => {
      const di = Math.max(0, sg.defectCount ?? 0);
      points.push({
        subgroupId: sg.id,
        index: sg.index,
        timestamp: sg.timestamp,
        shift: sg.shift,
        operator: sg.operator,
        machineId: sg.machineId,
        lotNumber: sg.lotNumber,
        excluded: Boolean(sg.excluded),
        excludeReason: sg.excludeReason,
        readings: [],
        sampleSize: fixedN,
        defectCount: di,
        primaryValue: di,
        primaryUCL,
        primaryCL,
        primaryLCL,
        secondaryValue: null,
        secondaryUCL: null,
        secondaryCL: null,
        secondaryLCL: null,
        zone: 'CL',
        violations: [],
        hasReactionPlan: Boolean(sg.reactionPlan),
        reactionStatus: sg.reactionPlan?.status,
      });
    });
  } else if (chartType === 'c') {
    const cBar = frozenLimits.isLocked ? frozenLimits.primaryCL : totalDefects / Math.max(1, kActive);
    avgRate = cBar;
    primaryCL = cBar;
    primarySigma = Math.sqrt(cBar);
    primaryUCL = frozenLimits.isLocked ? frozenLimits.primaryUCL : cBar + 3 * primarySigma;
    primaryLCL = frozenLimits.isLocked ? frozenLimits.primaryLCL : Math.max(0, cBar - 3 * primarySigma);

    subgroups.forEach((sg) => {
      const ci = Math.max(0, sg.defectCount ?? 0);
      points.push({
        subgroupId: sg.id,
        index: sg.index,
        timestamp: sg.timestamp,
        shift: sg.shift,
        operator: sg.operator,
        machineId: sg.machineId,
        lotNumber: sg.lotNumber,
        excluded: Boolean(sg.excluded),
        excludeReason: sg.excludeReason,
        readings: [],
        sampleSize: sg.sampleSize ?? 1,
        defectCount: ci,
        primaryValue: ci,
        primaryUCL,
        primaryCL,
        primaryLCL,
        secondaryValue: null,
        secondaryUCL: null,
        secondaryCL: null,
        secondaryLCL: null,
        zone: 'CL',
        violations: [],
        hasReactionPlan: Boolean(sg.reactionPlan),
        reactionStatus: sg.reactionPlan?.status,
      });
    });
  } else {
    // u-chart
    const uBar = frozenLimits.isLocked ? frozenLimits.primaryCL : totalDefects / Math.max(1, totalInspected);
    avgRate = uBar;
    const avgN = totalInspected / Math.max(1, kActive);
    primaryCL = uBar;
    primarySigma = Math.sqrt(uBar / Math.max(1, avgN));
    primaryUCL = uBar + 3 * primarySigma;
    primaryLCL = Math.max(0, uBar - 3 * primarySigma);

    subgroups.forEach((sg) => {
      const ni = Math.max(1, sg.sampleSize ?? metadata.subgroupSize ?? 1);
      const ci = Math.max(0, sg.defectCount ?? 0);
      const ui = ci / ni;
      const sigI = Math.sqrt(uBar / ni);
      const uclI = uBar + 3 * sigI;
      const lclI = Math.max(0, uBar - 3 * sigI);

      points.push({
        subgroupId: sg.id,
        index: sg.index,
        timestamp: sg.timestamp,
        shift: sg.shift,
        operator: sg.operator,
        machineId: sg.machineId,
        lotNumber: sg.lotNumber,
        excluded: Boolean(sg.excluded),
        excludeReason: sg.excludeReason,
        readings: [],
        sampleSize: ni,
        defectCount: ci,
        primaryValue: ui,
        primaryUCL: uclI,
        primaryCL: uBar,
        primaryLCL: lclI,
        secondaryValue: null,
        secondaryUCL: null,
        secondaryCL: null,
        secondaryLCL: null,
        zone: 'CL',
        violations: [],
        hasReactionPlan: Boolean(sg.reactionPlan),
        reactionStatus: sg.reactionPlan?.status,
      });
    });
  }

  const violations = evaluateNelsonRules(points, nelsonConfig);
  const primaryOocCount = new Set(violations.map((v) => v.subgroupId)).size;
  const dpmo = (totalDefects / Math.max(1, totalInspected)) * 1_000_000;
  const yieldPercent =
    chartType === 'p' || chartType === 'np'
      ? Math.max(0, (1 - totalDefects / Math.max(1, totalInspected)) * 100)
      : Math.exp(-totalDefects / Math.max(1, totalInspected)) * 100;

  return {
    chartType,
    primaryTitle,
    secondaryTitle: null,
    hasSecondaryChart: false,
    isVariableLimits,
    points,
    primaryCL,
    primaryUCL,
    primaryLCL,
    primarySigma,
    secondaryCL: null,
    secondaryUCL: null,
    secondaryLCL: null,
    isFrozen: frozenLimits.isLocked,
    violations,
    primaryOocCount,
    secondaryOocCount: 0,
    inControl: violations.length === 0,
    capability: null,
    attributeSummary: {
      totalInspected,
      totalDefects,
      averageRate: avgRate,
      dpmo,
      yieldPercent,
    },
    histogram: [],
    allIncludedReadings: [],
  };
}

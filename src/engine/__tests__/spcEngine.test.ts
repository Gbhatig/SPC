import { describe, expect, it } from 'vitest';
import { getSpcConstants } from '../constants';
import { computeNormality, normalCDF } from '../math';
import { DEFAULT_NELSON_CONFIG, evaluateNelsonRules } from '../nelsonRules';
import { analyzeStudy, recommendChartType } from '../spcEngine';
import { ComputedPoint, SpcStudy } from '../../types/spc';

function makeStudy(overrides: Partial<SpcStudy>): SpcStudy {
  return {
    id: 'test-study',
    metadata: {
      partNumber: '496P',
      partName: 'Test Part',
      characteristic: 'Resistance',
      uom: 'Ω',
      processStep: 'OP-10',
      customer: 'Acme',
      controlPlanRev: 'Rev 1',
      samplingFrequency: '5/hr',
      dataType: 'variable',
      chartType: 'xbar-r',
      subgroupSize: 5,
      nominal: 12.6,
      usl: 12.9,
      lsl: 12.3,
      gauge: {
        gaugeId: 'G-1',
        gaugeName: 'Fluke',
        calibrationDue: '2027-01-01',
        gageRRPercent: 5,
        ndc: 15,
        resolution: 0.001,
      },
    },
    subgroups: [],
    frozenLimits: { isLocked: false, primaryCL: 0, primaryUCL: 0, primaryLCL: 0 },
    nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
    auditLog: [],
    updatedAt: '2026-12-22',
    ...overrides,
  };
}

describe('SPC Constants Table', () => {
  it('matches ASTM STP-15D / AIAG values for n=5 and n=10', () => {
    const c5 = getSpcConstants(5);
    expect(c5.A2).toBeCloseTo(0.577, 3);
    expect(c5.D3).toBe(0);
    expect(c5.D4).toBeCloseTo(2.114, 3);
    expect(c5.d2).toBeCloseTo(2.326, 3);
    expect(c5.c4).toBeCloseTo(0.94, 4);

    const c10 = getSpcConstants(10);
    expect(c10.A2).toBeCloseTo(0.308, 3);
    expect(c10.D3).toBeCloseTo(0.223, 3);
    expect(c10.D4).toBeCloseTo(1.777, 3);
  });

  it('computes analytical c4, A3, B3, B4 accurately for n > 25', () => {
    const c30 = getSpcConstants(30);
    // Reference c4(30) = 0.99142
    expect(c30.c4).toBeCloseTo(0.9914, 3);
    expect(c30.B3).toBeGreaterThan(0.5);
    expect(c30.B4).toBeLessThan(1.45);
  });
});

describe('Chart Auto-Recommendation', () => {
  it('recommends correct charts for variable and attribute data', () => {
    expect(recommendChartType('variable', 1).chartType).toBe('i-mr');
    expect(recommendChartType('variable', 5).chartType).toBe('xbar-r');
    expect(recommendChartType('variable', 15).chartType).toBe('xbar-s');
    expect(recommendChartType('attribute_defective', 100, true).chartType).toBe('p');
    expect(recommendChartType('attribute_defective', 100, false).chartType).toBe('np');
    expect(recommendChartType('attribute_defects', 1, false).chartType).toBe('c');
    expect(recommendChartType('attribute_defects', 10, true).chartType).toBe('u');
  });
});

describe('Variable Control Charts & Capability', () => {
  it('computes Xbar-R control limits and Cp/Cpk/Pp/Ppk/Cpm accurately', () => {
    const subgroups = [
      [12.58, 12.61, 12.60, 12.59, 12.62], // mean=12.60, R=0.04
      [12.60, 12.62, 12.58, 12.61, 12.59], // mean=12.60, R=0.04
      [12.57, 12.60, 12.63, 12.59, 12.61], // mean=12.60, R=0.06
      [12.61, 12.59, 12.60, 12.62, 12.58], // mean=12.60, R=0.04
    ].map((readings, i) => ({
      id: `sg-${i + 1}`,
      index: i + 1,
      timestamp: `2026-12-22 0${i + 8}:00`,
      shift: 'Shift 1' as const,
      operator: 'Op',
      machineId: 'M1',
      lotNumber: 'L1',
      readings,
    }));

    const study = makeStudy({ subgroups });
    const res = analyzeStudy(study);

    // Xdoublebar = 12.60, Rbar = 0.045
    expect(res.primaryCL).toBeCloseTo(12.6, 5);
    expect(res.secondaryCL).toBeCloseTo(0.045, 5);
    // UCL_X = 12.60 + 0.577 * 0.045 = 12.625965
    expect(res.primaryUCL).toBeCloseTo(12.6 + 0.577 * 0.045, 5);
    expect(res.primaryLCL).toBeCloseTo(12.6 - 0.577 * 0.045, 5);
    // UCL_R = 2.114 * 0.045 = 0.09513, LCL_R = 0
    expect(res.secondaryUCL).toBeCloseTo(2.114 * 0.045, 5);
    expect(res.secondaryLCL).toBe(0);

    // sigma_within = 0.045 / 2.326 = 0.0193465
    expect(res.capability?.sigmaWithin).toBeCloseTo(0.045 / 2.326, 5);
    // Cp = (12.9 - 12.3) / (6 * sigma_within)
    expect(res.capability?.cp).toBeCloseTo(0.6 / (6 * (0.045 / 2.326)), 3);
    expect(res.capability?.cpk).toBeCloseTo(res.capability!.cp!, 3);
    expect(res.capability?.capabilityRating).toBe('highly_capable');
  });

  it('computes I-MR chart limits accurately', () => {
    const vals = [10, 12, 11, 13, 12]; // mean = 11.6, MRs = [2, 1, 2, 1], MRbar = 1.5
    const study = makeStudy({
      subgroups: vals.map((v, i) => ({
        id: `i-${i}`,
        index: i + 1,
        timestamp: '2026-12-22',
        shift: 'Shift 1',
        operator: 'Op',
        machineId: 'M1',
        lotNumber: 'L1',
        readings: [v],
      })),
    });
    study.metadata.chartType = 'i-mr';
    study.metadata.subgroupSize = 1;

    const res = analyzeStudy(study);
    expect(res.primaryCL).toBeCloseTo(11.6, 5);
    expect(res.secondaryCL).toBeCloseTo(1.5, 5);
    expect(res.primaryUCL).toBeCloseTo(11.6 + (3 / 1.128) * 1.5, 4);
    expect(res.secondaryUCL).toBeCloseTo(3.267 * 1.5, 4);
  });

  it('computes p-chart variable control limits accurately', () => {
    const study = makeStudy({
      subgroups: [
        { id: '1', index: 1, timestamp: 't1', shift: 'Shift 1', operator: 'A', machineId: 'M', lotNumber: 'L', readings: [], sampleSize: 100, defectCount: 5 },
        { id: '2', index: 2, timestamp: 't2', shift: 'Shift 1', operator: 'A', machineId: 'M', lotNumber: 'L', readings: [], sampleSize: 400, defectCount: 20 },
      ],
    });
    study.metadata.dataType = 'attribute_defective';
    study.metadata.chartType = 'p';

    const res = analyzeStudy(study);
    // pBar = 25 / 500 = 0.05
    expect(res.primaryCL).toBeCloseTo(0.05, 5);
    // Point 1 (n=100) has wider UCL than Point 2 (n=400)
    expect(res.points[0].primaryUCL).toBeGreaterThan(res.points[1].primaryUCL);
    expect(res.points[0].primaryUCL).toBeCloseTo(0.05 + 3 * Math.sqrt((0.05 * 0.95) / 100), 5);
    expect(res.points[1].primaryUCL).toBeCloseTo(0.05 + 3 * Math.sqrt((0.05 * 0.95) / 400), 5);
  });

  it('respects frozen/locked control limits when new shifted data arrives', () => {
    const study = makeStudy({
      subgroups: [
        { id: '1', index: 1, timestamp: 't1', shift: 'Shift 1', operator: 'A', machineId: 'M', lotNumber: 'L', readings: [12.6, 12.6, 12.6, 12.6, 12.6] },
        { id: '2', index: 2, timestamp: 't2', shift: 'Shift 1', operator: 'A', machineId: 'M', lotNumber: 'L', readings: [12.9, 12.9, 12.9, 12.9, 12.9] },
      ],
      frozenLimits: {
        isLocked: true,
        primaryCL: 12.6,
        primaryUCL: 12.66,
        primaryLCL: 12.54,
        secondaryCL: 0.04,
        secondaryUCL: 0.085,
        secondaryLCL: 0,
      },
    });
    const res = analyzeStudy(study);
    expect(res.primaryUCL).toBe(12.66);
    expect(res.points[1].violations.some((v) => v.ruleNumber === 1)).toBe(true);
  });
});

describe('Nelson Rules Engine (All 8 Rules)', () => {
  function makePoints(values: number[], cl = 0, sigma = 1): ComputedPoint[] {
    return values.map((v, i) => ({
      subgroupId: `p-${i + 1}`,
      index: i + 1,
      timestamp: 't',
      shift: 'Shift 1',
      operator: 'Op',
      machineId: 'M',
      lotNumber: 'L',
      excluded: false,
      readings: [v],
      sampleSize: 1,
      primaryValue: v,
      primaryCL: cl,
      primaryUCL: cl + 3 * sigma,
      primaryLCL: cl - 3 * sigma,
      secondaryValue: null,
      secondaryUCL: null,
      secondaryCL: null,
      secondaryLCL: null,
      zone: 'CL',
      violations: [],
      hasReactionPlan: false,
    }));
  }

  it('detects Rule 1 (>3 sigma), Rule 2 (9 same side), Rule 3 (6 trending)', () => {
    const r1 = evaluateNelsonRules(makePoints([0, 0.2, 3.5]), DEFAULT_NELSON_CONFIG);
    expect(r1.some((v) => v.ruleNumber === 1 && v.subgroupIndex === 3)).toBe(true);

    const r2 = evaluateNelsonRules(
      makePoints([0.2, 0.3, 0.1, 0.4, 0.2, 0.5, 0.1, 0.3, 0.2]),
      DEFAULT_NELSON_CONFIG
    );
    expect(r2.some((v) => v.ruleNumber === 2 && v.subgroupIndex === 9)).toBe(true);

    const r3 = evaluateNelsonRules(makePoints([-0.5, -0.2, 0.1, 0.4, 0.7, 1.0]), DEFAULT_NELSON_CONFIG);
    expect(r3.some((v) => v.ruleNumber === 3 && v.subgroupIndex === 6)).toBe(true);
  });

  it('detects Rule 4 (14 alternating), Rule 5 (2 of 3 >2σ), Rule 6 (4 of 5 >1σ)', () => {
    const r4 = evaluateNelsonRules(
      makePoints([0.5, -0.5, 0.6, -0.4, 0.7, -0.3, 0.5, -0.5, 0.4, -0.6, 0.5, -0.4, 0.6, -0.5]),
      DEFAULT_NELSON_CONFIG
    );
    expect(r4.some((v) => v.ruleNumber === 4 && v.subgroupIndex === 14)).toBe(true);

    const r5 = evaluateNelsonRules(makePoints([2.2, 0.5, 2.4]), DEFAULT_NELSON_CONFIG);
    expect(r5.some((v) => v.ruleNumber === 5 && v.subgroupIndex === 3)).toBe(true);

    const r6 = evaluateNelsonRules(makePoints([1.2, 1.4, 0.3, 1.5, 1.1]), DEFAULT_NELSON_CONFIG);
    expect(r6.some((v) => v.ruleNumber === 6 && v.subgroupIndex === 5)).toBe(true);
  });

  it('detects Rule 7 (15 in Zone C) and Rule 8 (8 outside Zone C)', () => {
    const r7 = evaluateNelsonRules(
      makePoints(Array.from({ length: 15 }, (_, i) => (i % 2 === 0 ? 0.3 : -0.3))),
      DEFAULT_NELSON_CONFIG
    );
    expect(r7.some((v) => v.ruleNumber === 7 && v.subgroupIndex === 15)).toBe(true);

    const r8 = evaluateNelsonRules(
      makePoints([1.3, -1.4, 1.5, -1.2, 1.6, -1.5, 1.2, -1.3]),
      DEFAULT_NELSON_CONFIG
    );
    expect(r8.some((v) => v.ruleNumber === 8 && v.subgroupIndex === 8)).toBe(true);
  });
});

describe('Normality & Statistical Math', () => {
  it('evaluates normalCDF accurately', () => {
    expect(normalCDF(0)).toBeCloseTo(0.5, 6);
    expect(normalCDF(1.959964)).toBeCloseTo(0.975, 4);
    expect(normalCDF(-3)).toBeCloseTo(0.0013499, 5);
  });

  it('passes Anderson-Darling normality for symmetric Gaussian-like data and rejects heavily bimodal data', () => {
    const normalSample = [
      12.51, 12.54, 12.56, 12.57, 12.58, 12.59, 12.60, 12.60, 12.61, 12.62,
      12.63, 12.64, 12.66, 12.69, 12.55, 12.65, 12.58, 12.62, 12.59, 12.61,
    ];
    const resNormal = computeNormality(normalSample);
    expect(resNormal).not.toBeNull();
    expect(resNormal!.isNormal).toBe(true);
    expect(resNormal!.pValue).toBeGreaterThan(0.05);

    const bimodalSample = [
      10, 10.1, 10, 10.2, 10.1, 10, 10.1, 10.2,
      20, 20.1, 20, 20.2, 20.1, 20, 20.1, 20.2,
    ];
    const resBimodal = computeNormality(bimodalSample);
    expect(resBimodal!.isNormal).toBe(false);
    expect(resBimodal!.pValue).toBeLessThan(0.05);
  });
});

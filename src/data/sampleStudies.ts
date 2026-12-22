import { SpcStudy, SubgroupRecord } from '../types/spc';
import { DEFAULT_NELSON_CONFIG } from '../engine/nelsonRules';

// Deterministic PRNG for realistic, reproducible industrial datasets
function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNorm(rng: () => number, mean: number, sd: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * sd;
}

function formatTs(baseDate: Date, hoursOffset: number): string {
  const d = new Date(baseDate.getTime() + hoursOffset * 3600 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function shiftForHour(hourOffset: number): 'Shift 1' | 'Shift 2' | 'Shift 3' {
  const h = (8 + hourOffset) % 24;
  if (h >= 6 && h < 14) return 'Shift 1';
  if (h >= 14 && h < 22) return 'Shift 2';
  return 'Shift 3';
}

function build496PStudy(): SpcStudy {
  const rng = mulberry32(4962026);
  const baseDate = new Date(2026, 11, 10, 8, 0);
  const operators = ['M. Chen', 'S. Alvarez', 'K. Patel'];
  const subgroups: SubgroupRecord[] = [];

  for (let i = 1; i <= 28; i++) {
    // Stable process around 12.60 ohm, sigma ~ 0.048 ohm (Cpk ~ 2.08),
    // with a mild lot drift at subgroups 23-24 and a clear special cause spike at subgroup 26
    let mu = 12.602;
    let sd = 0.046;
    if (i === 26) {
      mu = 12.745; // triggers Rule 1 (> UCL)
      sd = 0.052;
    } else if (i === 19) {
      mu = 12.61;
      sd = 0.095; // slightly elevated range
    }

    const readings: number[] = [];
    for (let j = 0; j < 5; j++) {
      readings.push(Number(randNorm(rng, mu, sd).toFixed(3)));
    }

    const sg: SubgroupRecord = {
      id: `sg-496p-${i}`,
      index: i,
      timestamp: formatTs(baseDate, (i - 1) * 2),
      shift: shiftForHour((i - 1) * 2),
      operator: operators[(i - 1) % operators.length],
      machineId: 'WIND-04',
      lotNumber: i <= 15 ? 'LOT-2612-A' : i <= 24 ? 'LOT-2612-B' : 'LOT-2612-C',
      readings,
    };

    if (i === 26) {
      sg.notes = 'Resistance spike detected during coil winding tension check.';
      sg.reactionPlan = {
        id: 'rp-496p-26',
        rootCause: 'Wire tensioner brake pad glazed on spool change for LOT-2612-C.',
        containmentAction: 'Quarantined 45 coils produced since subgroup 25 for 100% 4-wire ohm test.',
        correctiveAction: 'Replaced tensioner felt pad, recalibrated tension to 1.8 N, verified next 5 pcs.',
        status: 'investigating',
        loggedBy: 'Marcus Chen',
        loggedByRole: 'operator',
        loggedAt: formatTs(baseDate, (i - 1) * 2 + 0.5),
      };
    }

    subgroups.push(sg);
  }

  return {
    id: 'study-496p',
    metadata: {
      partNumber: '496P',
      partName: 'Precision Solenoid Coil Assembly',
      characteristic: 'Electrical Resistance',
      uom: 'Ω',
      processStep: 'OP-40 Final Winding & Continuity Test',
      customer: 'Apex Automotive Tier-1',
      controlPlanRev: 'CP-496P-Rev04 (IATF 16949)',
      samplingFrequency: '5 consecutive pcs / 2 hrs',
      dataType: 'variable',
      chartType: 'xbar-r',
      subgroupSize: 5,
      nominal: 12.6,
      usl: 12.9,
      lsl: 12.3,
      gauge: {
        gaugeId: 'DMM-8846A-04',
        gaugeName: 'Fluke 8846A 6.5-Digit 4-Wire Milliohmmeter',
        calibrationDue: '2027-06-15',
        gageRRPercent: 7.4,
        ndc: 18,
        resolution: 0.001,
      },
    },
    subgroups,
    frozenLimits: {
      isLocked: false,
      primaryCL: 12.6,
      primaryUCL: 12.66,
      primaryLCL: 12.54,
    },
    nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
    auditLog: [
      {
        id: 'aud-1',
        timestamp: '2026-12-10 07:45',
        user: 'Dr. Elena Vance',
        role: 'quality_engineer',
        action: 'STUDY_CREATED',
        details: 'Initialized X̄-R control study for Part 496P (12.6 ± 0.3 Ω, n=5).',
      },
      {
        id: 'aud-2',
        timestamp: '2026-12-12 10:30',
        user: 'Marcus Chen',
        role: 'operator',
        action: 'REACTION_LOGGED',
        subgroupIndex: 26,
        details: 'Logged reaction plan for Subgroup #26 Rule 1 violation (Wire tensioner glazed).',
      },
    ],
    updatedAt: '2026-12-12 14:00',
  };
}

function buildCncXbarSStudy(): SpcStudy {
  const rng = mulberry32(882101);
  const baseDate = new Date(2026, 11, 14, 6, 0);
  const subgroups: SubgroupRecord[] = [];

  for (let i = 1; i <= 22; i++) {
    // Gradual tool wear trend on last 6 subgroups to showcase Rule 3 (Trend)
    const drift = i >= 17 ? (i - 16) * 0.0028 : 0;
    const readings: number[] = [];
    for (let j = 0; j < 12; j++) {
      readings.push(Number(randNorm(rng, 42.001 + drift, 0.0055).toFixed(4)));
    }
    subgroups.push({
      id: `sg-cnc-${i}`,
      index: i,
      timestamp: formatTs(baseDate, (i - 1) * 1.5),
      shift: shiftForHour((i - 1) * 1.5),
      operator: i % 2 === 0 ? 'J. Kowalski' : 'A. Nair',
      machineId: 'CNC-MAZAK-02',
      lotNumber: 'HT-9041',
      readings,
    });
  }

  return {
    id: 'study-cnc-882',
    metadata: {
      partNumber: 'CNC-882',
      partName: 'Hydraulic Valve Housing',
      characteristic: 'Main Bore Inner Diameter',
      uom: 'mm',
      processStep: 'OP-20 Finish Reaming (Auto Air-Gauge)',
      customer: 'Vortex Fluid Power',
      controlPlanRev: 'CP-882-Rev02',
      samplingFrequency: '12 consecutive pcs / 90 min',
      dataType: 'variable',
      chartType: 'xbar-s',
      subgroupSize: 12,
      nominal: 42.0,
      usl: 42.025,
      lsl: 41.975,
      gauge: {
        gaugeId: 'AIR-G-12',
        gaugeName: 'Marposs M1 Star Air Bore Plug',
        calibrationDue: '2027-04-01',
        gageRRPercent: 8.9,
        ndc: 14,
        resolution: 0.0005,
      },
    },
    subgroups,
    frozenLimits: {
      isLocked: false,
      primaryCL: 42.0,
      primaryUCL: 42.005,
      primaryLCL: 41.995,
    },
    nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
    auditLog: [
      {
        id: 'aud-cnc-1',
        timestamp: '2026-12-14 05:50',
        user: 'Dr. Elena Vance',
        role: 'quality_engineer',
        action: 'STUDY_CREATED',
        details: 'Initialized X̄-S high-volume gauging study (n=12).',
      },
    ],
    updatedAt: '2026-12-15 16:00',
  };
}

function buildIMRStudy(): SpcStudy {
  const rng = mulberry32(10455);
  const baseDate = new Date(2026, 11, 1, 9, 0);
  const subgroups: SubgroupRecord[] = [];

  for (let i = 1; i <= 25; i++) {
    const val = Number(randNorm(rng, 450.5, 4.2).toFixed(1));
    subgroups.push({
      id: `sg-chem-${i}`,
      index: i,
      timestamp: formatTs(baseDate, (i - 1) * 12),
      shift: i % 2 === 1 ? 'Shift 1' : 'Shift 2',
      operator: 'Lab Tech R. Gomez',
      machineId: 'REACTOR-03',
      lotNumber: `B-2612-${String(i).padStart(2, '0')}`,
      readings: [val],
    });
  }

  return {
    id: 'study-chem-104',
    metadata: {
      partNumber: 'CHEM-104',
      partName: 'Epoxy Encapsulation Resin',
      characteristic: 'Dynamic Viscosity @ 25°C',
      uom: 'cP',
      processStep: 'Batch Blending QA Release',
      customer: 'Internal Electronics Div.',
      controlPlanRev: 'CP-CHEM-11',
      samplingFrequency: '1 composite sample / batch',
      dataType: 'variable',
      chartType: 'i-mr',
      subgroupSize: 1,
      mrSpan: 2,
      nominal: 450,
      usl: 470,
      lsl: 430,
      gauge: {
        gaugeId: 'VISC-DV2T-01',
        gaugeName: 'Brookfield DV2T Viscometer',
        calibrationDue: '2027-02-28',
        gageRRPercent: 11.2,
        ndc: 11,
        resolution: 0.1,
      },
    },
    subgroups,
    frozenLimits: {
      isLocked: false,
      primaryCL: 450,
      primaryUCL: 463,
      primaryLCL: 437,
    },
    nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
    auditLog: [
      {
        id: 'aud-chem-1',
        timestamp: '2026-12-01 08:30',
        user: 'Dr. Elena Vance',
        role: 'quality_engineer',
        action: 'STUDY_CREATED',
        details: 'Created I-MR chart for batch resin viscosity monitoring.',
      },
    ],
    updatedAt: '2026-12-13 09:00',
  };
}

function buildPChartStudy(): SpcStudy {
  const rng = mulberry32(7799);
  const baseDate = new Date(2026, 11, 5, 7, 0);
  const subgroups: SubgroupRecord[] = [];

  for (let i = 1; i <= 22; i++) {
    const sampleSize = Math.round(250 + rng() * 250);
    // ~2.2% baseline defect rate, spike at lot 18 (~6.5%)
    const rate = i === 18 ? 0.068 : 0.022;
    let defectCount = 0;
    for (let k = 0; k < sampleSize; k++) {
      if (rng() < rate) defectCount++;
    }
    subgroups.push({
      id: `sg-pcb-${i}`,
      index: i,
      timestamp: formatTs(baseDate, (i - 1) * 8),
      shift: shiftForHour((i - 1) * 8),
      operator: i % 2 === 0 ? 'T. Nguyen' : 'L. Brooks',
      machineId: 'AOI-LINE-02',
      lotNumber: `SMT-${2600 + i}`,
      readings: [],
      sampleSize,
      defectCount,
    });
  }

  return {
    id: 'study-pcb-p',
    metadata: {
      partNumber: 'PCB-SMT-09',
      partName: 'ECU Main Controller Board',
      characteristic: 'AOI Solder Joint Reject Rate',
      uom: 'proportion',
      processStep: 'OP-65 Reflow & Automated Optical Inspection',
      customer: 'Helios EV Systems',
      controlPlanRev: 'CP-SMT-09-Rev03',
      samplingFrequency: '100% AOI per shift lot',
      dataType: 'attribute_defective',
      chartType: 'p',
      subgroupSize: 350,
      nominal: null,
      usl: null,
      lsl: null,
      gauge: {
        gaugeId: 'AOI-KOHYOUNG-02',
        gaugeName: 'Koh Young Zenith 3D AOI',
        calibrationDue: '2027-08-20',
        gageRRPercent: 4.5,
        ndc: 20,
        resolution: 1,
      },
    },
    subgroups,
    frozenLimits: {
      isLocked: false,
      primaryCL: 0.022,
      primaryUCL: 0.045,
      primaryLCL: 0,
    },
    nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
    auditLog: [
      {
        id: 'aud-pcb-1',
        timestamp: '2026-12-05 06:45',
        user: 'Dr. Elena Vance',
        role: 'quality_engineer',
        action: 'STUDY_CREATED',
        details: 'Initialized variable-n p-chart for SMT AOI solder inspection.',
      },
    ],
    updatedAt: '2026-12-12 15:00',
  };
}

export function createInitialStudies(): SpcStudy[] {
  return [
    build496PStudy(),
    buildCncXbarSStudy(),
    buildIMRStudy(),
    buildPChartStudy(),
  ];
}

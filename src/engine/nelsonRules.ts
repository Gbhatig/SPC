import { ComputedPoint, NelsonRuleConfig, RuleViolation } from '../types/spc';

export const DEFAULT_NELSON_CONFIG: NelsonRuleConfig = {
  rule1: true,
  rule2: true,
  rule3: true,
  rule4: true,
  rule5: true,
  rule6: true,
  rule7: true,
  rule8: true,
};

export const WESTERN_ELECTRIC_CONFIG: NelsonRuleConfig = {
  rule1: true,
  rule2: true,
  rule3: false,
  rule4: false,
  rule5: true,
  rule6: true,
  rule7: false,
  rule8: false,
};

export interface NelsonRuleMeta {
  key: keyof NelsonRuleConfig;
  number: number;
  name: string;
  condition: string;
  interpretation: string;
  severity: 'critical' | 'warning';
}

export const NELSON_RULES_META: NelsonRuleMeta[] = [
  {
    key: 'rule1',
    number: 1,
    name: 'Beyond Limits',
    condition: '1 point > 3σ from center line',
    interpretation: 'Major sudden shift, outlier, or measurement error',
    severity: 'critical',
  },
  {
    key: 'rule2',
    number: 2,
    name: 'Shift / Run',
    condition: '9 points in a row on same side of center line',
    interpretation: 'Sustained shift in process mean',
    severity: 'warning',
  },
  {
    key: 'rule3',
    number: 3,
    name: 'Trend',
    condition: '6 points in a row steadily increasing or decreasing',
    interpretation: 'Tool wear, thermal drift, or fatigue',
    severity: 'warning',
  },
  {
    key: 'rule4',
    number: 4,
    name: 'Alternating',
    condition: '14 points in a row alternating up and down',
    interpretation: 'Over-adjustment (tampering) or 2 alternating streams',
    severity: 'warning',
  },
  {
    key: 'rule5',
    number: 5,
    name: 'Zone A Warning',
    condition: '2 out of 3 consecutive points > 2σ (same side)',
    interpretation: 'Early indicator of process mean shift',
    severity: 'warning',
  },
  {
    key: 'rule6',
    number: 6,
    name: 'Zone B Warning',
    condition: '4 out of 5 consecutive points > 1σ (same side)',
    interpretation: 'Moderate sustained shift away from center',
    severity: 'warning',
  },
  {
    key: 'rule7',
    number: 7,
    name: 'Stratification',
    condition: '15 points in a row within ±1σ (Zone C)',
    interpretation: 'Control limits too wide or mixed subgroup streams',
    severity: 'warning',
  },
  {
    key: 'rule8',
    number: 8,
    name: 'Mixture',
    condition: '8 points in a row > 1σ on either side (none in Zone C)',
    interpretation: 'Two distinct populations or machines mixed',
    severity: 'warning',
  },
];

export function classifyZone(z: number): ComputedPoint['zone'] {
  if (Math.abs(z) < 1e-12) return 'CL';
  if (z > 3) return 'BEYOND+';
  if (z < -3) return 'BEYOND-';
  if (z > 2) return 'A+';
  if (z < -2) return 'A-';
  if (z > 1) return 'B+';
  if (z < -1) return 'B-';
  return z > 0 ? 'C+' : 'C-';
}

/**
 * Evaluates all 8 Nelson Rules on active (non-excluded) primary chart points,
 * plus out-of-control checks on the secondary chart (R, S, MR).
 * Mutates each point's `violations` and `zone` in place and returns the flat list of violations.
 */
export function evaluateNelsonRules(
  points: ComputedPoint[],
  config: NelsonRuleConfig
): RuleViolation[] {
  const allViolations: RuleViolation[] = [];

  // Compute z-score for every point using its local sigma = (UCL - CL)/3
  const zScores: number[] = points.map((pt) => {
    const sigma = (pt.primaryUCL - pt.primaryCL) / 3;
    if (sigma <= 1e-12) {
      return pt.primaryValue === pt.primaryCL ? 0 : pt.primaryValue > pt.primaryCL ? 4 : -4;
    }
    return (pt.primaryValue - pt.primaryCL) / sigma;
  });

  // Assign zone for every point (even excluded ones, for tooltip display)
  points.forEach((pt, idx) => {
    pt.zone = classifyZone(zScores[idx]);
    pt.violations = [];
  });

  // Filter active (non-excluded) indices for sequential rule evaluation
  const activeIndices: number[] = [];
  points.forEach((pt, idx) => {
    if (!pt.excluded) activeIndices.push(idx);
  });

  const pushViolation = (ptIdx: number, v: Omit<RuleViolation, 'subgroupId' | 'subgroupIndex'>) => {
    const pt = points[ptIdx];
    const full: RuleViolation = {
      ...v,
      subgroupId: pt.subgroupId,
      subgroupIndex: pt.index,
    };
    pt.violations.push(full);
    allViolations.push(full);
  };

  for (let a = 0; a < activeIndices.length; a++) {
    const idx = activeIndices[a];
    const pt = points[idx];
    const z = zScores[idx];

    // Rule 1: 1 point beyond 3 sigma (or strictly beyond UCL/LCL)
    if (config.rule1) {
      if (pt.primaryValue > pt.primaryUCL || pt.primaryValue < pt.primaryLCL) {
        pushViolation(idx, {
          ruleNumber: 1,
          ruleName: 'Rule 1: Beyond Limits',
          description:
            pt.primaryValue > pt.primaryUCL
              ? `Point exceeds UCL (${pt.primaryUCL.toFixed(4)})`
              : `Point falls below LCL (${pt.primaryLCL.toFixed(4)})`,
          severity: 'critical',
          chart: 'primary',
        });
      }
    }

    // Rule 2: 9 points in a row on same side of center line
    if (config.rule2 && a >= 8) {
      const windowZ = activeIndices.slice(a - 8, a + 1).map((i) => zScores[i]);
      const allAbove = windowZ.every((v) => v > 0);
      const allBelow = windowZ.every((v) => v < 0);
      if (allAbove || allBelow) {
        pushViolation(idx, {
          ruleNumber: 2,
          ruleName: 'Rule 2: Shift / Run',
          description: `9 consecutive points ${allAbove ? 'above' : 'below'} center line`,
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 3: 6 points in a row steadily increasing or steadily decreasing
    if (config.rule3 && a >= 5) {
      const windowVals = activeIndices.slice(a - 5, a + 1).map((i) => points[i].primaryValue);
      let inc = true;
      let dec = true;
      for (let k = 1; k < windowVals.length; k++) {
        if (windowVals[k] <= windowVals[k - 1]) inc = false;
        if (windowVals[k] >= windowVals[k - 1]) dec = false;
      }
      if (inc || dec) {
        pushViolation(idx, {
          ruleNumber: 3,
          ruleName: 'Rule 3: Trend',
          description: `6 consecutive points steadily ${inc ? 'increasing' : 'decreasing'}`,
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 4: 14 points in a row alternating up and down
    if (config.rule4 && a >= 13) {
      const windowVals = activeIndices.slice(a - 13, a + 1).map((i) => points[i].primaryValue);
      let alternating = true;
      for (let k = 1; k < windowVals.length - 1; k++) {
        const d1 = windowVals[k] - windowVals[k - 1];
        const d2 = windowVals[k + 1] - windowVals[k];
        if (d1 === 0 || d2 === 0 || d1 * d2 >= 0) {
          alternating = false;
          break;
        }
      }
      if (alternating) {
        pushViolation(idx, {
          ruleNumber: 4,
          ruleName: 'Rule 4: Alternating',
          description: '14 consecutive points alternating up and down',
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 5: 2 out of 3 consecutive points > 2 sigma on same side
    if (config.rule5 && a >= 2) {
      const windowZ = activeIndices.slice(a - 2, a + 1).map((i) => zScores[i]);
      const posCount = windowZ.filter((v) => v > 2).length;
      const negCount = windowZ.filter((v) => v < -2).length;
      if ((posCount >= 2 && z > 2) || (negCount >= 2 && z < -2)) {
        pushViolation(idx, {
          ruleNumber: 5,
          ruleName: 'Rule 5: Zone A Warning',
          description: `2 of 3 points > 2σ ${z > 0 ? 'above' : 'below'} center line`,
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 6: 4 out of 5 consecutive points > 1 sigma on same side
    if (config.rule6 && a >= 4) {
      const windowZ = activeIndices.slice(a - 4, a + 1).map((i) => zScores[i]);
      const posCount = windowZ.filter((v) => v > 1).length;
      const negCount = windowZ.filter((v) => v < -1).length;
      if ((posCount >= 4 && z > 1) || (negCount >= 4 && z < -1)) {
        pushViolation(idx, {
          ruleNumber: 6,
          ruleName: 'Rule 6: Zone B Warning',
          description: `4 of 5 points > 1σ ${z > 0 ? 'above' : 'below'} center line`,
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 7: 15 points in a row within +/- 1 sigma (Zone C)
    if (config.rule7 && a >= 14) {
      const windowZ = activeIndices.slice(a - 14, a + 1).map((i) => zScores[i]);
      if (windowZ.every((v) => Math.abs(v) < 1)) {
        pushViolation(idx, {
          ruleNumber: 7,
          ruleName: 'Rule 7: Stratification',
          description: '15 consecutive points within ±1σ (Zone C)',
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Rule 8: 8 points in a row > 1 sigma on either side (none in Zone C)
    if (config.rule8 && a >= 7) {
      const windowZ = activeIndices.slice(a - 7, a + 1).map((i) => zScores[i]);
      if (windowZ.every((v) => Math.abs(v) > 1)) {
        pushViolation(idx, {
          ruleNumber: 8,
          ruleName: 'Rule 8: Mixture',
          description: '8 consecutive points outside ±1σ (none in Zone C)',
          severity: 'warning',
          chart: 'primary',
        });
      }
    }

    // Secondary chart out-of-control check (R, S, MR)
    if (
      pt.secondaryValue !== null &&
      pt.secondaryUCL !== null &&
      pt.secondaryLCL !== null
    ) {
      if (pt.secondaryValue > pt.secondaryUCL) {
        pushViolation(idx, {
          ruleNumber: 0,
          ruleName: 'Dispersion OOC (High)',
          description: `Variation (${pt.secondaryValue.toFixed(4)}) exceeds UCL (${pt.secondaryUCL.toFixed(4)})`,
          severity: 'critical',
          chart: 'secondary',
        });
      } else if (pt.secondaryLCL > 0 && pt.secondaryValue < pt.secondaryLCL) {
        pushViolation(idx, {
          ruleNumber: 0,
          ruleName: 'Dispersion OOC (Low)',
          description: `Variation (${pt.secondaryValue.toFixed(4)}) below LCL (${pt.secondaryLCL.toFixed(4)})`,
          severity: 'warning',
          chart: 'secondary',
        });
      }
    }
  }

  return allViolations;
}

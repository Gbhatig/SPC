/**
 * Standard SPC Control Chart Constants
 * Source: ASTM STP-15D / AIAG Statistical Process Control (SPC) Reference Manual (2nd Ed.)
 * Covers exact tabulated values for n = 2..25 and analytical Gamma-function computation for n > 25.
 */

export interface SpcConstantsRow {
  n: number;
  A2: number | null; // R-chart is typically used for n <= 10 (tabulated up to 25)
  A3: number;
  B3: number;
  B4: number;
  D3: number | null;
  D4: number | null;
  d2: number | null;
  c4: number;
}

export const SPC_CONSTANTS_TABLE: Record<number, SpcConstantsRow> = {
  2:  { n: 2,  A2: 1.880, A3: 2.659, B3: 0.000, B4: 3.267, D3: 0.000, D4: 3.267, d2: 1.128, c4: 0.7979 },
  3:  { n: 3,  A2: 1.023, A3: 1.954, B3: 0.000, B4: 2.568, D3: 0.000, D4: 2.574, d2: 1.693, c4: 0.8862 },
  4:  { n: 4,  A2: 0.729, A3: 1.628, B3: 0.000, B4: 2.266, D3: 0.000, D4: 2.282, d2: 2.059, c4: 0.9213 },
  5:  { n: 5,  A2: 0.577, A3: 1.427, B3: 0.000, B4: 2.089, D3: 0.000, D4: 2.114, d2: 2.326, c4: 0.9400 },
  6:  { n: 6,  A2: 0.483, A3: 1.287, B3: 0.030, B4: 1.970, D3: 0.000, D4: 2.004, d2: 2.534, c4: 0.9515 },
  7:  { n: 7,  A2: 0.419, A3: 1.182, B3: 0.118, B4: 1.882, D3: 0.076, D4: 1.924, d2: 2.704, c4: 0.9594 },
  8:  { n: 8,  A2: 0.373, A3: 1.099, B3: 0.185, B4: 1.815, D3: 0.136, D4: 1.864, d2: 2.847, c4: 0.9650 },
  9:  { n: 9,  A2: 0.337, A3: 1.032, B3: 0.239, B4: 1.761, D3: 0.184, D4: 1.816, d2: 2.970, c4: 0.9693 },
  10: { n: 10, A2: 0.308, A3: 0.975, B3: 0.284, B4: 1.716, D3: 0.223, D4: 1.777, d2: 3.078, c4: 0.9727 },
  11: { n: 11, A2: 0.285, A3: 0.927, B3: 0.321, B4: 1.679, D3: 0.256, D4: 1.744, d2: 3.173, c4: 0.9754 },
  12: { n: 12, A2: 0.266, A3: 0.886, B3: 0.354, B4: 1.646, D3: 0.283, D4: 1.717, d2: 3.258, c4: 0.9776 },
  13: { n: 13, A2: 0.249, A3: 0.850, B3: 0.382, B4: 1.618, D3: 0.307, D4: 1.693, d2: 3.336, c4: 0.9794 },
  14: { n: 14, A2: 0.235, A3: 0.817, B3: 0.406, B4: 1.594, D3: 0.328, D4: 1.672, d2: 3.407, c4: 0.9810 },
  15: { n: 15, A2: 0.223, A3: 0.789, B3: 0.428, B4: 1.572, D3: 0.347, D4: 1.653, d2: 3.472, c4: 0.9823 },
  16: { n: 16, A2: 0.212, A3: 0.763, B3: 0.448, B4: 1.552, D3: 0.363, D4: 1.637, d2: 3.532, c4: 0.9835 },
  17: { n: 17, A2: 0.203, A3: 0.739, B3: 0.466, B4: 1.534, D3: 0.378, D4: 1.622, d2: 3.588, c4: 0.9845 },
  18: { n: 18, A2: 0.194, A3: 0.718, B3: 0.482, B4: 1.518, D3: 0.391, D4: 1.608, d2: 3.640, c4: 0.9854 },
  19: { n: 19, A2: 0.187, A3: 0.698, B3: 0.497, B4: 1.503, D3: 0.403, D4: 1.597, d2: 3.689, c4: 0.9862 },
  20: { n: 20, A2: 0.180, A3: 0.680, B3: 0.510, B4: 1.490, D3: 0.415, D4: 1.585, d2: 3.735, c4: 0.9869 },
  21: { n: 21, A2: 0.173, A3: 0.663, B3: 0.523, B4: 1.477, D3: 0.425, D4: 1.575, d2: 3.778, c4: 0.9876 },
  22: { n: 22, A2: 0.167, A3: 0.647, B3: 0.534, B4: 1.466, D3: 0.434, D4: 1.566, d2: 3.819, c4: 0.9882 },
  23: { n: 23, A2: 0.162, A3: 0.633, B3: 0.545, B4: 1.455, D3: 0.443, D4: 1.557, d2: 3.858, c4: 0.9887 },
  24: { n: 24, A2: 0.157, A3: 0.619, B3: 0.555, B4: 1.445, D3: 0.451, D4: 1.548, d2: 3.895, c4: 0.9892 },
  25: { n: 25, A2: 0.153, A3: 0.606, B3: 0.565, B4: 1.435, D3: 0.459, D4: 1.541, d2: 3.931, c4: 0.9896 },
};

/**
 * Lanczos approximation of ln(Gamma(z)) for exact c4 calculation when n > 25.
 */
function lnGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  }
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (zm + i);
  }
  const t = zm + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * Returns SPC constants for any subgroup size n >= 2.
 * Uses exact ASTM STP-15D / AIAG table for n <= 25, and analytical Gamma formulas for n > 25.
 */
export function getSpcConstants(n: number): SpcConstantsRow {
  const clamped = Math.max(2, Math.round(n));
  if (SPC_CONSTANTS_TABLE[clamped]) {
    return SPC_CONSTANTS_TABLE[clamped];
  }
  // Exact analytical formulas for Xbar-S when n > 25
  const c4 = Math.sqrt(2 / (clamped - 1)) * Math.exp(lnGamma(clamped / 2) - lnGamma((clamped - 1) / 2));
  const A3 = 3 / (c4 * Math.sqrt(clamped));
  const c5 = Math.sqrt(1 - c4 * c4);
  const B3 = Math.max(0, 1 - (3 * c5) / c4);
  const B4 = 1 + (3 * c5) / c4;
  return {
    n: clamped,
    A2: null,
    A3,
    B3,
    B4,
    D3: null,
    D4: null,
    d2: null,
    c4,
  };
}

import { HistogramBin, NormalityResult } from '../types/spc';

/**
 * Abramowitz & Stegun 7.1.26 approximation for erf(x), max error 1.5e-7.
 */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

/**
 * Standard normal CDF Phi(z)
 */
export function normalCDF(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/**
 * Normal PDF for mean mu and standard deviation sigma
 */
export function normalPDF(x: number, mu: number, sigma: number): number {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

export function sampleStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / (values.length - 1));
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Anderson-Darling Normality Test (D'Agostino & Stephens, 1986 — matches Minitab)
 */
export function computeNormality(values: number[]): NormalityResult | null {
  const n = values.length;
  if (n < 5) return null;

  const mu = mean(values);
  const sd = sampleStdDev(values);
  if (sd <= 1e-12) {
    return {
      n,
      adStatistic: Infinity,
      adAdjusted: Infinity,
      pValue: 0,
      isNormal: false,
      skewness: 0,
      kurtosis: 0,
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  const eps = 1e-15;

  for (let i = 0; i < n; i++) {
    const z1 = (sorted[i] - mu) / sd;
    const z2 = (sorted[n - 1 - i] - mu) / sd;
    const p1 = Math.min(1 - eps, Math.max(eps, normalCDF(z1)));
    const p2 = Math.min(1 - eps, Math.max(eps, normalCDF(z2)));
    sum += (2 * (i + 1) - 1) * (Math.log(p1) + Math.log(1 - p2));
  }

  const adStatistic = -n - sum / n;
  const adAdjusted = adStatistic * (1 + 0.75 / n + 2.25 / (n * n));

  let pValue: number;
  if (adAdjusted >= 0.6) {
    pValue = Math.exp(1.2937 - 5.709 * adAdjusted + 0.0186 * adAdjusted * adAdjusted);
  } else if (adAdjusted > 0.34) {
    pValue = Math.exp(0.9177 - 4.279 * adAdjusted - 1.38 * adAdjusted * adAdjusted);
  } else if (adAdjusted > 0.2) {
    pValue = 1 - Math.exp(-8.318 + 42.796 * adAdjusted - 59.938 * adAdjusted * adAdjusted);
  } else {
    pValue = 1 - Math.exp(-13.436 + 101.14 * adAdjusted - 223.73 * adAdjusted * adAdjusted);
  }
  pValue = Math.min(1, Math.max(0, pValue));

  // Sample skewness & excess kurtosis
  let m3 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i++) {
    const z = (values[i] - mu) / sd;
    m3 += z * z * z;
    m4 += z * z * z * z;
  }
  const skewness = (n / ((n - 1) * (n - 2))) * m3;
  const kurtosis =
    n > 3
      ? ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * m4 -
        (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3))
      : 0;

  return {
    n,
    adStatistic,
    adAdjusted,
    pValue,
    isNormal: pValue >= 0.05,
    skewness,
    kurtosis,
  };
}

/**
 * Builds histogram bins using Sturges/Scott hybrid clamped between 7 and 20 bins.
 */
export function buildHistogram(values: number[]): HistogramBin[] {
  if (values.length === 0) return [];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal;

  if (range <= 1e-12) {
    return [
      {
        start: minVal - 0.5,
        end: maxVal + 0.5,
        mid: minVal,
        count: values.length,
        density: 1,
      },
    ];
  }

  const binCount = Math.min(18, Math.max(7, Math.ceil(Math.sqrt(values.length))));
  const binWidth = range / binCount;
  const bins: HistogramBin[] = [];

  for (let i = 0; i < binCount; i++) {
    const start = minVal + i * binWidth;
    const end = i === binCount - 1 ? maxVal : start + binWidth;
    bins.push({
      start,
      end,
      mid: (start + end) / 2,
      count: 0,
      density: 0,
    });
  }

  for (const v of values) {
    let idx = Math.floor((v - minVal) / binWidth);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }

  for (const bin of bins) {
    bin.density = bin.count / (values.length * binWidth);
  }

  return bins;
}

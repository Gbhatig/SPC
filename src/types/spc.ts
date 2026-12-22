export type UserRole = 'operator' | 'quality_engineer' | 'manager';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  badge: string;
}

export type DataType = 'variable' | 'attribute_defective' | 'attribute_defects';

export type ChartType = 'xbar-r' | 'xbar-s' | 'i-mr' | 'p' | 'np' | 'c' | 'u';

export interface GaugeInfo {
  gaugeId: string;
  gaugeName: string;
  calibrationDue: string; // ISO date YYYY-MM-DD
  gageRRPercent: number; // %GRR (<10% acceptable, 10-30% marginal, >30% unacceptable)
  ndc: number; // Number of distinct categories (>= 5 AIAG standard)
  resolution: number;
}

export interface StudyMetadata {
  partNumber: string;
  partName: string;
  characteristic: string;
  uom: string;
  processStep: string;
  customer: string;
  controlPlanRev: string;
  samplingFrequency: string;
  dataType: DataType;
  chartType: ChartType;
  subgroupSize: number; // nominal n (1 for I-MR, 2-10 for Xbar-R, >10 for Xbar-S, or fixed n for np/c)
  mrSpan?: number; // moving range span for I-MR (default 2)
  nominal: number | null; // Target T
  usl: number | null;
  lsl: number | null;
  gauge: GaugeInfo;
}

export type ReactionStatus = 'open' | 'investigating' | 'closed';

export interface ReactionPlanEntry {
  id: string;
  rootCause: string;
  containmentAction: string;
  correctiveAction: string;
  status: ReactionStatus;
  loggedBy: string;
  loggedByRole: UserRole;
  loggedAt: string; // ISO timestamp
  closedBy?: string;
  closedAt?: string;
}

export interface SubgroupRecord {
  id: string;
  index: number; // 1-based display index
  timestamp: string; // ISO string or YYYY-MM-DD HH:mm
  shift: 'Shift 1' | 'Shift 2' | 'Shift 3';
  operator: string;
  machineId: string;
  lotNumber: string;
  // For variable charts: array of length n
  readings: number[];
  // For attribute charts (p, np, c, u):
  sampleSize?: number; // n_i (inspected units or area)
  defectCount?: number; // d_i (defective units) or c_i (defects count)
  // Special cause exclusion (Quality Engineer only)
  excluded?: boolean;
  excludeReason?: string;
  notes?: string;
  reactionPlan?: ReactionPlanEntry;
}

export interface FrozenLimits {
  isLocked: boolean;
  lockedAt?: string;
  lockedBy?: string;
  baselineSubgroupCount?: number;
  // Primary chart frozen limits
  primaryCL: number;
  primaryUCL: number;
  primaryLCL: number;
  primarySigma?: number; // sigma of plotted statistic (for Nelson zones)
  // Secondary chart frozen limits (R, S, MR)
  secondaryCL?: number;
  secondaryUCL?: number;
  secondaryLCL?: number;
  // Frozen within sigma for capability
  sigmaWithin?: number;
}

export interface NelsonRuleConfig {
  rule1: boolean; // 1 point > 3 sigma
  rule2: boolean; // 9 points same side of CL
  rule3: boolean; // 6 points steadily increasing/decreasing
  rule4: boolean; // 14 points alternating up/down
  rule5: boolean; // 2 of 3 > 2 sigma same side
  rule6: boolean; // 4 of 5 > 1 sigma same side
  rule7: boolean; // 15 points within +/- 1 sigma (Zone C)
  rule8: boolean; // 8 points > 1 sigma either side (none in Zone C)
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role: UserRole;
  action:
    | 'DATA_ADDED'
    | 'DATA_EDITED'
    | 'DATA_IMPORTED'
    | 'LIMITS_LOCKED'
    | 'LIMITS_UNLOCKED'
    | 'POINT_EXCLUDED'
    | 'POINT_INCLUDED'
    | 'REACTION_LOGGED'
    | 'REACTION_CLOSED'
    | 'METADATA_UPDATED'
    | 'STUDY_CREATED';
  details: string;
  subgroupIndex?: number;
}

export interface SpcStudy {
  id: string;
  metadata: StudyMetadata;
  subgroups: SubgroupRecord[];
  frozenLimits: FrozenLimits;
  nelsonConfig: NelsonRuleConfig;
  auditLog: AuditLogEntry[];
  updatedAt: string;
}

// --- Calculation Engine Output Types ---

export type RuleSeverity = 'critical' | 'warning';

export interface RuleViolation {
  ruleNumber: number; // 1..8 (or 0 for secondary chart OOC)
  ruleName: string;
  description: string;
  severity: RuleSeverity;
  chart: 'primary' | 'secondary';
  subgroupId: string;
  subgroupIndex: number;
}

export interface ComputedPoint {
  subgroupId: string;
  index: number;
  timestamp: string;
  shift: string;
  operator: string;
  machineId: string;
  lotNumber: string;
  excluded: boolean;
  excludeReason?: string;
  readings: number[];
  sampleSize: number;
  defectCount?: number;
  // Primary chart value (Xbar, X, p, np, c, u)
  primaryValue: number;
  // Variable limits per point (used by p and u charts; constant for others)
  primaryUCL: number;
  primaryCL: number;
  primaryLCL: number;
  // Secondary chart value (R, S, MR) — null for attribute charts or first point of I-MR
  secondaryValue: number | null;
  secondaryUCL: number | null;
  secondaryCL: number | null;
  secondaryLCL: number | null;
  // Zone classification on primary chart
  zone: 'A+' | 'B+' | 'C+' | 'C-' | 'B-' | 'A-' | 'BEYOND+' | 'BEYOND-' | 'CL';
  violations: RuleViolation[];
  hasReactionPlan: boolean;
  reactionStatus?: ReactionStatus;
}

export interface NormalityResult {
  n: number;
  adStatistic: number; // raw A^2
  adAdjusted: number; // A*^2
  pValue: number;
  isNormal: boolean; // pValue >= 0.05
  skewness: number;
  kurtosis: number; // excess kurtosis
}

export interface CapabilityResult {
  totalReadings: number;
  includedSubgroups: number;
  excludedSubgroups: number;
  grandMean: number;
  min: number;
  max: number;
  median: number;
  sigmaWithin: number;
  sigmaOverall: number;
  cp: number | null;
  cpu: number | null;
  cpl: number | null;
  cpk: number | null;
  pp: number | null;
  ppu: number | null;
  ppl: number | null;
  ppk: number | null;
  cpm: number | null;
  // PPM & Yield
  observedOutOfSpec: number;
  observedPPM: number;
  expectedWithinPPM: number | null;
  expectedOverallPPM: number | null;
  expectedYieldPercent: number | null;
  sigmaLevelWithin: number | null;
  sigmaLevelOverall: number | null;
  // Benchmarks
  capabilityRating: 'highly_capable' | 'capable' | 'marginal' | 'incapable' | 'unrated';
  inStatisticalControl: boolean;
  normality: NormalityResult | null;
}

export interface HistogramBin {
  start: number;
  end: number;
  mid: number;
  count: number;
  density: number;
}

export interface SpcAnalysisResult {
  chartType: ChartType;
  primaryTitle: string;
  secondaryTitle: string | null;
  hasSecondaryChart: boolean;
  isVariableLimits: boolean;
  points: ComputedPoint[];
  // Summary limits (average limits for p/u charts, exact limits for fixed-n charts)
  primaryCL: number;
  primaryUCL: number;
  primaryLCL: number;
  primarySigma: number;
  secondaryCL: number | null;
  secondaryUCL: number | null;
  secondaryLCL: number | null;
  isFrozen: boolean;
  violations: RuleViolation[];
  primaryOocCount: number;
  secondaryOocCount: number;
  inControl: boolean;
  capability: CapabilityResult | null; // null for attribute charts
  attributeSummary: {
    totalInspected: number;
    totalDefects: number;
    averageRate: number; // p-bar, np-bar, c-bar, or u-bar
    dpmo: number;
    yieldPercent: number;
  } | null;
  histogram: HistogramBin[];
  allIncludedReadings: number[];
}

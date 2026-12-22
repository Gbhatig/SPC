import React, { useMemo, useState } from 'react';
import { CapabilityResult, HistogramBin, StudyMetadata } from '../types/spc';
import { normalPDF } from '../engine/math';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

interface HistogramCapabilityProps {
  metadata: StudyMetadata;
  capability: CapabilityResult;
  histogram: HistogramBin[];
}

function getRatingBadge(rating: CapabilityResult['capabilityRating']) {
  switch (rating) {
    case 'highly_capable':
      return {
        label: 'Highly Capable (≥ 1.67)',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'capable':
      return {
        label: 'Capable (1.33 – 1.67)',
        classes: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'marginal':
      return {
        label: 'Marginally Capable (1.00 – 1.33)',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'incapable':
      return {
        label: 'Incapable (< 1.00)',
        classes: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    default:
      return {
        label: 'Specs Not Defined',
        classes: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
}

export const HistogramCapability: React.FC<HistogramCapabilityProps> = ({
  metadata,
  capability,
  histogram,
}) => {
  const [hoveredBin, setHoveredBin] = useState<HistogramBin | null>(null);
  const badge = getRatingBadge(capability.capabilityRating);

  const width = 640;
  const height = 260;
  const pad = { top: 24, right: 24, bottom: 34, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { xMin, xMax, maxDensity, withinPath, overallPath } = useMemo(() => {
    const candidates: number[] = [
      capability.min,
      capability.max,
      capability.grandMean - 3.5 * capability.sigmaOverall,
      capability.grandMean + 3.5 * capability.sigmaOverall,
    ];
    if (metadata.lsl !== null) candidates.push(metadata.lsl);
    if (metadata.usl !== null) candidates.push(metadata.usl);
    if (metadata.nominal !== null) candidates.push(metadata.nominal);

    const minV = Math.min(...candidates);
    const maxV = Math.max(...candidates);
    const span = maxV - minV || 1;
    const x0 = minV - span * 0.06;
    const x1 = maxV + span * 0.06;

    const maxHistDensity = Math.max(...histogram.map((b) => b.density), 0.001);
    const peakWithin =
      capability.sigmaWithin > 1e-12
        ? normalPDF(capability.grandMean, capability.grandMean, capability.sigmaWithin)
        : 0;
    const peakOverall =
      capability.sigmaOverall > 1e-12
        ? normalPDF(capability.grandMean, capability.grandMean, capability.sigmaOverall)
        : 0;
    const maxD = Math.max(maxHistDensity, peakWithin, peakOverall) * 1.15;

    const xScale = (v: number) => pad.left + ((v - x0) / (x1 - x0)) * plotW;
    const yScale = (d: number) => pad.top + plotH - (d / maxD) * plotH;

    const steps = 100;
    const buildCurve = (sigma: number) => {
      if (sigma <= 1e-12) return '';
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const xv = x0 + (i / steps) * (x1 - x0);
        const yv = normalPDF(xv, capability.grandMean, sigma);
        pts.push(`${i === 0 ? 'M' : 'L'} ${xScale(xv).toFixed(1)} ${yScale(yv).toFixed(1)}`);
      }
      return pts.join(' ');
    };

    return {
      xMin: x0,
      xMax: x1,
      maxDensity: maxD,
      withinPath: buildCurve(capability.sigmaWithin),
      overallPath: buildCurve(capability.sigmaOverall),
    };
  }, [capability, histogram, metadata]);

  const xScale = (v: number) => pad.left + ((v - xMin) / (xMax - xMin || 1)) * plotW;
  const yScale = (d: number) => pad.top + plotH - (d / (maxDensity || 1)) * plotH;
  const xTicks = Array.from({ length: 6 }, (_, i) => xMin + (i / 5) * (xMax - xMin));

  const indexColor = (val: number | null) => {
    if (val === null) return 'text-slate-400';
    if (val >= 1.67) return 'text-emerald-600';
    if (val >= 1.33) return 'text-sky-600';
    if (val >= 1.0) return 'text-amber-600';
    return 'text-rose-600';
  };

  return (
    <div className="space-y-4">
      {!capability.inStatisticalControl && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Process is NOT in Statistical Control.</strong> Per AIAG SPC
            guidelines, capability indices (<span className="font-mono">Cp / Cpk</span>) are provisional until
            special causes are investigated, resolved, or excluded. Rely on overall performance (
            <span className="font-mono">Pp / Ppk</span>) to reflect current customer exposure.
          </div>
        </div>
      )}

      {/* Capability KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Cp (Potential)', val: capability.cp, sub: 'Within-Subgroup' },
          { label: 'Cpk (Actual)', val: capability.cpk, sub: `Cpu ${capability.cpu?.toFixed(2) ?? '—'} · Cpl ${capability.cpl?.toFixed(2) ?? '—'}` },
          { label: 'Pp (Perf.)', val: capability.pp, sub: 'Overall Long-Term' },
          { label: 'Ppk (Perf.)', val: capability.ppk, sub: `Ppu ${capability.ppu?.toFixed(2) ?? '—'} · Ppl ${capability.ppl?.toFixed(2) ?? '—'}` },
          { label: 'Cpm (Taguchi)', val: capability.cpm, sub: 'Target-Centered' },
          {
            label: 'Expected Yield',
            val: capability.expectedYieldPercent,
            isPct: true,
            sub: `${capability.expectedOverallPPM !== null ? Math.round(capability.expectedOverallPPM).toLocaleString() : '—'} PPM (Overall)`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs flex flex-col justify-between"
          >
            <span className="text-[11px] font-medium text-slate-500">{card.label}</span>
            <div
              className={`text-2xl font-mono font-bold mt-1 ${
                card.isPct ? 'text-slate-900' : indexColor(card.val)
              }`}
            >
              {card.val !== null
                ? card.isPct
                  ? `${card.val.toFixed(3)}%`
                  : card.val.toFixed(3)
                : 'N/A'}
            </div>
            <span className="text-[10px] text-slate-500 mt-1 truncate">{card.sub}</span>
          </div>
        ))}
      </div>

      {/* Main Histogram + Normality & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Process Distribution Histogram &amp; Normal Overlay
              </h3>
              <p className="text-xs text-slate-500">
                N = {capability.totalReadings} included readings ({capability.includedSubgroups} subgroups)
              </p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${badge.classes}`}>
              {badge.label}
            </span>
          </div>

          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
            <line
              x1={pad.left}
              y1={pad.top + plotH}
              x2={pad.left + plotW}
              y2={pad.top + plotH}
              stroke="#cbd5e1"
              strokeWidth="1"
            />

            {histogram.map((bin, idx) => {
              const bx = xScale(bin.start);
              const bw = Math.max(2, xScale(bin.end) - bx - 1.5);
              const by = yScale(bin.density);
              const bh = Math.max(0, pad.top + plotH - by);
              const isOutOfSpec =
                (metadata.lsl !== null && bin.mid < metadata.lsl) ||
                (metadata.usl !== null && bin.mid > metadata.usl);

              return (
                <rect
                  key={idx}
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx={2}
                  fill={isOutOfSpec ? 'rgba(225, 29, 72, 0.35)' : 'rgba(2, 132, 199, 0.22)'}
                  stroke={isOutOfSpec ? '#e11d48' : '#0284c7'}
                  strokeWidth="1"
                  className="transition-opacity hover:opacity-85 cursor-pointer"
                  onMouseEnter={() => setHoveredBin(bin)}
                  onMouseLeave={() => setHoveredBin(null)}
                />
              );
            })}

            {overallPath && (
              <path d={overallPath} fill="none" stroke="#059669" strokeWidth="2.2" />
            )}
            {withinPath && (
              <path
                d={withinPath}
                fill="none"
                stroke="#0284c7"
                strokeWidth="1.8"
                strokeDasharray="5 3"
              />
            )}

            {metadata.lsl !== null && (
              <g>
                <line
                  x1={xScale(metadata.lsl)}
                  y1={pad.top}
                  x2={xScale(metadata.lsl)}
                  y2={pad.top + plotH}
                  stroke="#e11d48"
                  strokeWidth="1.8"
                  strokeDasharray="4 2"
                />
                <text
                  x={xScale(metadata.lsl)}
                  y={pad.top - 6}
                  textAnchor="middle"
                  className="fill-rose-600 text-[10px] font-mono font-semibold"
                >
                  LSL {metadata.lsl}
                </text>
              </g>
            )}
            {metadata.nominal !== null && (
              <g>
                <line
                  x1={xScale(metadata.nominal)}
                  y1={pad.top}
                  x2={xScale(metadata.nominal)}
                  y2={pad.top + plotH}
                  stroke="#64748b"
                  strokeWidth="1.2"
                  strokeDasharray="2 3"
                />
                <text
                  x={xScale(metadata.nominal)}
                  y={pad.top - 6}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10px] font-mono"
                >
                  T {metadata.nominal}
                </text>
              </g>
            )}
            {metadata.usl !== null && (
              <g>
                <line
                  x1={xScale(metadata.usl)}
                  y1={pad.top}
                  x2={xScale(metadata.usl)}
                  y2={pad.top + plotH}
                  stroke="#e11d48"
                  strokeWidth="1.8"
                  strokeDasharray="4 2"
                />
                <text
                  x={xScale(metadata.usl)}
                  y={pad.top - 6}
                  textAnchor="middle"
                  className="fill-rose-600 text-[10px] font-mono font-semibold"
                >
                  USL {metadata.usl}
                </text>
              </g>
            )}

            {xTicks.map((t, i) => (
              <text
                key={i}
                x={xScale(t)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {t.toFixed(3)}
              </text>
            ))}
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-emerald-600 inline-block" /> Overall Normal (σ_overall)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-sky-600 inline-block" /> Within Normal (σ_within)
              </span>
            </div>
            {hoveredBin && (
              <span className="font-mono text-sky-700 font-medium">
                Bin [{hoveredBin.start.toFixed(4)}, {hoveredBin.end.toFixed(4)}]: {hoveredBin.count} pcs
              </span>
            )}
          </div>
        </div>

        {/* Right Side: Normality & Detailed Statistics */}
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Anderson-Darling Normality
              </h4>
              {capability.normality ? (
                capability.normality.isNormal ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Normal (p ≥ 0.05)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                    <AlertTriangle className="w-3.5 h-3.5" /> Non-Normal (p &lt; 0.05)
                  </span>
                )
              ) : (
                <span className="text-xs text-slate-400">Need ≥ 5 readings</span>
              )}
            </div>
            {capability.normality && (
              <div className="grid grid-cols-2 gap-2 text-xs font-mono mt-2">
                <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">A*² Statistic</div>
                  <div className="text-slate-900 font-semibold">
                    {capability.normality.adAdjusted.toFixed(4)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">p-value</div>
                  <div className="text-slate-900 font-semibold">
                    {capability.normality.pValue < 0.0001
                      ? '< 0.0001'
                      : capability.normality.pValue.toFixed(4)}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Skewness</div>
                  <div className="text-slate-700">{capability.normality.skewness.toFixed(3)}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Excess Kurtosis</div>
                  <div className="text-slate-700">{capability.normality.kurtosis.toFixed(3)}</div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-sky-600" /> Distribution &amp; PPM Metrics
            </h4>
            <dl className="space-y-1.5 text-xs">
              {[
                ['Grand Mean (X̄̄)', `${capability.grandMean.toFixed(4)} ${metadata.uom}`],
                ['Median', `${capability.median.toFixed(4)} ${metadata.uom}`],
                ['Min / Max', `${capability.min.toFixed(4)} / ${capability.max.toFixed(4)}`],
                ['σ Within (Short-Term)', capability.sigmaWithin.toFixed(5)],
                ['σ Overall (Long-Term)', capability.sigmaOverall.toFixed(5)],
                ['Observed Out-of-Spec', `${capability.observedOutOfSpec} pcs (${Math.round(capability.observedPPM).toLocaleString()} PPM)`],
                ['Expected Within PPM', capability.expectedWithinPPM !== null ? `${Math.round(capability.expectedWithinPPM).toLocaleString()} PPM` : 'N/A'],
                ['Sigma Level (Overall)', capability.sigmaLevelOverall !== null ? `${capability.sigmaLevelOverall.toFixed(2)}σ` : 'N/A'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-slate-100 pb-1">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-mono text-slate-900 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
};

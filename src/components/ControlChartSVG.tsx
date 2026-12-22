import React, { useMemo } from 'react';
import { ComputedPoint, SpcAnalysisResult } from '../types/spc';
import { Lock, AlertTriangle, CheckCircle2, Eye, Layers } from 'lucide-react';

interface ControlChartSVGProps {
  analysis: SpcAnalysisResult;
  uom: string;
  hoveredIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
  onSelectPoint: (point: ComputedPoint) => void;
  showZones: boolean;
  onToggleZones: () => void;
}

interface SingleChartProps {
  title: string;
  mode: 'primary' | 'secondary';
  points: ComputedPoint[];
  isVariableLimits: boolean;
  cl: number;
  ucl: number;
  lcl: number;
  sigma: number;
  isFrozen: boolean;
  showZones: boolean;
  uom: string;
  hoveredIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
  onSelectPoint: (point: ComputedPoint) => void;
}

function fmt(val: number): string {
  const abs = Math.abs(val);
  if (abs === 0) return '0';
  if (abs < 0.01) return val.toFixed(5);
  if (abs < 1) return val.toFixed(4);
  if (abs < 100) return val.toFixed(3);
  return val.toFixed(2);
}

const SingleControlChart: React.FC<SingleChartProps> = ({
  title,
  mode,
  points,
  isVariableLimits,
  cl,
  ucl,
  lcl,
  sigma,
  isFrozen,
  showZones,
  uom,
  hoveredIndex,
  onHoverIndex,
  onSelectPoint,
}) => {
  const width = 920;
  const height = mode === 'primary' ? 270 : 210;
  const pad = { top: 22, right: 88, bottom: 32, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { yMin, yMax } = useMemo(() => {
    const vals: number[] = [cl, ucl, lcl];
    points.forEach((p) => {
      const v = mode === 'primary' ? p.primaryValue : p.secondaryValue;
      if (v !== null && !Number.isNaN(v)) vals.push(v);
      if (mode === 'primary' && isVariableLimits) {
        vals.push(p.primaryUCL, p.primaryLCL);
      }
    });
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const span = rawMax - rawMin || 1;
    const margin = span * 0.14;
    const computedMin = mode === 'secondary' ? Math.max(0, rawMin - margin * 0.5) : rawMin - margin;
    return { yMin: computedMin, yMax: rawMax + margin };
  }, [points, mode, cl, ucl, lcl, isVariableLimits]);

  const xScale = (i: number) => {
    if (points.length <= 1) return pad.left + plotW / 2;
    return pad.left + (i / (points.length - 1)) * plotW;
  };

  const yScale = (val: number) => {
    const t = (val - yMin) / (yMax - yMin || 1);
    return pad.top + plotH - t * plotH;
  };

  const linePath = useMemo(() => {
    const segments: string[] = [];
    let drawing = false;
    points.forEach((pt, i) => {
      const v = mode === 'primary' ? pt.primaryValue : pt.secondaryValue;
      if (v === null || pt.excluded) {
        drawing = false;
        return;
      }
      const x = xScale(i);
      const y = yScale(v);
      segments.push(`${drawing ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      drawing = true;
    });
    return segments.join(' ');
  }, [points, mode, yMin, yMax]);

  const steppedPaths = useMemo(() => {
    if (!(mode === 'primary' && isVariableLimits) || points.length === 0) return null;
    const step = points.length > 1 ? plotW / (points.length - 1) : plotW;
    const buildStep = (getter: (p: ComputedPoint) => number) => {
      return points
        .map((p, i) => {
          const cx = xScale(i);
          const x1 = Math.max(pad.left, cx - step / 2);
          const x2 = Math.min(pad.left + plotW, cx + step / 2);
          const y = yScale(getter(p));
          return `${i === 0 ? 'M' : 'L'} ${x1.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
    };
    return {
      uclPath: buildStep((p) => p.primaryUCL),
      lclPath: buildStep((p) => p.primaryLCL),
    };
  }, [points, mode, isVariableLimits, yMin, yMax]);

  const yTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => yMin + (i / (count - 1)) * (yMax - yMin));
  }, [yMin, yMax]);

  const xTickStep = Math.max(1, Math.ceil(points.length / 15));
  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h3>
          {isFrozen && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <Lock className="w-3 h-3" /> Frozen Baseline
            </span>
          )}
          {isVariableLimits && mode === 'primary' && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200">
              Variable Limits (Stepped)
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono text-slate-500">
          <span>
            UCL: <strong className="text-rose-600">{fmt(ucl)}</strong>
          </span>
          <span>
            CL: <strong className="text-emerald-600">{fmt(cl)}</strong>
          </span>
          <span>
            LCL: <strong className="text-rose-600">{fmt(lcl)}</strong>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          onMouseLeave={() => onHoverIndex(null)}
        >
          {/* Zone A/B/C background shading */}
          {mode === 'primary' && showZones && !isVariableLimits && sigma > 0 && (
            <g>
              <rect
                x={pad.left}
                y={yScale(cl + 3 * sigma)}
                width={plotW}
                height={Math.max(0, yScale(cl + 2 * sigma) - yScale(cl + 3 * sigma))}
                fill="rgba(244, 63, 94, 0.07)"
              />
              <rect
                x={pad.left}
                y={yScale(cl + 2 * sigma)}
                width={plotW}
                height={Math.max(0, yScale(cl + 1 * sigma) - yScale(cl + 2 * sigma))}
                fill="rgba(245, 158, 11, 0.07)"
              />
              <rect
                x={pad.left}
                y={yScale(cl + 1 * sigma)}
                width={plotW}
                height={Math.max(0, yScale(cl - 1 * sigma) - yScale(cl + 1 * sigma))}
                fill="rgba(16, 185, 129, 0.06)"
              />
              <rect
                x={pad.left}
                y={yScale(cl - 1 * sigma)}
                width={plotW}
                height={Math.max(0, yScale(cl - 2 * sigma) - yScale(cl - 1 * sigma))}
                fill="rgba(245, 158, 11, 0.07)"
              />
              <rect
                x={pad.left}
                y={yScale(cl - 2 * sigma)}
                width={plotW}
                height={Math.max(0, yScale(cl - 3 * sigma) - yScale(cl - 2 * sigma))}
                fill="rgba(244, 63, 94, 0.07)"
              />
              <text x={pad.left + 6} y={yScale(cl + 2.5 * sigma) + 3} className="fill-rose-600/70 text-[9px] font-mono">
                Zone A (+2σ..+3σ)
              </text>
              <text x={pad.left + 6} y={yScale(cl + 1.5 * sigma) + 3} className="fill-amber-600/75 text-[9px] font-mono">
                Zone B (+1σ..+2σ)
              </text>
              <text x={pad.left + 6} y={yScale(cl - 1.5 * sigma) + 3} className="fill-amber-600/75 text-[9px] font-mono">
                Zone B (-1σ..-2σ)
              </text>
              <text x={pad.left + 6} y={yScale(cl - 2.5 * sigma) + 3} className="fill-rose-600/70 text-[9px] font-mono">
                Zone A (-2σ..-3σ)
              </text>
            </g>
          )}

          {/* Horizontal grid lines & Y axis labels */}
          {yTicks.map((t, idx) => {
            const y = yScale(t);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {fmt(t)}
                </text>
              </g>
            );
          })}

          {/* Control Limit Lines */}
          {steppedPaths ? (
            <>
              <path
                d={steppedPaths.uclPath}
                fill="none"
                stroke="#e11d48"
                strokeWidth="1.5"
                strokeDasharray="5 3"
              />
              <path
                d={steppedPaths.lclPath}
                fill="none"
                stroke="#e11d48"
                strokeWidth="1.5"
                strokeDasharray="5 3"
              />
            </>
          ) : (
            <>
              <line
                x1={pad.left}
                y1={yScale(ucl)}
                x2={pad.left + plotW}
                y2={yScale(ucl)}
                stroke="#e11d48"
                strokeWidth="1.5"
                strokeDasharray={isFrozen ? 'none' : '5 3'}
              />
              <line
                x1={pad.left}
                y1={yScale(lcl)}
                x2={pad.left + plotW}
                y2={yScale(lcl)}
                stroke="#e11d48"
                strokeWidth="1.5"
                strokeDasharray={isFrozen ? 'none' : '5 3'}
              />
            </>
          )}

          {/* Center Line */}
          <line
            x1={pad.left}
            y1={yScale(cl)}
            x2={pad.left + plotW}
            y2={yScale(cl)}
            stroke="#059669"
            strokeWidth="1.6"
          />

          {/* Right-side Limit Labels */}
          <g className="font-mono text-[10px]">
            <text x={pad.left + plotW + 6} y={yScale(ucl) + 3.5} className="fill-rose-600 font-semibold">
              UCL {fmt(ucl)}
            </text>
            <text x={pad.left + plotW + 6} y={yScale(cl) + 3.5} className="fill-emerald-600 font-semibold">
              CL {fmt(cl)}
            </text>
            <text x={pad.left + plotW + 6} y={yScale(lcl) + 3.5} className="fill-rose-600 font-semibold">
              LCL {fmt(lcl)}
            </text>
          </g>

          {/* Synchronized Hover Vertical Crosshair */}
          {hoveredIndex !== null && points[hoveredIndex] && (
            <line
              x1={xScale(hoveredIndex)}
              y1={pad.top}
              x2={xScale(hoveredIndex)}
              y2={pad.top + plotH}
              stroke="#0284c7"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity={0.7}
            />
          )}

          {/* Data Polyline */}
          <path d={linePath} fill="none" stroke="#0284c7" strokeWidth="2" />

          {/* Data Points & Hit Areas */}
          {points.map((pt, i) => {
            const val = mode === 'primary' ? pt.primaryValue : pt.secondaryValue;
            if (val === null) return null;
            const cx = xScale(i);
            const cy = yScale(val);

            const chartViolations = pt.violations.filter((v) => v.chart === mode);
            const hasCritical = chartViolations.some((v) => v.severity === 'critical');
            const hasWarning = chartViolations.some((v) => v.severity === 'warning');
            const isHovered = hoveredIndex === i;

            let fill = '#0284c7';
            let stroke = '#ffffff';
            if (pt.excluded) {
              fill = '#ffffff';
              stroke = '#64748b';
            } else if (hasCritical) {
              fill = '#e11d48';
              stroke = '#ffffff';
            } else if (hasWarning) {
              fill = '#d97706';
              stroke = '#ffffff';
            }

            return (
              <g
                key={pt.subgroupId}
                className="cursor-pointer"
                onMouseEnter={() => onHoverIndex(i)}
                onClick={() => onSelectPoint(pt)}
              >
                <circle cx={cx} cy={cy} r={12} fill="transparent" />

                {!pt.excluded && (hasCritical || hasWarning) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 10 : 8}
                    fill={hasCritical ? 'rgba(225,29,72,0.16)' : 'rgba(217,119,6,0.18)'}
                  />
                )}

                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : hasCritical || hasWarning ? 4.8 : 3.8}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={pt.excluded ? 2 : 1.5}
                />

                {pt.excluded && (
                  <g stroke="#64748b" strokeWidth="1.4">
                    <line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} />
                    <line x1={cx + 4} y1={cy - 4} x2={cx - 4} y2={cy + 4} />
                  </g>
                )}

                {!pt.excluded && chartViolations.length > 0 && (
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    className={`text-[9px] font-mono font-bold ${
                      hasCritical ? 'fill-rose-600' : 'fill-amber-600'
                    }`}
                  >
                    {chartViolations[0].ruleNumber === 0
                      ? 'OOC'
                      : `R${chartViolations[0].ruleNumber}`}
                  </text>
                )}

                {(i % xTickStep === 0 || i === points.length - 1) && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    #{pt.index}
                  </text>
                )}
              </g>
            );
          })}

          {/* Axes border */}
          <line
            x1={pad.left}
            y1={pad.top}
            x2={pad.left}
            y2={pad.top + plotH}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
          <line
            x1={pad.left}
            y1={pad.top + plotH}
            x2={pad.left + plotW}
            y2={pad.top + plotH}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* Floating Tooltip */}
      {hoveredPoint && (
        <div className="mt-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono font-semibold text-sky-700">
              Subgroup #{hoveredPoint.index}
            </span>
            <span className="text-slate-500">{hoveredPoint.timestamp}</span>
            <span className="text-slate-700">
              {hoveredPoint.operator} · {hoveredPoint.shift} · Lot {hoveredPoint.lotNumber}
            </span>
            <span className="font-mono text-slate-900">
              {mode === 'primary' ? 'Value' : 'Dispersion'}:{' '}
              <strong>
                {mode === 'primary'
                  ? fmt(hoveredPoint.primaryValue)
                  : hoveredPoint.secondaryValue !== null
                  ? fmt(hoveredPoint.secondaryValue)
                  : '—'}
              </strong>{' '}
              {uom}
            </span>
            <span className="font-mono text-slate-500">Zone: {hoveredPoint.zone}</span>
            {hoveredPoint.excluded && (
              <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-medium">
                EXCLUDED: {hoveredPoint.excludeReason || 'Special Cause'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {hoveredPoint.violations.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-rose-600 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                {hoveredPoint.violations.map((v) => v.ruleName).join(' · ')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> In Control
              </span>
            )}
            <span className="text-[10px] text-slate-400">(Click point for details/action)</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const ControlChartSVG: React.FC<ControlChartSVGProps> = ({
  analysis,
  uom,
  hoveredIndex,
  onHoverIndex,
  onSelectPoint,
  showZones,
  onToggleZones,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Eye className="w-3.5 h-3.5 text-sky-600" />
          <span>Click any subgroup point to inspect readings, log reaction plan, or exclude special cause.</span>
        </div>
        {!analysis.isVariableLimits && (
          <button
            onClick={onToggleZones}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
              showZones
                ? 'bg-sky-50 border-sky-200 text-sky-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {showZones ? 'Zones A/B/C: On' : 'Zones A/B/C: Off'}
          </button>
        )}
      </div>

      <SingleControlChart
        title={analysis.primaryTitle}
        mode="primary"
        points={analysis.points}
        isVariableLimits={analysis.isVariableLimits}
        cl={analysis.primaryCL}
        ucl={analysis.primaryUCL}
        lcl={analysis.primaryLCL}
        sigma={analysis.primarySigma}
        isFrozen={analysis.isFrozen}
        showZones={showZones}
        uom={uom}
        hoveredIndex={hoveredIndex}
        onHoverIndex={onHoverIndex}
        onSelectPoint={onSelectPoint}
      />

      {analysis.hasSecondaryChart &&
        analysis.secondaryTitle &&
        analysis.secondaryCL !== null &&
        analysis.secondaryUCL !== null &&
        analysis.secondaryLCL !== null && (
          <SingleControlChart
            title={analysis.secondaryTitle}
            mode="secondary"
            points={analysis.points}
            isVariableLimits={false}
            cl={analysis.secondaryCL}
            ucl={analysis.secondaryUCL}
            lcl={analysis.secondaryLCL}
            sigma={0}
            isFrozen={analysis.isFrozen}
            showZones={false}
            uom={uom}
            hoveredIndex={hoveredIndex}
            onHoverIndex={onHoverIndex}
            onSelectPoint={onSelectPoint}
          />
        )}
    </div>
  );
};

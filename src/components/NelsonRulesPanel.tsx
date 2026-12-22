import React from 'react';
import { ComputedPoint, NelsonRuleConfig, RuleViolation } from '../types/spc';
import {
  DEFAULT_NELSON_CONFIG,
  NELSON_RULES_META,
  WESTERN_ELECTRIC_CONFIG,
} from '../engine/nelsonRules';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldCheck } from 'lucide-react';

interface NelsonRulesPanelProps {
  config: NelsonRuleConfig;
  canEditConfig: boolean;
  onChangeConfig: (next: NelsonRuleConfig) => void;
  violations: RuleViolation[];
  points: ComputedPoint[];
  onOpenReactionPlan: (point: ComputedPoint) => void;
}

export const NelsonRulesPanel: React.FC<NelsonRulesPanelProps> = ({
  config,
  canEditConfig,
  onChangeConfig,
  violations,
  points,
  onOpenReactionPlan,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Left: Active Violations & Reaction Plan Queue */}
      <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Active Out-of-Control Signals ({violations.length})
            </h3>
            <p className="text-xs text-slate-500">
              Click any triggered signal to log or update its mandatory Reaction Plan.
            </p>
          </div>
          {violations.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> All Subgroups In Control
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
              <AlertTriangle className="w-3.5 h-3.5" /> Special Cause Detected
            </span>
          )}
        </div>

        {violations.length === 0 ? (
          <div className="py-10 text-center text-slate-500 text-xs border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
            No Nelson or dispersion rule violations detected in active subgroups.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {violations.map((v, idx) => {
              const pt = points.find((p) => p.subgroupId === v.subgroupId);
              return (
                <div
                  key={`${v.subgroupId}-${v.ruleNumber}-${idx}`}
                  onClick={() => pt && onOpenReactionPlan(pt)}
                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 cursor-pointer transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                        v.severity === 'critical'
                          ? 'bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      SG #{v.subgroupIndex}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{v.ruleName}</div>
                      <div className="text-[11px] text-slate-600">{v.description}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {pt?.hasReactionPlan ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          pt.reactionStatus === 'closed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        <ClipboardCheck className="w-3 h-3" />
                        Reaction: {pt.reactionStatus?.toUpperCase()}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                        Action Required
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Nelson Rule Toggles */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-sky-600" /> Rule Engine
          </h3>
          {canEditConfig && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onChangeConfig({ ...DEFAULT_NELSON_CONFIG })}
                className="px-2 py-0.5 rounded text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition cursor-pointer"
              >
                All Nelson
              </button>
              <button
                onClick={() => onChangeConfig({ ...WESTERN_ELECTRIC_CONFIG })}
                className="px-2 py-0.5 rounded text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition cursor-pointer"
              >
                WECO (4)
              </button>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          {NELSON_RULES_META.map((rule) => (
            <label
              key={rule.key}
              className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs transition ${
                config[rule.key]
                  ? 'bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-white border-slate-100 text-slate-400'
              } ${canEditConfig ? 'cursor-pointer hover:border-slate-300' : 'opacity-80'}`}
            >
              <input
                type="checkbox"
                checked={config[rule.key]}
                disabled={!canEditConfig}
                onChange={(e) =>
                  onChangeConfig({ ...config, [rule.key]: e.target.checked })
                }
                className="mt-0.5 accent-sky-600"
              />
              <div className="leading-tight">
                <div className="font-medium">
                  R{rule.number}: {rule.name}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{rule.condition}</div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

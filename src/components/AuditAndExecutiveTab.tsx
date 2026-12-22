import React from 'react';
import { AuditLogEntry, SpcAnalysisResult, SpcStudy } from '../types/spc';
import { AlertTriangle, CheckCircle2, History, Lock, ShieldCheck, Activity } from 'lucide-react';

export const AuditTrailView: React.FC<{ auditLog: AuditLogEntry[] }> = ({ auditLog }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Compliance Audit Trail ({auditLog.length} events)
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">
          Immutable log of limit locks, exclusions, reaction plans, and configuration edits
        </span>
      </div>
      <div className="overflow-x-auto max-h-[520px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4">Timestamp</th>
              <th className="py-2.5 px-4">User / Role</th>
              <th className="py-2.5 px-4">Action</th>
              <th className="py-2.5 px-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[...auditLog].reverse().map((entry) => (
              <tr key={entry.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                  {entry.timestamp}
                </td>
                <td className="py-2.5 px-4 whitespace-nowrap">
                  <div className="text-slate-900 font-medium">{entry.user}</div>
                  <div className="text-[10px] uppercase text-slate-500">
                    {entry.role.replace('_', ' ')}
                  </div>
                </td>
                <td className="py-2.5 px-4 whitespace-nowrap">
                  <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 font-mono text-[10px] text-sky-800 font-medium">
                    {entry.action}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-slate-700">{entry.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface ExecutiveOverviewProps {
  studies: SpcStudy[];
  analyses: Record<string, SpcAnalysisResult>;
  onSelectStudy: (studyId: string) => void;
}

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({
  studies,
  analyses,
  onSelectStudy,
}) => {
  const totalStudies = studies.length;
  const inControlCount = studies.filter((s) => analyses[s.id]?.inControl).length;
  const totalOpenViolations = studies.reduce(
    (acc, s) => acc + (analyses[s.id]?.violations.length ?? 0),
    0
  );
  const frozenCount = studies.filter((s) => s.frozenLimits.isLocked).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Monitored Characteristics</div>
          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">{totalStudies}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active SPC Control Plans</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">In Statistical Control</div>
          <div className="text-2xl font-mono font-bold text-emerald-600 mt-1">
            {inControlCount} / {totalStudies}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Zero active Nelson signals</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Active OOC Signals</div>
          <div
            className={`text-2xl font-mono font-bold mt-1 ${
              totalOpenViolations > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {totalOpenViolations}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Across all production lines</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Frozen Baseline Charts</div>
          <div className="text-2xl font-mono font-bold text-amber-600 mt-1">{frozenCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Locked against drift masking</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50/70">
          <Activity className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Plant-Wide SPC Capability &amp; Control Scorecard
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Part / Characteristic</th>
                <th className="py-2.5 px-4">Chart</th>
                <th className="py-2.5 px-4">Subgroups</th>
                <th className="py-2.5 px-4">Control Status</th>
                <th className="py-2.5 px-4">Cpk / Yield</th>
                <th className="py-2.5 px-4">Ppk / DPMO</th>
                <th className="py-2.5 px-4">MSA (%GRR)</th>
                <th className="py-2.5 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studies.map((s) => {
                const an = analyses[s.id];
                const cap = an?.capability;
                const attr = an?.attributeSummary;
                return (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span className="font-mono text-sky-700">{s.metadata.partNumber}</span>
                        <span>{s.metadata.characteristic}</span>
                        {s.frozenLimits.isLocked && (
                          <Lock className="w-3 h-3 text-amber-600" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.metadata.partName} · {s.metadata.customer}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono uppercase text-slate-700">
                      {s.metadata.chartType}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {s.subgroups.length} (n={s.metadata.subgroupSize})
                    </td>
                    <td className="py-3 px-4">
                      {an?.inControl ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                          <CheckCircle2 className="w-3 h-3" /> In Control
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                          <AlertTriangle className="w-3 h-3" /> {an?.violations.length} Signal(s)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      {cap ? (
                        <span
                          className={
                            (cap.cpk ?? 0) >= 1.67
                              ? 'text-emerald-600'
                              : (cap.cpk ?? 0) >= 1.33
                              ? 'text-sky-600'
                              : (cap.cpk ?? 0) >= 1.0
                              ? 'text-amber-600'
                              : 'text-rose-600'
                          }
                        >
                          Cpk {cap.cpk?.toFixed(2) ?? 'N/A'}
                        </span>
                      ) : (
                        <span className="text-sky-700">
                          {attr ? `${attr.yieldPercent.toFixed(2)}%` : '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {cap
                        ? `Ppk ${cap.ppk?.toFixed(2) ?? 'N/A'}`
                        : attr
                        ? `${Math.round(attr.dpmo).toLocaleString()} DPMO`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          s.metadata.gauge.gageRRPercent < 10
                            ? 'text-emerald-600'
                            : s.metadata.gauge.gageRRPercent <= 30
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {s.metadata.gauge.gageRRPercent}% (ndc {s.metadata.gauge.ndc})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => onSelectStudy(s.id)}
                        className="px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-700 border border-sky-200 font-medium transition cursor-pointer"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

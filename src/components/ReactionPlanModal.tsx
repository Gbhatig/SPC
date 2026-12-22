import React, { useState } from 'react';
import { ComputedPoint, ReactionPlanEntry, ReactionStatus, SubgroupRecord, UserProfile } from '../types/spc';
import { RolePermissions } from '../data/users';
import { AlertTriangle, Ban, CheckCircle2, RotateCcw, X } from 'lucide-react';

interface ReactionPlanModalProps {
  point: ComputedPoint;
  subgroup: SubgroupRecord;
  uom: string;
  currentUser: UserProfile;
  permissions: RolePermissions;
  onClose: () => void;
  onSaveReactionPlan: (subgroupId: string, entry: ReactionPlanEntry) => void;
  onToggleExclude: (subgroupId: string, exclude: boolean, reason?: string) => void;
}

export const ReactionPlanModal: React.FC<ReactionPlanModalProps> = ({
  point,
  subgroup,
  uom,
  currentUser,
  permissions,
  onClose,
  onSaveReactionPlan,
  onToggleExclude,
}) => {
  const existing = subgroup.reactionPlan;
  const [rootCause, setRootCause] = useState(existing?.rootCause ?? '');
  const [containmentAction, setContainmentAction] = useState(existing?.containmentAction ?? '');
  const [correctiveAction, setCorrectiveAction] = useState(existing?.correctiveAction ?? '');
  const [status, setStatus] = useState<ReactionStatus>(existing?.status ?? 'open');
  const [excludeReason, setExcludeReason] = useState(
    subgroup.excludeReason ?? 'Verified special cause — excluded from baseline limits'
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rootCause.trim() || !correctiveAction.trim()) {
      setError('Root cause and corrective action are mandatory for SPC audit compliance.');
      return;
    }
    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const entry: ReactionPlanEntry = {
      id: existing?.id ?? `rp-${Date.now()}`,
      rootCause: rootCause.trim(),
      containmentAction: containmentAction.trim(),
      correctiveAction: correctiveAction.trim(),
      status: permissions.canCloseReactionPlan ? status : status === 'closed' ? 'investigating' : status,
      loggedBy: existing?.loggedBy ?? currentUser.name,
      loggedByRole: existing?.loggedByRole ?? currentUser.role,
      loggedAt: existing?.loggedAt ?? ts,
      closedBy: status === 'closed' ? currentUser.name : existing?.closedBy,
      closedAt: status === 'closed' ? ts : existing?.closedAt,
    };

    onSaveReactionPlan(subgroup.id, entry);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Subgroup #{point.index} — Inspection &amp; Reaction Plan
              </h2>
              {point.violations.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-100 text-rose-700 border border-rose-200">
                  <AlertTriangle className="w-3 h-3" /> {point.violations.length} Signal(s)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" /> In Control
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {point.timestamp} · {point.operator} ({point.shift}) · Machine {point.machineId} · Lot{' '}
              {point.lotNumber}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Primary Stat</div>
              <div className="font-mono text-sm font-semibold text-sky-700 mt-0.5">
                {point.primaryValue.toFixed(4)} {uom}
              </div>
              <div className="text-[10px] text-slate-500 font-mono">Zone {point.zone}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Secondary / Sample</div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5">
                {point.secondaryValue !== null
                  ? `${point.secondaryValue.toFixed(4)} ${uom}`
                  : `${point.defectCount ?? 0} / ${point.sampleSize}`}
              </div>
              <div className="text-[10px] text-slate-500 font-mono">n = {point.sampleSize}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Control Limits</div>
              <div className="font-mono text-[11px] text-slate-800 mt-0.5">
                UCL {point.primaryUCL.toFixed(4)}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                LCL {point.primaryLCL.toFixed(4)}
              </div>
            </div>
          </div>

          {point.readings.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] text-slate-500 mb-1.5 font-medium">
                Individual Readings ({uom})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {point.readings.map((r, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-xs text-slate-800"
                  >
                    X{i + 1}: {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {point.violations.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-rose-700">Triggered Out-of-Control Rules</div>
              {point.violations.map((v, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900"
                >
                  <strong>{v.ruleName}:</strong> {v.description}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Assignable Cause &amp; Reaction Plan (Audit Trail)
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assignable / Root Cause *
              </label>
              <textarea
                rows={2}
                disabled={!permissions.canLogReactionPlan}
                value={rootCause}
                onChange={(e) => setRootCause(e.target.value)}
                placeholder="e.g., Material lot change, worn tooling, fixture misalignment..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-sky-500 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Immediate Containment Action
              </label>
              <input
                type="text"
                disabled={!permissions.canLogReactionPlan}
                value={containmentAction}
                onChange={(e) => setContainmentAction(e.target.value)}
                placeholder="e.g., Quarantined parts since last good subgroup for 100% sort..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-sky-500 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Corrective / Preventive Action *
              </label>
              <textarea
                rows={2}
                disabled={!permissions.canLogReactionPlan}
                value={correctiveAction}
                onChange={(e) => setCorrectiveAction(e.target.value)}
                placeholder="e.g., Replaced insert, verified calibration, updated setup sheet..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-sky-500 disabled:bg-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Reaction Plan Status
                </label>
                <select
                  value={status}
                  disabled={!permissions.canLogReactionPlan}
                  onChange={(e) => setStatus(e.target.value as ReactionStatus)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-sky-500 disabled:bg-slate-100"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  {permissions.canCloseReactionPlan && <option value="closed">Closed (QE Verified)</option>}
                </select>
              </div>
              {existing && (
                <div className="text-[11px] text-slate-500 text-right">
                  Logged by <strong className="text-slate-800">{existing.loggedBy}</strong> at{' '}
                  {existing.loggedAt}
                </div>
              )}
            </div>

            {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

            {permissions.canLogReactionPlan && (
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Reaction Plan
                </button>
              </div>
            )}
          </form>

          {permissions.canExcludePoints && (
            <div className="border-t border-slate-200 pt-4 space-y-2">
              <div className="text-xs font-semibold text-amber-700">
                Quality Engineer Action: Special-Cause Exclusion
              </div>
              <p className="text-[11px] text-slate-600">
                Per AIAG SPC Manual, once an assignable cause is verified and resolved, you may exclude
                this subgroup from control limit and capability calculations while keeping it visible on
                the chart for auditability.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={excludeReason}
                  onChange={(e) => setExcludeReason(e.target.value)}
                  placeholder="Documented exclusion reason..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    onToggleExclude(subgroup.id, !subgroup.excluded, excludeReason);
                    onClose();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    subgroup.excluded
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  {subgroup.excluded ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" /> Re-Include Point
                    </>
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" /> Exclude from Calculations
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ComputedPoint, SpcAnalysisResult, SpcStudy, SubgroupRecord } from '../types/spc';
import { RolePermissions } from '../data/users';
import {
  Plus,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Ban,
  RotateCcw,
  ClipboardEdit,
  Trash2,
} from 'lucide-react';

interface DataGridTabProps {
  study: SpcStudy;
  analysis: SpcAnalysisResult;
  permissions: RolePermissions;
  currentUserName: string;
  onAddSubgroup: (record: Omit<SubgroupRecord, 'id' | 'index'>) => void;
  onSelectPoint: (point: ComputedPoint) => void;
  onToggleExclude: (subgroupId: string, exclude: boolean, reason?: string) => void;
  onDeleteSubgroup: (subgroupId: string) => void;
  onOpenImport: () => void;
}

export const DataGridTab: React.FC<DataGridTabProps> = ({
  study,
  analysis,
  permissions,
  currentUserName,
  onAddSubgroup,
  onSelectPoint,
  onToggleExclude,
  onDeleteSubgroup,
  onOpenImport,
}) => {
  const { metadata } = study;
  const isVariable = metadata.dataType === 'variable';
  const n = Math.max(1, metadata.subgroupSize);

  const [shift, setShift] = useState<'Shift 1' | 'Shift 2' | 'Shift 3'>('Shift 1');
  const [machineId, setMachineId] = useState(
    study.subgroups[study.subgroups.length - 1]?.machineId || 'LINE-01'
  );
  const [lotNumber, setLotNumber] = useState(
    study.subgroups[study.subgroups.length - 1]?.lotNumber || 'LOT-2612-D'
  );
  const [readingInputs, setReadingInputs] = useState<string[]>(() =>
    Array.from({ length: n }, () => (metadata.nominal !== null ? String(metadata.nominal) : ''))
  );
  const [sampleSizeInput, setSampleSizeInput] = useState<string>(String(metadata.subgroupSize || 200));
  const [defectCountInput, setDefectCountInput] = useState<string>('0');
  const [formError, setFormError] = useState<string | null>(null);

  React.useEffect(() => {
    setReadingInputs(
      Array.from({ length: Math.max(1, metadata.subgroupSize) }, () =>
        metadata.nominal !== null ? String(metadata.nominal) : ''
      )
    );
    setSampleSizeInput(String(metadata.subgroupSize || 200));
    setDefectCountInput('0');
    setMachineId(study.subgroups[study.subgroups.length - 1]?.machineId || 'LINE-01');
    setLotNumber(study.subgroups[study.subgroups.length - 1]?.lotNumber || 'LOT-2612-D');
  }, [study.id, metadata.subgroupSize, metadata.nominal]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    if (isVariable) {
      const parsed = readingInputs.map((v) => Number(v.trim()));
      if (parsed.some((v) => Number.isNaN(v)) || readingInputs.some((v) => v.trim() === '')) {
        setFormError(`Please enter valid numeric readings for all ${n} measurements.`);
        return;
      }
      onAddSubgroup({
        timestamp: ts,
        shift,
        operator: currentUserName,
        machineId: machineId.trim() || 'M-01',
        lotNumber: lotNumber.trim() || 'LOT-01',
        readings: parsed,
      });
    } else {
      const sSize = Number(sampleSizeInput);
      const dCount = Number(defectCountInput);
      if (Number.isNaN(sSize) || sSize <= 0 || Number.isNaN(dCount) || dCount < 0) {
        setFormError('Enter valid positive sample size and non-negative defect count.');
        return;
      }
      if ((metadata.chartType === 'p' || metadata.chartType === 'np') && dCount > sSize) {
        setFormError('Defective units cannot exceed inspected sample size.');
        return;
      }
      onAddSubgroup({
        timestamp: ts,
        shift,
        operator: currentUserName,
        machineId: machineId.trim() || 'M-01',
        lotNumber: lotNumber.trim() || 'LOT-01',
        readings: [],
        sampleSize: sSize,
        defectCount: dCount,
      });
    }
  };

  return (
    <div className="space-y-4">
      {permissions.canAddData ? (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Log New Subgroup (#{study.subgroups.length + 1})
              </h3>
              <p className="text-xs text-slate-500">
                Automated Nelson rule verification runs immediately upon entry.
              </p>
            </div>
            {permissions.canImportData && (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import Excel / CSV
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Shift</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as 'Shift 1' | 'Shift 2' | 'Shift 3')}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
              >
                <option value="Shift 1">Shift 1</option>
                <option value="Shift 2">Shift 2</option>
                <option value="Shift 3">Shift 3</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Machine / Station ID
              </label>
              <input
                type="text"
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Lot / Batch Number
              </label>
              <input
                type="text"
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {isVariable ? (
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                Individual Measurements ({metadata.uom}) — Subgroup Size n = {n}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-6 gap-2">
                {readingInputs.map((val, idx) => (
                  <div key={idx} className="relative">
                    <span className="absolute left-2 top-1.5 text-[10px] font-mono text-slate-400">
                      X{idx + 1}
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => {
                        const next = [...readingInputs];
                        next[idx] = e.target.value;
                        setReadingInputs(next);
                      }}
                      className="w-full pl-7 pr-2 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Sample Size / Units Inspected (n)
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={sampleSizeInput}
                  onChange={(e) => setSampleSizeInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {metadata.dataType === 'attribute_defective'
                    ? 'Defective Units (d)'
                    : 'Total Defects Found (c)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={defectCountInput}
                  onChange={(e) => setDefectCountInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          )}

          {formError && <p className="text-xs text-rose-600 font-medium">{formError}</p>}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" /> Record Subgroup
            </button>
          </div>
        </form>
      ) : (
        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
          <span>
            Read-only mode active for Manager role. Switch to Operator or Quality Engineer to log new
            measurements.
          </span>
        </div>
      )}

      {/* Subgroup Observation Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <h3 className="text-sm font-semibold text-slate-900">
            Subgroup Observation Grid ({analysis.points.length} records)
          </h3>
          <span className="text-xs text-slate-500">
            Showing newest first · Click action icons to log reaction plan or exclude special cause
          </span>
        </div>

        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 sticky top-0 z-10 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">#</th>
                <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                <th className="py-2.5 px-3 font-semibold">Operator / Shift</th>
                <th className="py-2.5 px-3 font-semibold">Lot</th>
                <th className="py-2.5 px-3 font-semibold">
                  {isVariable ? `Readings (${metadata.uom})` : 'Defects / n'}
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">Primary</th>
                {analysis.hasSecondaryChart && (
                  <th className="py-2.5 px-3 font-semibold text-right">Secondary</th>
                )}
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...analysis.points].reverse().map((pt) => {
                const isOoc = pt.violations.length > 0;
                return (
                  <tr
                    key={pt.subgroupId}
                    className={`transition ${
                      pt.excluded
                        ? 'bg-slate-50 text-slate-400 line-through decoration-slate-400'
                        : isOoc
                        ? 'bg-rose-50/60 hover:bg-rose-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 font-mono font-semibold text-slate-700">#{pt.index}</td>
                    <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                      {pt.timestamp}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="text-slate-800 font-medium">{pt.operator}</div>
                      <div className="text-[10px] text-slate-500">
                        {pt.shift} · {pt.machineId}
                      </div>
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-500">{pt.lotNumber}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 max-w-xs truncate">
                      {isVariable
                        ? pt.readings.map((r) => r.toFixed(3)).join(', ')
                        : `${pt.defectCount ?? 0} / ${pt.sampleSize}`}
                    </td>
                    <td className="py-2 px-3 font-mono text-right font-semibold text-slate-900">
                      {pt.primaryValue.toFixed(4)}
                    </td>
                    {analysis.hasSecondaryChart && (
                      <td className="py-2 px-3 font-mono text-right text-slate-700">
                        {pt.secondaryValue !== null ? pt.secondaryValue.toFixed(4) : '—'}
                      </td>
                    )}
                    <td className="py-2 px-3 whitespace-nowrap">
                      {pt.excluded ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700 font-medium">
                          Excluded
                        </span>
                      ) : isOoc ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-700 border border-rose-200 font-medium">
                          <AlertTriangle className="w-3 h-3" />
                          {pt.violations.map((v) => (v.ruleNumber ? `R${v.ruleNumber}` : 'OOC')).join(', ')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                          <CheckCircle2 className="w-3 h-3" /> OK
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onSelectPoint(pt)}
                          title="Inspect / Log Reaction Plan"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 transition cursor-pointer"
                        >
                          <ClipboardEdit className="w-3.5 h-3.5" />
                        </button>
                        {permissions.canExcludePoints && (
                          <button
                            onClick={() =>
                              onToggleExclude(
                                pt.subgroupId,
                                !pt.excluded,
                                pt.excluded ? undefined : 'Assignable cause verified & excluded'
                              )
                            }
                            title={pt.excluded ? 'Re-include subgroup' : 'Exclude special cause'}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700 transition cursor-pointer"
                          >
                            {pt.excluded ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        {permissions.canEditData && (
                          <button
                            onClick={() => onDeleteSubgroup(pt.subgroupId)}
                            title="Delete subgroup"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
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

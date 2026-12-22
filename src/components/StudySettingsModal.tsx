import React, { useState } from 'react';
import { ChartType, DataType, StudyMetadata } from '../types/spc';
import { recommendChartType } from '../engine/spcEngine';
import { Sparkles, X, Check } from 'lucide-react';

interface StudySettingsModalProps {
  mode: 'create' | 'edit';
  initialMetadata?: StudyMetadata;
  onClose: () => void;
  onSave: (metadata: StudyMetadata) => void;
}

const DEFAULT_META: StudyMetadata = {
  partNumber: 'PART-500',
  partName: 'New Precision Component',
  characteristic: 'Critical Dimension',
  uom: 'mm',
  processStep: 'OP-10 Final Inspection',
  customer: 'Internal QA',
  controlPlanRev: 'CP-Rev01',
  samplingFrequency: '5 pcs / hr',
  dataType: 'variable',
  chartType: 'xbar-r',
  subgroupSize: 5,
  mrSpan: 2,
  nominal: 10.0,
  usl: 10.2,
  lsl: 9.8,
  gauge: {
    gaugeId: 'CMM-01',
    gaugeName: 'Mitutoyo Crysta-Apex CMM',
    calibrationDue: '2027-06-30',
    gageRRPercent: 6.5,
    ndc: 15,
    resolution: 0.001,
  },
};

export const StudySettingsModal: React.FC<StudySettingsModalProps> = ({
  mode,
  initialMetadata,
  onClose,
  onSave,
}) => {
  const [meta, setMeta] = useState<StudyMetadata>(() =>
    initialMetadata
      ? { ...initialMetadata, gauge: { ...initialMetadata.gauge } }
      : { ...DEFAULT_META, gauge: { ...DEFAULT_META.gauge } }
  );
  const [isVariableN, setIsVariableN] = useState(
    initialMetadata ? initialMetadata.chartType === 'p' || initialMetadata.chartType === 'u' : false
  );

  const recommendation = recommendChartType(meta.dataType, meta.subgroupSize, isVariableN);

  const handleApplyRecommendation = () => {
    setMeta((m) => ({ ...m, chartType: recommendation.chartType }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(meta);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === 'create' ? 'Create New SPC Study' : 'Part, Specification & MSA Setup'}
            </h2>
            <p className="text-xs text-slate-500">
              Configure characteristic tolerances, control chart type, and measurement system (Gage R&amp;R).
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 mb-2.5">
              1. Part &amp; Process Metadata
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">Part Number *</label>
                <input
                  required
                  value={meta.partNumber}
                  onChange={(e) => setMeta({ ...meta, partNumber: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 font-medium mb-1">Part Name *</label>
                <input
                  required
                  value={meta.partName}
                  onChange={(e) => setMeta({ ...meta, partName: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Characteristic *</label>
                <input
                  required
                  value={meta.characteristic}
                  onChange={(e) => setMeta({ ...meta, characteristic: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Unit of Measure (UoM)</label>
                <input
                  value={meta.uom}
                  onChange={(e) => setMeta({ ...meta, uom: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Control Plan Rev</label>
                <input
                  value={meta.controlPlanRev}
                  onChange={(e) => setMeta({ ...meta, controlPlanRev: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Process Step</label>
                <input
                  value={meta.processStep}
                  onChange={(e) => setMeta({ ...meta, processStep: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Customer</label>
                <input
                  value={meta.customer}
                  onChange={(e) => setMeta({ ...meta, customer: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Sampling Frequency</label>
                <input
                  value={meta.samplingFrequency}
                  onChange={(e) => setMeta({ ...meta, samplingFrequency: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 mb-2.5">
              2. Control Chart Selection &amp; Specification Limits
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">Data Type</label>
                <select
                  value={meta.dataType}
                  onChange={(e) => {
                    const dt = e.target.value as DataType;
                    const rec = recommendChartType(dt, meta.subgroupSize, isVariableN);
                    setMeta({ ...meta, dataType: dt, chartType: rec.chartType });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                >
                  <option value="variable">Variable (Continuous)</option>
                  <option value="attribute_defective">Attribute (Defective Units)</option>
                  <option value="attribute_defects">Attribute (Defects Count)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Subgroup Size (n)</label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={meta.subgroupSize}
                  onChange={(e) => {
                    const nVal = Math.max(1, Number(e.target.value) || 1);
                    setMeta({ ...meta, subgroupSize: nVal });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Selected Chart Pair</label>
                <select
                  value={meta.chartType}
                  onChange={(e) => setMeta({ ...meta, chartType: e.target.value as ChartType })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                >
                  {meta.dataType === 'variable' ? (
                    <>
                      <option value="xbar-r">X̄-R (2 ≤ n ≤ 10)</option>
                      <option value="xbar-s">X̄-S (n &gt; 10)</option>
                      <option value="i-mr">I-MR (n = 1)</option>
                    </>
                  ) : meta.dataType === 'attribute_defective' ? (
                    <>
                      <option value="p">p-Chart (Proportion Defective)</option>
                      <option value="np">np-Chart (Count of Defectives)</option>
                    </>
                  ) : (
                    <>
                      <option value="c">c-Chart (Count of Defects)</option>
                      <option value="u">u-Chart (Defects per Unit)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {meta.dataType !== 'variable' && (
              <label className="inline-flex items-center gap-2 text-slate-700 mb-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVariableN}
                  onChange={(e) => setIsVariableN(e.target.checked)}
                  className="accent-sky-600"
                />
                Sample size (n) varies between subgroups
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-600 shrink-0" />
                <span>
                  Recommended: <strong className="font-mono uppercase">{recommendation.chartType}</strong> —{' '}
                  {recommendation.reason}
                </span>
              </div>
              {meta.chartType !== recommendation.chartType && (
                <button
                  type="button"
                  onClick={handleApplyRecommendation}
                  className="px-2.5 py-1 rounded bg-sky-600 text-white font-semibold text-[11px] cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>

            {meta.dataType === 'variable' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Lower Spec Limit (LSL)</label>
                  <input
                    type="number"
                    step="any"
                    value={meta.lsl ?? ''}
                    onChange={(e) =>
                      setMeta({ ...meta, lsl: e.target.value === '' ? null : Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Nominal / Target (T)</label>
                  <input
                    type="number"
                    step="any"
                    value={meta.nominal ?? ''}
                    onChange={(e) =>
                      setMeta({
                        ...meta,
                        nominal: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Upper Spec Limit (USL)</label>
                  <input
                    type="number"
                    step="any"
                    value={meta.usl ?? ''}
                    onChange={(e) =>
                      setMeta({ ...meta, usl: e.target.value === '' ? null : Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 mb-2.5">
              3. Gauge &amp; Measurement System Analysis (MSA / Gage R&amp;R)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">Gauge / Instrument ID</label>
                <input
                  value={meta.gauge.gaugeId}
                  onChange={(e) =>
                    setMeta({ ...meta, gauge: { ...meta.gauge, gaugeId: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 font-medium mb-1">Instrument Description</label>
                <input
                  value={meta.gauge.gaugeName}
                  onChange={(e) =>
                    setMeta({ ...meta, gauge: { ...meta.gauge, gaugeName: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Calibration Due Date</label>
                <input
                  type="date"
                  value={meta.gauge.calibrationDue}
                  onChange={(e) =>
                    setMeta({ ...meta, gauge: { ...meta.gauge, calibrationDue: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">% Gage R&amp;R (&lt;10% Ideal)</label>
                <input
                  type="number"
                  step="0.1"
                  value={meta.gauge.gageRRPercent}
                  onChange={(e) =>
                    setMeta({
                      ...meta,
                      gauge: { ...meta.gauge, gageRRPercent: Number(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">ndc (Distinct Categories ≥ 5)</label>
                <input
                  type="number"
                  min={1}
                  value={meta.gauge.ndc}
                  onChange={(e) =>
                    setMeta({
                      ...meta,
                      gauge: { ...meta.gauge, ndc: Number(e.target.value) || 1 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> {mode === 'create' ? 'Create Study' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

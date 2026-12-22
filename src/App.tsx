import React, { useEffect, useMemo, useState } from 'react';
import {
  AuditLogEntry,
  ComputedPoint,
  NelsonRuleConfig,
  ReactionPlanEntry,
  SpcAnalysisResult,
  SpcStudy,
  StudyMetadata,
  SubgroupRecord,
} from './types/spc';
import { createInitialStudies } from './data/sampleStudies';
import { getPermissions, USER_PROFILES } from './data/users';
import { analyzeStudy } from './engine/spcEngine';
import { DEFAULT_NELSON_CONFIG } from './engine/nelsonRules';
import { ControlChartSVG } from './components/ControlChartSVG';
import { HistogramCapability } from './components/HistogramCapability';
import { NelsonRulesPanel } from './components/NelsonRulesPanel';
import { DataGridTab } from './components/DataGridTab';
import { ReactionPlanModal } from './components/ReactionPlanModal';
import { ExcelImportModal } from './components/ExcelImportModal';
import { StudySettingsModal } from './components/StudySettingsModal';
import { AuditTrailView, ExecutiveOverview } from './components/AuditAndExecutiveTab';
import { exportStudyToExcel, exportStudyToPDF } from './utils/exportUtils';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  FileText,
  Gauge,
  History,
  LayoutDashboard,
  Lock,
  Plus,
  RotateCcw,
  Settings,
  ShieldAlert,
  Table2,
  Unlock,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

const STORAGE_KEY = 'quantra_spc_studies_v1';

type ActiveTab = 'charts' | 'capability' | 'data' | 'audit' | 'executive';

function nowTimestamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}`;
}

export function App() {
  const [studies, setStudies] = useState<SpcStudy[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SpcStudy[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore corrupted storage
    }
    return createInitialStudies();
  });

  const [activeStudyId, setActiveStudyId] = useState<string>(() => studies[0]?.id ?? 'study-496p');
  const [activeTab, setActiveTab] = useState<ActiveTab>('charts');
  const [currentUserId, setCurrentUserId] = useState<string>(USER_PROFILES[0].id);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showZones, setShowZones] = useState<boolean>(true);

  const [selectedPoint, setSelectedPoint] = useState<ComputedPoint | null>(null);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [settingsModalMode, setSettingsModalMode] = useState<'create' | 'edit' | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studies));
    } catch {
      // ignore quota errors
    }
  }, [studies]);

  const currentUser = useMemo(
    () => USER_PROFILES.find((u) => u.id === currentUserId) ?? USER_PROFILES[0],
    [currentUserId]
  );
  const permissions = useMemo(() => getPermissions(currentUser.role), [currentUser.role]);

  const allAnalyses = useMemo(() => {
    const map: Record<string, SpcAnalysisResult> = {};
    for (const s of studies) {
      map[s.id] = analyzeStudy(s);
    }
    return map;
  }, [studies]);

  const activeStudy = useMemo(
    () => studies.find((s) => s.id === activeStudyId) ?? studies[0],
    [studies, activeStudyId]
  );
  const activeAnalysis = allAnalyses[activeStudy.id];

  const updateActiveStudy = (
    updater: (study: SpcStudy) => SpcStudy,
    auditEntry?: Omit<AuditLogEntry, 'id' | 'timestamp' | 'user' | 'role'>
  ) => {
    setStudies((prev) =>
      prev.map((s) => {
        if (s.id !== activeStudy.id) return s;
        const updated = updater(s);
        const ts = nowTimestamp();
        const nextLog = auditEntry
          ? [
              ...updated.auditLog,
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp: ts,
                user: currentUser.name,
                role: currentUser.role,
                ...auditEntry,
              },
            ]
          : updated.auditLog;
        return { ...updated, auditLog: nextLog, updatedAt: ts };
      })
    );
  };

  const handleAddSubgroup = (record: Omit<SubgroupRecord, 'id' | 'index'>) => {
    const newId = `sg-${Date.now()}`;
    const newIndex = activeStudy.subgroups.length + 1;
    const newRecord: SubgroupRecord = { ...record, id: newId, index: newIndex };

    const candidateStudy: SpcStudy = {
      ...activeStudy,
      subgroups: [...activeStudy.subgroups, newRecord],
    };
    const candidateAnalysis = analyzeStudy(candidateStudy);
    const addedPoint = candidateAnalysis.points.find((p) => p.subgroupId === newId);

    updateActiveStudy(
      (s) => ({ ...s, subgroups: [...s.subgroups, newRecord] }),
      {
        action: 'DATA_ADDED',
        subgroupIndex: newIndex,
        details: `Recorded Subgroup #${newIndex} (${
          record.readings.length > 0
            ? `readings: ${record.readings.join(', ')}`
            : `defects: ${record.defectCount}/${record.sampleSize}`
        }).`,
      }
    );

    if (addedPoint && addedPoint.violations.length > 0 && permissions.canLogReactionPlan) {
      setSelectedPoint(addedPoint);
    }
  };

  const handleToggleLockLimits = () => {
    if (!permissions.canLockLimits) return;
    if (activeStudy.frozenLimits.isLocked) {
      updateActiveStudy(
        (s) => ({
          ...s,
          frozenLimits: { ...s.frozenLimits, isLocked: false },
        }),
        {
          action: 'LIMITS_UNLOCKED',
          details: 'Unlocked baseline control limits; reverted to dynamic recalculation.',
        }
      );
    } else {
      const includedCount = activeStudy.subgroups.filter((s) => !s.excluded).length;
      updateActiveStudy(
        (s) => ({
          ...s,
          frozenLimits: {
            isLocked: true,
            lockedAt: nowTimestamp(),
            lockedBy: currentUser.name,
            baselineSubgroupCount: includedCount,
            primaryCL: activeAnalysis.primaryCL,
            primaryUCL: activeAnalysis.primaryUCL,
            primaryLCL: activeAnalysis.primaryLCL,
            primarySigma: activeAnalysis.primarySigma,
            secondaryCL: activeAnalysis.secondaryCL ?? undefined,
            secondaryUCL: activeAnalysis.secondaryUCL ?? undefined,
            secondaryLCL: activeAnalysis.secondaryLCL ?? undefined,
            sigmaWithin: activeAnalysis.capability?.sigmaWithin,
          },
        }),
        {
          action: 'LIMITS_LOCKED',
          details: `Froze baseline control limits from ${includedCount} subgroups (CL=${activeAnalysis.primaryCL.toFixed(
            4
          )}, UCL=${activeAnalysis.primaryUCL.toFixed(4)}, LCL=${activeAnalysis.primaryLCL.toFixed(
            4
          )}).`,
        }
      );
    }
  };

  const handleSaveReactionPlan = (subgroupId: string, entry: ReactionPlanEntry) => {
    const sg = activeStudy.subgroups.find((s) => s.id === subgroupId);
    updateActiveStudy(
      (s) => ({
        ...s,
        subgroups: s.subgroups.map((item) =>
          item.id === subgroupId ? { ...item, reactionPlan: entry } : item
        ),
      }),
      {
        action: entry.status === 'closed' ? 'REACTION_CLOSED' : 'REACTION_LOGGED',
        subgroupIndex: sg?.index,
        details: `Subgroup #${sg?.index}: ${entry.rootCause} [${entry.status.toUpperCase()}]`,
      }
    );
  };

  const handleToggleExclude = (subgroupId: string, exclude: boolean, reason?: string) => {
    if (!permissions.canExcludePoints) return;
    const sg = activeStudy.subgroups.find((s) => s.id === subgroupId);
    updateActiveStudy(
      (s) => ({
        ...s,
        subgroups: s.subgroups.map((item) =>
          item.id === subgroupId ? { ...item, excluded: exclude, excludeReason: reason } : item
        ),
      }),
      {
        action: exclude ? 'POINT_EXCLUDED' : 'POINT_INCLUDED',
        subgroupIndex: sg?.index,
        details: exclude
          ? `Excluded Subgroup #${sg?.index} from calculations (${reason || 'Special cause'}).`
          : `Re-included Subgroup #${sg?.index} in calculations.`,
      }
    );
  };

  const handleDeleteSubgroup = (subgroupId: string) => {
    if (!permissions.canEditData) return;
    const sg = activeStudy.subgroups.find((s) => s.id === subgroupId);
    updateActiveStudy(
      (s) => ({
        ...s,
        subgroups: s.subgroups
          .filter((item) => item.id !== subgroupId)
          .map((item, idx) => ({ ...item, index: idx + 1 })),
      }),
      {
        action: 'DATA_EDITED',
        subgroupIndex: sg?.index,
        details: `Deleted Subgroup #${sg?.index} and re-indexed study.`,
      }
    );
  };

  const handleImportSubgroups = (
    records: Omit<SubgroupRecord, 'id' | 'index'>[],
    replaceExisting: boolean
  ) => {
    updateActiveStudy(
      (s) => {
        const base = replaceExisting ? [] : s.subgroups;
        const appended: SubgroupRecord[] = records.map((r, i) => ({
          ...r,
          id: `imp-${Date.now()}-${i}`,
          index: base.length + i + 1,
        }));
        return { ...s, subgroups: [...base, ...appended] };
      },
      {
        action: 'DATA_IMPORTED',
        details: `Imported ${records.length} subgroups from Excel/CSV (${
          replaceExisting ? 'replaced existing data' : 'appended to study'
        }).`,
      }
    );
  };

  const handleChangeNelsonConfig = (next: NelsonRuleConfig) => {
    if (!permissions.canEditMetadata) return;
    updateActiveStudy((s) => ({ ...s, nelsonConfig: next }));
  };

  const handleSaveStudySettings = (metadata: StudyMetadata) => {
    if (settingsModalMode === 'create') {
      const newId = `study-${Date.now()}`;
      const ts = nowTimestamp();
      const created: SpcStudy = {
        id: newId,
        metadata,
        subgroups: [],
        frozenLimits: { isLocked: false, primaryCL: 0, primaryUCL: 0, primaryLCL: 0 },
        nelsonConfig: { ...DEFAULT_NELSON_CONFIG },
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            timestamp: ts,
            user: currentUser.name,
            role: currentUser.role,
            action: 'STUDY_CREATED',
            details: `Created ${metadata.chartType.toUpperCase()} study for ${metadata.partNumber} (${metadata.characteristic}).`,
          },
        ],
        updatedAt: ts,
      };
      setStudies((prev) => [...prev, created]);
      setActiveStudyId(newId);
      setActiveTab('data');
    } else {
      updateActiveStudy(
        (s) => ({ ...s, metadata }),
        {
          action: 'METADATA_UPDATED',
          details: `Updated specs/MSA for ${metadata.partNumber} (Chart: ${metadata.chartType.toUpperCase()}, LSL: ${
            metadata.lsl ?? 'N/A'
          }, USL: ${metadata.usl ?? 'N/A'}).`,
        }
      );
    }
  };

  const handleResetDemo = () => {
    const fresh = createInitialStudies();
    setStudies(fresh);
    setActiveStudyId(fresh[0].id);
    setActiveTab('charts');
  };

  const selectedSubgroupRecord = selectedPoint
    ? activeStudy.subgroups.find((s) => s.id === selectedPoint.subgroupId) ?? null
    : null;

  const calDueDate = new Date(activeStudy.metadata.gauge.calibrationDue);
  const isCalOverdue = calDueDate < new Date();
  const includedCount = activeStudy.subgroups.filter((s) => !s.excluded).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Global Command Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-2.5 shadow-2xs">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-900">QUANTRA SPC</h1>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-50 text-sky-700 border border-sky-200 font-medium">
                  AIAG / IATF 16949
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Industry Statistical Process Control &amp; Capability Suite
              </p>
            </div>
          </div>

          {/* Right Controls: Export + Role Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => exportStudyToExcel(activeStudy, activeAnalysis)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs text-emerald-700 font-medium transition cursor-pointer"
              title="Export Multi-Sheet Excel Report (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </button>
            <button
              onClick={() => exportStudyToPDF(activeStudy, activeAnalysis)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs text-sky-700 font-medium transition cursor-pointer"
              title="Export Engineering PDF Report"
            >
              <FileText className="w-3.5 h-3.5" /> PDF
            </button>

            <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
              <UserCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <select
                value={currentUserId}
                onChange={(e) => setCurrentUserId(e.target.value)}
                aria-label="Active User Role"
                className="bg-transparent text-xs text-slate-800 font-medium focus:outline-none cursor-pointer"
              >
                {USER_PROFILES.map((u) => (
                  <option key={u.id} value={u.id} className="bg-white text-slate-900">
                    [{u.badge}] {u.name} — {u.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto flex flex-col lg:flex-row">
        {/* Left Study Sidebar */}
        <aside className="w-full lg:w-68 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-3 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Control Plans ({studies.length})
            </span>
            {permissions.canManageStudies && (
              <button
                onClick={() => setSettingsModalMode('create')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-medium transition cursor-pointer"
              >
                <Plus className="w-3 h-3" /> New
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {studies.map((s) => {
              const an = allAnalyses[s.id];
              const isSelected = s.id === activeStudy.id && activeTab !== 'executive';
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setActiveStudyId(s.id);
                    if (activeTab === 'executive') setActiveTab('charts');
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50/70 border-sky-400 shadow-2xs'
                      : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-sky-700">
                      {s.metadata.partNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {s.frozenLimits.isLocked && <Lock className="w-3 h-3 text-amber-600" />}
                      <span
                        className={`w-2 h-2 rounded-full ${
                          an?.inControl ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'
                        }`}
                      />
                    </div>
                  </div>
                  <div className="text-xs text-slate-800 font-medium truncate mt-0.5">
                    {s.metadata.characteristic}
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-slate-500">
                    <span className="uppercase">{s.metadata.chartType}</span>
                    <span>
                      {an?.capability?.cpk !== undefined && an.capability.cpk !== null
                        ? `Cpk ${an.capability.cpk.toFixed(2)}`
                        : an?.attributeSummary
                        ? `Yield ${an.attributeSummary.yieldPercent.toFixed(1)}%`
                        : `${s.subgroups.length} pts`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <button
              onClick={() => setActiveTab('executive')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                activeTab === 'executive'
                  ? 'bg-sky-50 border-sky-300 text-sky-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-sky-600" /> Plant Executive View
            </button>
            <button
              onClick={handleResetDemo}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Sample Datasets
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 lg:p-6 space-y-4 overflow-x-hidden">
          {activeTab === 'executive' ? (
            <ExecutiveOverview
              studies={studies}
              analyses={allAnalyses}
              onSelectStudy={(id) => {
                setActiveStudyId(id);
                setActiveTab('charts');
              }}
            />
          ) : (
            <>
              {/* Active Part Header & Telemetry Strip */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 font-mono text-xs font-bold text-sky-700">
                        {activeStudy.metadata.partNumber}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900">
                        {activeStudy.metadata.characteristic}
                      </h2>
                      <span className="text-xs font-mono text-slate-500">
                        ({activeStudy.metadata.uom})
                      </span>
                      {activeAnalysis.inControl ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" /> In Control
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="w-3.5 h-3.5" /> {activeAnalysis.violations.length}{' '}
                          OOC Signal(s)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {activeStudy.metadata.partName} · {activeStudy.metadata.processStep} ·{' '}
                      {activeStudy.metadata.controlPlanRev}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {permissions.canLockLimits && (
                      <button
                        onClick={handleToggleLockLimits}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          activeStudy.frozenLimits.isLocked
                            ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400 hover:bg-sky-50/50'
                        }`}
                      >
                        {activeStudy.frozenLimits.isLocked ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Unlock Limits
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Freeze Baseline Limits
                          </>
                        )}
                      </button>
                    )}
                    {permissions.canEditMetadata && (
                      <button
                        onClick={() => setSettingsModalMode('edit')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-xs text-slate-700 font-medium transition cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5" /> Setup &amp; Specs
                      </button>
                    )}
                  </div>
                </div>

                {/* Spec & MSA Metadata Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                  <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] text-slate-500 uppercase">Chart / Subgroup</div>
                    <div className="font-mono font-semibold text-slate-900 uppercase mt-0.5">
                      {activeStudy.metadata.chartType} (n={activeStudy.metadata.subgroupSize})
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] text-slate-500 uppercase">Spec (LSL / T / USL)</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">
                      {activeStudy.metadata.dataType === 'variable'
                        ? `${activeStudy.metadata.lsl ?? '—'} / ${activeStudy.metadata.nominal ?? '—'} / ${
                            activeStudy.metadata.usl ?? '—'
                          }`
                        : 'Attribute (No LSL/USL)'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] text-slate-500 uppercase">Baseline Subgroups</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                      <span>k = {includedCount}</span>
                      {includedCount < 20 && (
                        <span className="text-[10px] text-amber-600">(Rec ≥ 20)</span>
                      )}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
                    <div className="text-[10px] text-slate-500 uppercase">
                      {activeAnalysis.capability ? 'Cpk / Ppk' : 'DPMO / Yield'}
                    </div>
                    <div className="font-mono font-semibold text-sky-700 mt-0.5">
                      {activeAnalysis.capability
                        ? `${activeAnalysis.capability.cpk?.toFixed(2) ?? 'N/A'} / ${
                            activeAnalysis.capability.ppk?.toFixed(2) ?? 'N/A'
                          }`
                        : activeAnalysis.attributeSummary
                        ? `${Math.round(activeAnalysis.attributeSummary.dpmo).toLocaleString()} / ${activeAnalysis.attributeSummary.yieldPercent.toFixed(
                            2
                          )}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80 col-span-2">
                    <div className="text-[10px] text-slate-500 uppercase flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="w-3 h-3 text-sky-600" /> MSA / Gauge:{' '}
                        {activeStudy.metadata.gauge.gaugeId}
                      </span>
                      <span className={isCalOverdue ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-medium'}>
                        {isCalOverdue ? 'CAL OVERDUE' : `Cal Due ${activeStudy.metadata.gauge.calibrationDue}`}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-800 mt-0.5 flex items-center justify-between">
                      <span className="truncate mr-2">{activeStudy.metadata.gauge.gaugeName}</span>
                      <span
                        className={
                          activeStudy.metadata.gauge.gageRRPercent < 10
                            ? 'text-emerald-600 font-semibold shrink-0'
                            : 'text-amber-600 font-semibold shrink-0'
                        }
                      >
                        %GRR {activeStudy.metadata.gauge.gageRRPercent}% · ndc{' '}
                        {activeStudy.metadata.gauge.ndc}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Workspace Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
                {[
                  { id: 'charts', label: 'Control Charts & Rules', icon: Activity },
                  {
                    id: 'capability',
                    label:
                      activeStudy.metadata.dataType === 'variable'
                        ? 'Capability & Histogram'
                        : 'Attribute Performance',
                    icon: BarChart3,
                  },
                  { id: 'data', label: `Data Grid (${activeStudy.subgroups.length})`, icon: Table2 },
                  { id: 'audit', label: `Audit Trail (${activeStudy.auditLog.length})`, icon: History },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as ActiveTab)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activeTab === 'charts' && (
                <div className="space-y-4">
                  <ControlChartSVG
                    analysis={activeAnalysis}
                    uom={activeStudy.metadata.uom}
                    hoveredIndex={hoveredIndex}
                    onHoverIndex={setHoveredIndex}
                    onSelectPoint={(pt) => setSelectedPoint(pt)}
                    showZones={showZones}
                    onToggleZones={() => setShowZones((z) => !z)}
                  />
                  <NelsonRulesPanel
                    config={activeStudy.nelsonConfig}
                    canEditConfig={permissions.canEditMetadata}
                    onChangeConfig={handleChangeNelsonConfig}
                    violations={activeAnalysis.violations}
                    points={activeAnalysis.points}
                    onOpenReactionPlan={(pt) => setSelectedPoint(pt)}
                  />
                </div>
              )}

              {activeTab === 'capability' && (
                <div>
                  {activeAnalysis.capability ? (
                    <HistogramCapability
                      metadata={activeStudy.metadata}
                      capability={activeAnalysis.capability}
                      histogram={activeAnalysis.histogram}
                    />
                  ) : activeAnalysis.attributeSummary ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
                      <div className="flex items-center gap-2 text-sky-700">
                        <ShieldAlert className="w-5 h-5" />
                        <h3 className="text-base font-semibold">
                          Attribute Process Performance ({activeStudy.metadata.chartType.toUpperCase()}-Chart)
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600">
                        Continuous capability indices (Cp/Cpk) apply to variable data. Attribute charts
                        are evaluated via average defect/defective rate, DPMO, and First-Pass Yield.
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                          <div className="text-xs text-slate-500">Total Inspected</div>
                          <div className="text-2xl font-mono font-bold text-slate-900 mt-1">
                            {activeAnalysis.attributeSummary.totalInspected.toLocaleString()}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                          <div className="text-xs text-slate-500">Total Defects / Rejects</div>
                          <div className="text-2xl font-mono font-bold text-rose-600 mt-1">
                            {activeAnalysis.attributeSummary.totalDefects.toLocaleString()}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                          <div className="text-xs text-slate-500">DPMO</div>
                          <div className="text-2xl font-mono font-bold text-amber-600 mt-1">
                            {Math.round(activeAnalysis.attributeSummary.dpmo).toLocaleString()}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                          <div className="text-xs text-slate-500">Process Yield</div>
                          <div className="text-2xl font-mono font-bold text-emerald-600 mt-1">
                            {activeAnalysis.attributeSummary.yieldPercent.toFixed(3)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-500 text-sm bg-white border border-slate-200 rounded-xl">
                      Add subgroup data in the Data Grid tab to compute capability indices.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'data' && (
                <DataGridTab
                  study={activeStudy}
                  analysis={activeAnalysis}
                  permissions={permissions}
                  currentUserName={currentUser.name}
                  onAddSubgroup={handleAddSubgroup}
                  onSelectPoint={(pt) => setSelectedPoint(pt)}
                  onToggleExclude={handleToggleExclude}
                  onDeleteSubgroup={handleDeleteSubgroup}
                  onOpenImport={() => setShowImportModal(true)}
                />
              )}

              {activeTab === 'audit' && <AuditTrailView auditLog={activeStudy.auditLog} />}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {selectedPoint && selectedSubgroupRecord && (
        <ReactionPlanModal
          point={selectedPoint}
          subgroup={selectedSubgroupRecord}
          uom={activeStudy.metadata.uom}
          currentUser={currentUser}
          permissions={permissions}
          onClose={() => setSelectedPoint(null)}
          onSaveReactionPlan={handleSaveReactionPlan}
          onToggleExclude={handleToggleExclude}
        />
      )}

      {showImportModal && (
        <ExcelImportModal
          metadata={activeStudy.metadata}
          onClose={() => setShowImportModal(false)}
          onImportSubgroups={handleImportSubgroups}
        />
      )}

      {settingsModalMode && (
        <StudySettingsModal
          mode={settingsModalMode}
          initialMetadata={settingsModalMode === 'edit' ? activeStudy.metadata : undefined}
          onClose={() => setSettingsModalMode(null)}
          onSave={handleSaveStudySettings}
        />
      )}
    </div>
  );
}

export default App;

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { StudyMetadata, SubgroupRecord } from '../types/spc';
import { FileSpreadsheet, Upload, X, CheckCircle2 } from 'lucide-react';

interface ExcelImportModalProps {
  metadata: StudyMetadata;
  onClose: () => void;
  onImportSubgroups: (records: Omit<SubgroupRecord, 'id' | 'index'>[], replaceExisting: boolean) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  metadata,
  onClose,
  onImportSubgroups,
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [timestampCol, setTimestampCol] = useState<string>('');
  const [operatorCol, setOperatorCol] = useState<string>('');
  const [lotCol, setLotCol] = useState<string>('');
  const [selectedReadingCols, setSelectedReadingCols] = useState<string[]>([]);
  const [sampleSizeCol, setSampleSizeCol] = useState<string>('');
  const [defectCol, setDefectCol] = useState<string>('');
  const [replaceExisting, setReplaceExisting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isVariable = metadata.dataType === 'variable';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      if (json.length === 0) {
        setError('Uploaded sheet contains no data rows.');
        return;
      }

      const cols = Object.keys(json[0]);
      setHeaders(cols);
      setRows(json);

      const tsMatch = cols.find((c) => /date|time|ts/i.test(c)) || '';
      const opMatch = cols.find((c) => /oper|user|tech/i.test(c)) || '';
      const lotMatch = cols.find((c) => /lot|batch|heat/i.test(c)) || '';
      setTimestampCol(tsMatch);
      setOperatorCol(opMatch);
      setLotCol(lotMatch);

      if (isVariable) {
        const numericCols = cols.filter((c) => {
          if (c === tsMatch || c === opMatch || c === lotMatch || /^#|subgroup|id|index/i.test(c)) {
            return false;
          }
          const sampleVals = json.slice(0, 5).map((r) => Number(r[c]));
          return sampleVals.every((v) => !Number.isNaN(v) && v !== 0);
        });
        setSelectedReadingCols(numericCols.slice(0, Math.max(1, metadata.subgroupSize)));
      } else {
        setSampleSizeCol(cols.find((c) => /size|inspected|^n$/i.test(c)) || '');
        setDefectCol(cols.find((c) => /defect|reject|fail|count|^d$|^c$/i.test(c)) || '');
      }
    } catch {
      setError('Failed to parse file. Please upload a valid .xlsx, .xls, or .csv file.');
    }
  };

  const toggleReadingCol = (col: string) => {
    setSelectedReadingCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleConfirmImport = () => {
    setError(null);
    if (rows.length === 0) return;

    const imported: Omit<SubgroupRecord, 'id' | 'index'>[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const ts = timestampCol && r[timestampCol] ? String(r[timestampCol]) : new Date().toISOString().slice(0, 16).replace('T', ' ');
      const op = operatorCol && r[operatorCol] ? String(r[operatorCol]) : 'Imported';
      const lot = lotCol && r[lotCol] ? String(r[lotCol]) : 'IMP-LOT';

      if (isVariable) {
        if (selectedReadingCols.length === 0) {
          setError('Select at least one numeric reading column.');
          return;
        }
        const readings = selectedReadingCols
          .map((col) => Number(r[col]))
          .filter((v) => !Number.isNaN(v));
        if (readings.length === 0) continue;
        imported.push({
          timestamp: ts,
          shift: 'Shift 1',
          operator: op,
          machineId: 'IMPORTED',
          lotNumber: lot,
          readings,
        });
      } else {
        if (!defectCol) {
          setError('Select the Defects / Defectives count column.');
          return;
        }
        const dCount = Number(r[defectCol]);
        const sSize = sampleSizeCol ? Number(r[sampleSizeCol]) : metadata.subgroupSize || 1;
        if (Number.isNaN(dCount)) continue;
        imported.push({
          timestamp: ts,
          shift: 'Shift 1',
          operator: op,
          machineId: 'IMPORTED',
          lotNumber: lot,
          readings: [],
          sampleSize: Number.isNaN(sSize) || sSize <= 0 ? 1 : sSize,
          defectCount: Math.max(0, dCount),
        });
      }
    }

    if (imported.length === 0) {
      setError('No valid numeric rows found with the current column mapping.');
      return;
    }

    onImportSubgroups(imported, replaceExisting);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Import Excel / CSV Subgroup Data
              </h2>
              <p className="text-xs text-slate-500">
                Supports .xlsx, .xls, and .csv sheets (e.g., SPC_496P_12.6ohm.xlsx)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 hover:border-sky-400 rounded-xl bg-slate-50 hover:bg-sky-50/40 cursor-pointer transition">
            <Upload className="w-7 h-7 text-sky-600 mb-2" />
            <span className="text-sm font-medium text-slate-800">
              {fileName ? `Loaded: ${fileName} (${rows.length} rows)` : 'Choose .xlsx, .xls, or .csv file'}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              First row should contain column headers
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFile}
              className="hidden"
            />
          </label>

          {headers.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Timestamp Column (Optional)</label>
                  <select
                    value={timestampCol}
                    onChange={(e) => setTimestampCol(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                  >
                    <option value="">— Auto-generate —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Operator Column (Optional)</label>
                  <select
                    value={operatorCol}
                    onChange={(e) => setOperatorCol(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                  >
                    <option value="">— None —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Lot / Batch Column (Optional)</label>
                  <select
                    value={lotCol}
                    onChange={(e) => setLotCol(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                  >
                    <option value="">— None —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isVariable ? (
                <div>
                  <label className="block text-xs text-slate-700 font-medium mb-1.5">
                    Select Measurement Reading Columns (X1..Xn) — {selectedReadingCols.length} selected
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {headers.map((h) => {
                      const active = selectedReadingCols.includes(h);
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => toggleReadingCol(h)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition cursor-pointer ${
                            active
                              ? 'bg-sky-50 border-sky-400 text-sky-800 font-semibold'
                              : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {h}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Sample Size (n) Column</label>
                    <select
                      value={sampleSizeCol}
                      onChange={(e) => setSampleSizeCol(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                    >
                      <option value="">— Use Fixed n ({metadata.subgroupSize}) —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Defects / Defectives Column *</label>
                    <select
                      value={defectCol}
                      onChange={(e) => setDefectCol(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900"
                    >
                      <option value="">— Select Column —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-[11px] font-mono text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      {headers.slice(0, 8).map((h) => (
                        <th key={h} className="px-2.5 py-1.5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {rows.slice(0, 4).map((r, i) => (
                      <tr key={i}>
                        {headers.slice(0, 8).map((h) => (
                          <td key={h} className="px-2.5 py-1.5 truncate max-w-[120px]">
                            {String(r[h] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="accent-sky-600"
                />
                Replace existing subgroup rows (unchecked appends to current study)
              </label>
            </>
          )}

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Import {rows.length} Rows
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

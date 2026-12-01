'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { importCashbackBatch, type TrxRow } from './actions';
import { exportProcessedToPdf, type ProcessedRow } from '@/lib/export-pdf';

interface SkippedRow {
  trx_no: string;
  card_no: string;
  reason: string;
}

interface ImportSummary {
  transactions_processed: number;
  transactions_skipped: number;
  total_points_allocated: number;
  total_trx_amount: number;
  processed: ProcessedRow[];
  errors: SkippedRow[];
}

function parseExcelDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      return excelSerialToISO(parseFloat(trimmed));
    }
    const parsed = new Date(trimmed.replace(' ', 'T'));
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
    return null;
  }

  if (typeof value === 'number') {
    return excelSerialToISO(value);
  }

  return null;
}

function excelSerialToISO(serial: number): string {
  const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const ms = EXCEL_EPOCH + serial * MS_PER_DAY;
  return new Date(ms).toISOString();
}

export default function ImportForm() {
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<TrxRow[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [filteredRows, setFilteredRows] = useState(0);
  const [allData, setAllData] = useState<TrxRow[]>([]);
  const [result, setResult] = useState<{
    success?: boolean;
    error?: string;
    summary?: ImportSummary;
  } | null>(null);

  // Stats-state — bovenaan, bij de andere hooks
  const [stats, setStats] = useState<{
    totalTrxAmount: number;
    totalPoints: number;
  }>({ totalTrxAmount: 0, totalPoints: 0 });

  async function parseFile(file: File) {
    setParsing(true);
    setResult(null);
    setPreview([]);
    setAllData([]);
    setStats({ totalTrxAmount: 0, totalPoints: 0 });

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);

      const sheetName = workbook.SheetNames.includes('atm_trx')
        ? 'atm_trx'
        : workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      setTotalRows(json.length);

      const filtered = json.filter((row) => {
        const status = String(row.STATUS ?? '').trim();
        const trxType = String(row.TRX_TYPE ?? '').trim();
        return status === '00' && trxType === 'P';
      });

      const mapped: TrxRow[] = filtered.map((row) => ({
        card_no: String(row.CARD_NO ?? '').trim(),
        trx_no: String(row.TRX_NO ?? '').trim(),
        trx_amount: Number(row.TRX_AMT) || 0,
        transmission_date: parseExcelDate(row.TRANSMISSION_DATE),
        status: String(row.STATUS ?? '').trim(),
        trx_type: String(row.TRX_TYPE ?? '').trim(),
      }));

      const valid = mapped.filter(
        (r) => r.card_no && r.trx_no && r.trx_amount > 0
      );

      setFilteredRows(valid.length);
      setPreview(valid.slice(0, 10));
      setAllData(valid);

      // Binnen parseFile — valid bestaat hier
      const totalTrxAmount = valid.reduce((sum, r) => sum + r.trx_amount, 0);
      const totalPoints = valid.reduce((sum, r) => sum + r.trx_amount / 100, 0);
      setStats({ totalTrxAmount, totalPoints });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Onbekende fout';
      setResult({ error: `Kon bestand niet lezen: ${message}` });
    } finally {
      setParsing(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    await parseFile(file);
  }

  async function handleImport() {
    if (allData.length === 0) return;

    setLoading(true);
    setResult(null);

    const res = await importCashbackBatch(fileName, allData);
    setResult(res);
    setLoading(false);

    if (res.success) {
      setPreview([]);
      setAllData([]);
    }
  }

  return (
    <div className="space-y-6">
      {/* Uitleg */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900">
        <p className="font-medium mb-1">Hoe werkt dit?</p>
        <p className="mb-2">
          Upload het Excel-bestand met ATM-transacties. Het systeem leest de kolommen{' '}
          <code className="bg-blue-100 px-1 rounded">CARD_NO</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">TRX_AMT</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">STATUS</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">TRX_TYPE</code> en{' '}
          <code className="bg-blue-100 px-1 rounded">TRANSMISSION_DATE</code>.
        </p>
        <p className="text-xs">
          Alleen transacties met <code>STATUS = '00'</code> en <code>TRX_TYPE = 'P'</code>{' '}
          worden verwerkt. Per transactie wordt <code>TRX_AMT / 100</code> punten
          toegekend aan de klant met het bijbehorende rekeningnummer.
        </p>
      </div>

      {/* Upload */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Excel-bestand uploaden (.xlsx, .xls, .csv)
          </label>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            disabled={parsing || loading}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 disabled:opacity-50"
          />
          {fileName && (
            <p className="text-xs text-slate-500 mt-2">Bestand: {fileName}</p>
          )}
        </div>

        {parsing && (
          <p className="text-sm text-slate-500">Bestand verwerken...</p>
        )}

        {/* Statistieken */}
        {!parsing && totalRows > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-500">Totaal rijen</p>
              <p className="text-lg font-bold text-slate-900">{totalRows}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-500">Geldig (STATUS=00, TYPE=P)</p>
              <p className="text-lg font-bold text-slate-900">{filteredRows}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-500">Totaal TRX_AMT</p>
              <p className="text-lg font-bold text-slate-900">
                SRD {stats.totalTrxAmount.toFixed(2)}
              </p>
            </div>
            <div className="bg-green-50 rounded-lg p-3">
              <p className="text-xs text-green-700">Te verdelen punten</p>
              <p className="text-lg font-bold text-green-900">
                {stats.totalPoints.toFixed(2)}
              </p>
            </div>
          </div>
        )}

        {/* Preview */}
        {preview.length > 0 && (
          <div>
            <p className="text-sm font-medium text-slate-700 mb-2">
              Preview (eerste 10 van {filteredRows})
            </p>
            <div className="overflow-x-auto bg-slate-50 rounded-lg">
              <table className="w-full text-xs">
                <thead className="text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2">CARD_NO</th>
                    <th className="px-3 py-2">TRX_NO</th>
                    <th className="px-3 py-2 text-right">TRX_AMT</th>
                    <th className="px-3 py-2 text-right">Punten</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} className="border-t border-slate-200">
                      <td className="px-3 py-2 font-mono">{row.card_no}</td>
                      <td className="px-3 py-2 font-mono">{row.trx_no}</td>
                      <td className="px-3 py-2 text-right">
                        {row.trx_amount.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {(row.trx_amount / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Import knop */}
        <button
          onClick={handleImport}
          disabled={loading || allData.length === 0}
          className="bg-slate-900 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          {loading
            ? 'Importeren...'
            : `Import uitvoeren (${filteredRows} transacties)`}
        </button>
      </div>

          {/* Resultaat */}
          {result && (
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              {result.error ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
                  <p className="font-medium">Import mislukt</p>
                  <p className="mt-1">{result.error}</p>
                </div>
              ) : result.summary ? (
                <div className="space-y-4">
                  <h3 className="font-semibold text-green-800">Import voltooid</h3>

                  {/* Samenvatting */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div className="bg-green-50 rounded-lg p-3">
                      <p className="text-xs text-green-700">Verwerkt</p>
                      <p className="text-lg font-bold text-green-900">
                        {result.summary.transactions_processed}
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-500">Overgeslagen</p>
                      <p className="text-lg font-bold text-slate-900">
                        {result.summary.transactions_skipped}
                      </p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3">
                      <p className="text-xs text-green-700">Punten toegekend</p>
                      <p className="text-lg font-bold text-green-900">
                        {result.summary.total_points_allocated.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {/* Verwerkte rekeningen */}
                  {result.summary.processed && result.summary.processed.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-green-800">
                          Verwerkte rekeningen ({result.summary.processed.length})
                        </p>
                        <button
                          onClick={() => {
                            exportProcessedToPdf(result.summary!.processed, {
                              fileName,
                              importDate: new Date(),
                              totalProcessed: result.summary!.transactions_processed,
                              totalPoints: result.summary!.total_points_allocated,
                            });
                          }}
                          className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-slate-800"
                        >
                          Exporteer PDF
                        </button>
                      </div>
                      <div className="overflow-x-auto bg-green-50 rounded-lg border border-green-200">
                        <table className="w-full text-xs">
                          <thead className="text-left text-green-700">
                            <tr>
                              <th className="px-3 py-2">Rekeningnummer</th>
                              <th className="px-3 py-2">Klant</th>
                              <th className="px-3 py-2">TRX_NO</th>
                              <th className="px-3 py-2 text-right">TRX_AMT</th>
                              <th className="px-3 py-2 text-right">Punten</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.summary.processed.map((p, i) => (
                              <tr key={i} className="border-t border-green-200">
                                <td className="px-3 py-2 font-mono text-green-900 font-semibold">
                                  {p.card_no}
                                </td>
                                <td className="px-3 py-2 text-green-900">
                                  {p.customer_name ?? '—'}
                                </td>
                                <td className="px-3 py-2 font-mono text-green-700">
                                  {p.trx_no}
                                </td>
                                <td className="px-3 py-2 text-right text-green-900">
                                  {p.trx_amount.toFixed(2)}
                                </td>
                                <td className="px-3 py-2 text-right font-bold text-green-900">
                                  +{p.points_allocated.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Overgeslagen transacties */}
                  {result.summary.errors && result.summary.errors.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-amber-800 mb-2">
                        Overgeslagen transacties ({result.summary.errors.length})
                      </p>
                      <div className="overflow-x-auto bg-amber-50 rounded-lg border border-amber-200">
                        <table className="w-full text-xs">
                          <thead className="text-left text-amber-700">
                            <tr>
                              <th className="px-3 py-2">Rekeningnummer</th>
                              <th className="px-3 py-2">TRX_NO</th>
                              <th className="px-3 py-2">Reden</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.summary.errors.slice(0, 50).map((e, i) => (
                              <tr key={i} className="border-t border-amber-200">
                                <td className="px-3 py-2 font-mono text-amber-900">
                                  {e.card_no || '—'}
                                </td>
                                <td className="px-3 py-2 font-mono text-amber-700">
                                  {e.trx_no}
                                </td>
                                <td className="px-3 py-2 text-amber-800">{e.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {result.summary.errors.length > 50 && (
                          <p className="text-xs text-amber-700 px-3 py-2 italic">
                            ... en {result.summary.errors.length - 50} meer
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
    </div>
  );
}
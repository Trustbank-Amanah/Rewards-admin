'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  importMerchantCashbackBatch,
  type MerchantTrxRow,
} from './actions';

interface MerchantImportSummary {
  transactions_processed: number;
  transactions_skipped: number;
  total_points_allocated: number;
  total_trx_amount: number;
  processed: Array<{
    log_id: string;
    line_no: string;
    cif_number: string;
    merchant_name: string | null;
    trans_amount: number;
    points_allocated: number;
  }>;
  errors: Array<{
    log_id: string;
    line_no: string;
    reason: string;
  }>;
}

export default function ImportMerchantsForm() {
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<MerchantTrxRow[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [filteredRows, setFilteredRows] = useState(0);
  const [allData, setAllData] = useState<MerchantTrxRow[]>([]);
  const [stats, setStats] = useState<{
    totalTrxAmount: number;
    totalPoints: number;
  }>({ totalTrxAmount: 0, totalPoints: 0 });
  const [result, setResult] = useState<{
    success?: boolean;
    error?: string;
    summary?: MerchantImportSummary;
  } | null>(null);

async function parseFile(file: File) {
  setParsing(true);
  setResult(null);
  setPreview([]);
  setAllData([]);
  setStats({ totalTrxAmount: 0, totalPoints: 0 });

  try {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);

    // Zoek de sheet 'amf' of gebruik de eerste sheet
// Zoek een sheet die 'amf' bevat (bijv. 'amf', 'Select amf', 'Select df_pos_settl_log')
const sheetName =
  workbook.SheetNames.find((name) =>
    name.toLowerCase().includes('amf')
  ) ??
  workbook.SheetNames.find((name) =>
    name.toLowerCase().includes('settl')
  ) ??
  workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    setTotalRows(json.length);

    // DEBUG: laat kolomnamen en eerste rij zien
    if (json.length > 0) {
      console.log('[DEBUG] Sheet naam:', sheetName);
      console.log('[DEBUG] Kolomnamen:', Object.keys(json[0]));
      console.log('[DEBUG] Eerste rij:', json[0]);
    }

    // DEBUG: tel hoeveel rijen ERROR_CODE = 0 hebben
    const withErrorZero = json.filter((row) => {
      const errorCode = String(row.ERROR_CODE ?? '').trim();
      return errorCode === '0';
    });
    console.log('[DEBUG] Rijen met ERROR_CODE = "0":', withErrorZero.length);

    // DEBUG: tel hoeveel rijen ONUS_OFFUS_FLAG = 'F' hebben
    const withOnusF = json.filter((row) => {
      const flag = String(row.ONUS_OFFUS_FLAG ?? '').trim();
      return flag === 'F';
    });
    console.log('[DEBUG] Rijen met ONUS_OFFUS_FLAG = "F":', withOnusF.length);

    // Filter: ERROR_CODE = 0, ONUS_OFFUS_FLAG = 'F'
    const filtered = json.filter((row) => {
      const errorCode = String(row.ERROR_CODE ?? '').trim();
      const flag = String(row.ONUS_OFFUS_FLAG ?? '').trim();
      return errorCode === '0' && flag === 'F';
    });

    console.log('[DEBUG] Rijen met beide:', filtered.length);

    // Map naar het juiste formaat
        const mapped: MerchantTrxRow[] = filtered.map((row) => ({
        cif_number: String(row.CIF_SUB_NO ?? '').trim(),
        log_id: String(row.LOG_ID ?? '').trim(),
        line_no: String(row.LINE_NO ?? '').trim(),
        trs_date: row.TRS_DATE ? String(row.TRS_DATE) : null,
        trs_time: row.TRS_TIME ? String(row.TRS_TIME) : null,
        trans_amount:
            Number(
            row['TO_NUMBER(REPLACE(TRANS_AMT,\',\',\'.\'),\'999999.9999\')'] ??
                row.TRANS_AMT
            ) || 0,
        onus_offus_flag: String(row.ONUS_OFFUS_FLAG ?? '').trim(),
        error_code: String(row.ERROR_CODE ?? '').trim(),
        }));

    // Filter lege CIF of ongeldige bedragen eruit
    const valid = mapped.filter(
      (r) => r.cif_number && r.trans_amount > 0
    );

    setFilteredRows(valid.length);
    setPreview(valid.slice(0, 10));
    setAllData(valid);

    const totalTrxAmount = valid.reduce((sum, r) => sum + r.trans_amount, 0);
    const totalPoints = valid.reduce((sum, r) => sum + r.trans_amount / 100, 0);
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

    const res = await importMerchantCashbackBatch(fileName, allData);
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
          Upload het merchant Excel-bestand (sheet <code>amf</code>). Het
          systeem leest de kolommen{' '}
          <code className="bg-blue-100 px-1 rounded">CIF_SUB_NO</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">TRANS_AMT</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">ERROR_CODE</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">ONUS_OFFUS_FLAG</code>,{' '}
          <code className="bg-blue-100 px-1 rounded">TRS_DATE</code> en{' '}
          <code className="bg-blue-100 px-1 rounded">TRS_TIME</code>.
        </p>
        <p className="text-xs">
          Alleen transacties met <code>ERROR_CODE = 0</code> en{' '}
          <code>ONUS_OFFUS_FLAG = 'F'</code> worden verwerkt. Per transactie
          wordt <code>TRANS_AMT / 100</code> punten toegekend aan de merchant
          met het bijbehorende CIF-nummer.
        </p>
      </div>

      {/* Upload */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Excel-bestand uploaden (.xlsx, .xls)
          </label>
          <input
            type="file"
            accept=".xlsx,.xls"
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
              <p className="text-xs text-slate-500">
                Geldig (ERROR=0, ONUS=F)
              </p>
              <p className="text-lg font-bold text-slate-900">{filteredRows}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-500">Totaal TRANS_AMT</p>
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
                    <th className="px-3 py-2">CIF_SUB_NO</th>
                    <th className="px-3 py-2">LOG_ID</th>
                    <th className="px-3 py-2">LINE_NO</th>
                    <th className="px-3 py-2 text-right">TRANS_AMT</th>
                    <th className="px-3 py-2 text-right">Punten</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} className="border-t border-slate-200">
                      <td className="px-3 py-2 font-mono">{row.cif_number}</td>
                      <td className="px-3 py-2 font-mono">{row.log_id}</td>
                      <td className="px-3 py-2 font-mono">{row.line_no}</td>
                      <td className="px-3 py-2 text-right">
                        {row.trans_amount.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {(row.trans_amount / 100).toFixed(2)}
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

              {/* Verwerkte merchants */}
              {result.summary.processed &&
                result.summary.processed.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-green-800 mb-2">
                      Verwerkte merchants ({result.summary.processed.length})
                    </p>
                    <div className="overflow-x-auto bg-green-50 rounded-lg border border-green-200">
                      <table className="w-full text-xs">
                        <thead className="text-left text-green-700">
                          <tr>
                            <th className="px-3 py-2">CIF</th>
                            <th className="px-3 py-2">Merchant</th>
                            <th className="px-3 py-2">LOG/LINE</th>
                            <th className="px-3 py-2 text-right">TRANS_AMT</th>
                            <th className="px-3 py-2 text-right">Punten</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.summary.processed.map((p, i) => (
                            <tr key={i} className="border-t border-green-200">
                              <td className="px-3 py-2 font-mono text-green-900 font-semibold">
                                {p.cif_number}
                              </td>
                              <td className="px-3 py-2 text-green-900">
                                {p.merchant_name ?? '—'}
                              </td>
                              <td className="px-3 py-2 font-mono text-green-700">
                                {p.log_id}/{p.line_no}
                              </td>
                              <td className="px-3 py-2 text-right text-green-900">
                                {p.trans_amount.toFixed(2)}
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

              {/* Overgeslagen */}
              {result.summary.errors && result.summary.errors.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-amber-800 mb-2">
                    Overgeslagen transacties ({result.summary.errors.length})
                  </p>
                  <div className="overflow-x-auto bg-amber-50 rounded-lg border border-amber-200">
                    <table className="w-full text-xs">
                      <thead className="text-left text-amber-700">
                        <tr>
                          <th className="px-3 py-2">LOG/LINE</th>
                          <th className="px-3 py-2">Reden</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.summary.errors.slice(0, 50).map((e, i) => (
                          <tr key={i} className="border-t border-amber-200">
                            <td className="px-3 py-2 font-mono text-amber-900">
                              {e.log_id}/{e.line_no}
                            </td>
                            <td className="px-3 py-2 text-amber-800">
                              {e.reason}
                            </td>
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
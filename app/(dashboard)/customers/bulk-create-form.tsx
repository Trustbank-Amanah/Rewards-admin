'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { bulkCreateCustomers } from './bulk-actions';

interface BulkResult {
  success: number;
  failed: number;
  results: Array<{
    account_number: string;
    full_name: string;
    success: boolean;
    error?: string;
  }>;
}

export default function BulkCreateCustomersForm() {
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<
    Array<{ account_number: string; full_name: string }>
  >([]);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParsing(true);
    setResult(null);
    setError(null);
    setPreview([]);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      // Zoek kolommen (flexibel: case-insensitive, met/zonder spaties)
      const normalized = json.map((row) => {
        const newRow: Record<string, unknown> = {};
        for (const key of Object.keys(row)) {
          const k = key.toLowerCase().replace(/\s+/g, '_');
          newRow[k] = row[key];
        }
        return newRow;
      });

      const mapped = normalized
        .map((row) => ({
          account_number: String(
            row.account_number ?? row.rekeningnummer ?? ''
          ).trim(),
          full_name: String(row.full_name ?? row.naam ?? '').trim(),
        }))
        .filter((r) => r.account_number && r.full_name);

      if (mapped.length === 0) {
        setError(
          'Geen geldige rijen gevonden. Zorg dat de kolommen "account_number" en "full_name" bestaan.'
        );
        setParsing(false);
        return;
      }

      setPreview(mapped);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Onbekende fout';
      setError(`Kon bestand niet lezen: ${message}`);
    } finally {
      setParsing(false);
    }
  }

  async function handleImport() {
    if (preview.length === 0) return;

    setLoading(true);
    setResult(null);
    setError(null);

    const res = await bulkCreateCustomers(preview);

    if (res.error) {
      setError(res.error);
    } else if (res.result) {
      setResult(res.result);
      setPreview([]);
    }
    setLoading(false);
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">
        Klanten in bulk aanmaken
      </h2>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
        <p className="font-medium mb-1">Excel-formaat</p>
        <p>
          Het bestand moet de kolommen <code>account_number</code> (16 cijfers,
          begint met 561431) en <code>full_name</code> bevatten. De eerste rij
          mag een header zijn.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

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

      {parsing && <p className="text-sm text-slate-500">Bestand verwerken...</p>}

      {preview.length > 0 && (
        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">
            Preview ({preview.length} klanten)
          </p>
          <div className="overflow-x-auto bg-slate-50 rounded-lg max-h-60">
            <table className="w-full text-xs">
              <thead className="text-left text-slate-600 sticky top-0 bg-slate-50">
                <tr>
                  <th className="px-3 py-2">Rekeningnummer</th>
                  <th className="px-3 py-2">Naam</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} className="border-t border-slate-200">
                    <td className="px-3 py-2 font-mono">{row.account_number}</td>
                    <td className="px-3 py-2">{row.full_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            onClick={handleImport}
            disabled={loading}
            className="mt-3 bg-slate-900 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Bezig...' : `Importeer ${preview.length} klanten`}
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 rounded-lg p-3">
              <p className="text-xs text-green-700">Gelukt</p>
              <p className="text-lg font-bold text-green-900">
                {result.success}
              </p>
            </div>
            <div className="bg-red-50 rounded-lg p-3">
              <p className="text-xs text-red-700">Mislukt</p>
              <p className="text-lg font-bold text-red-900">{result.failed}</p>
            </div>
          </div>

          {result.failed > 0 && (
            <div className="overflow-x-auto bg-red-50 rounded-lg border border-red-200 max-h-60">
              <table className="w-full text-xs">
                <thead className="text-left text-red-700">
                  <tr>
                    <th className="px-3 py-2">Rekeningnummer</th>
                    <th className="px-3 py-2">Fout</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results
                    .filter((r) => !r.success)
                    .map((r, i) => (
                      <tr key={i} className="border-t border-red-200">
                        <td className="px-3 py-2 font-mono">{r.account_number}</td>
                        <td className="px-3 py-2">{r.error}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
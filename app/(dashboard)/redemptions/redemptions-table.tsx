'use client';

import { useState, useTransition } from 'react';
import { processScan } from './actions';

interface BankScan {
  id: string;
  reference: string;
  customer_name: string | null;
  account_number: string | null;
  srd_amount: number | null;
  points_redeemed: number | null;
  status: string;
  bank_reference: string | null;
  created_at: string;
  paid_at: string | null;
}

export default function RedemptionsTable({ scans }: { scans: BankScan[] }) {
  const [filter, setFilter] = useState<'pending' | 'paid' | 'all'>('pending');
  const [modal, setModal] = useState<BankScan | null>(null);

  const filtered = scans.filter((s) => {
    if (filter === 'pending') return s.status === 'pending';
    if (filter === 'paid') return s.status === 'paid';
    return true;
  });

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex gap-2">
          <button
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'pending'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Openstaand
          </button>
          <button
            onClick={() => setFilter('paid')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'paid'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Betaald
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Alle
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Referentie</th>
                <th className="px-4 py-3 font-medium">Klant/Merchant</th>
                <th className="px-4 py-3 font-medium text-right">Punten</th>
                <th className="px-4 py-3 font-medium">Datum</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Geen uitbetalingen gevonden.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">{s.reference}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {s.customer_name ?? '—'}
                      </div>
                      {s.account_number && (
                        <div className="text-xs text-slate-500 font-mono">
                          {s.account_number.slice(0, 6)} •••• {s.account_number.slice(-4)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {s.points_redeemed !== null
                        ? `${s.points_redeemed.toFixed(2)} pt`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {new Date(s.created_at).toLocaleString('nl-NL')}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.status === 'pending' && (
                        <button
                          onClick={() => setModal(s)}
                          className="text-xs bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700"
                        >
                          Markeer als betaald
                        </button>
                      )}
                      {s.status === 'paid' && s.bank_reference && (
                        <span className="text-xs text-slate-500 font-mono">
                          {s.bank_reference}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && <ProcessModal scan={modal} onClose={() => setModal(null)} />}
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800',
    paid: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    completed: 'bg-blue-100 text-blue-800',
  };
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
        styles[status] ?? 'bg-slate-100 text-slate-800'
      }`}
    >
      {status}
    </span>
  );
}

function ProcessModal({
  scan,
  onClose,
}: {
  scan: BankScan;
  onClose: () => void;
}) {
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleConfirm() {
    setLoading(true);
    setError(null);

    const res = await processScan(scan.id, reference);

    if (res.error) {
      setError(res.error);
      setLoading(false);
      return;
    }

    startTransition(() => {
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">
          Uitbetaling verwerken
        </h3>

        <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1">
          <p>
            <span className="text-slate-500">Referentie:</span>{' '}
            <span className="font-mono">{scan.reference}</span>
          </p>
          <p>
            <span className="text-slate-500">Klant/Merchant:</span>{' '}
            <span className="font-medium">{scan.customer_name ?? '—'}</span>
          </p>
          <p>
            <span className="text-slate-500">Punten:</span>{' '}
            <span className="font-medium">
              {scan.points_redeemed !== null
                ? `${scan.points_redeemed.toFixed(2)} pt`
                : '—'}
            </span>
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Bank referentie
          </label>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="BANK-2026-12-02-001"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <p className="text-xs text-slate-500 mt-1">
            Optioneel. Wordt opgeslagen als bewijs van de transactie.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            disabled={loading || pending}
            className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Annuleer
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || pending}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Bezig...' : 'Markeer als betaald'}
          </button>
        </div>
      </div>
    </div>
  );
}
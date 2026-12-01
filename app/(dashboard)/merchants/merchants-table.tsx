'use client';

import { useState } from 'react';

interface Merchant {
  id: string;
  full_name: string | null;
  cif_number: string | null;
  points_balance: number;
  status: string;
  has_pin: boolean;
  created_at: string;
}

export default function MerchantsTable({ merchants }: { merchants: Merchant[] }) {
  const [search, setSearch] = useState('');

  const filtered = merchants.filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (m.full_name ?? '').toLowerCase().includes(q) ||
      (m.cif_number ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200">
      <div className="p-4 border-b border-slate-200">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Zoek op naam of CIF-nummer..."
          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Naam</th>
              <th className="px-4 py-3 font-medium">CIF</th>
              <th className="px-4 py-3 font-medium text-right">Saldo</th>
              <th className="px-4 py-3 font-medium">PIN ingesteld</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  {search
                    ? 'Geen merchants gevonden voor deze zoekopdracht.'
                    : 'Nog geen merchants.'}
                </td>
              </tr>
            ) : (
              filtered.map((m) => (
                <tr
                  key={m.id}
                  className="border-t border-slate-100 hover:bg-slate-50"
                >
                  <td className="px-4 py-3 font-medium">
                    {m.full_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {m.cif_number ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {m.points_balance.toFixed(2)} pt
                  </td>
                  <td className="px-4 py-3">
                    {m.has_pin ? (
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                        Ja
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                        Nee
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                        m.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-slate-200 text-xs text-slate-500">
        {filtered.length} van {merchants.length} merchants
      </div>
    </div>
  );
}
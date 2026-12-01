'use client';

import { useState } from 'react';

interface Customer {
  id: string;
  full_name: string | null;
  account_number: string | null;
  account_last_four: string | null;
  points_balance: number;
  status: string;
  has_pin: boolean;
  created_at: string;
}

export default function CustomersTable({ customers }: { customers: Customer[] }) {
  const [search, setSearch] = useState('');

  const filtered = customers.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (c.full_name ?? '').toLowerCase().includes(q) ||
      (c.account_number ?? '').toLowerCase().includes(q) ||
      (c.account_last_four ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200">
      {/* Zoekbalk */}
      <div className="p-4 border-b border-slate-200">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Zoek op naam, rekeningnummer of laatste 4 cijfers..."
          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Naam</th>
              <th className="px-4 py-3 font-medium">Rekeningnummer</th>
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
                    ? 'Geen klanten gevonden voor deze zoekopdracht.'
                    : 'Nog geen klanten.'}
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr
                  key={c.id}
                  className="border-t border-slate-100 hover:bg-slate-50"
                >
                  <td className="px-4 py-3 font-medium">
                    {c.full_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {c.account_number
                      ? `${c.account_number.slice(0, 6)} •••• •••• ${c.account_last_four}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {c.points_balance.toFixed(2)} pt
                  </td>
                  <td className="px-4 py-3">
                    {c.has_pin ? (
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
                        c.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-slate-200 text-xs text-slate-500">
        {filtered.length} van {customers.length} klanten
      </div>
    </div>
  );
}
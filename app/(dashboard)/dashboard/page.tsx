import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const instant = false;

export default async function DashboardPage() {
  await connection();
  const supabase = await createClient();

  const [customersRes, importsRes, cashbackRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, points_balance, status')
      .eq('role', 'customer'),
    supabase
      .from('cashback_imports')
      .select('id, transaction_count, total_points_allocated, status, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('cashback_transactions')
      .select('id, points_allocated, created_at')
      .gte(
        'created_at',
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
      ),
  ]);

  const customers = customersRes.data ?? [];
  const activeCustomers = customers.filter((c) => c.status === 'active');
  const totalPoints = customers.reduce(
    (sum, c) => sum + Number(c.points_balance),
    0
  );

  const recentImports = importsRes.data ?? [];
  const last30DaysPoints = (cashbackRes.data ?? []).reduce(
    (sum, t) => sum + Number(t.points_allocated),
    0
  );

  const stats = [
    {
      label: 'Actieve klanten',
      value: activeCustomers.length.toString(),
      sub: `${customers.length} totaal`,
    },
    {
      label: 'Totaal punten in omloop',
      value: totalPoints.toFixed(2),
      sub: 'bij klanten',
    },
    {
      label: 'Punten laatste 30 dagen',
      value: last30DaysPoints.toFixed(2),
      sub: 'toegekend',
    },
    {
      label: 'Imports',
      value: recentImports.length.toString(),
      sub: 'recent',
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Overzicht</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-xl p-6 border border-slate-200"
          >
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">
              {stat.value}
            </p>
            <p className="text-xs text-slate-400 mt-1">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200">
        <div className="p-6 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">
            Recente imports
          </h2>
        </div>
        <div className="p-6">
          {recentImports.length === 0 ? (
            <p className="text-sm text-slate-500">Nog geen imports.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="pb-2">Datum</th>
                  <th className="pb-2">Transacties</th>
                  <th className="pb-2">Punten</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentImports.map((imp) => (
                  <tr
                    key={imp.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-2">
                      {new Date(imp.created_at).toLocaleString('nl-NL')}
                    </td>
                    <td className="py-2">{imp.transaction_count}</td>
                    <td className="py-2 font-medium">
                      {Number(imp.total_points_allocated).toFixed(2)}
                    </td>
                    <td className="py-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          imp.status === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : imp.status === 'failed'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {imp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
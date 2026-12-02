import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import CreateMerchantForm from './create-merchant-form';
import MerchantsTable from './merchants-table';
import BulkCreateMerchantsForm from './bulk-create-form';

export const instant = false;

export default async function MerchantsPage() {
  await connection();

  const supabase = await createClient();

  const { data: merchants, error } = await supabase
    .from('profiles')
    .select('id, full_name, cif_number, points_balance, status, created_at, pin_hash')
    .eq('role', 'merchant')
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Merchants</h1>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 text-sm">
          Fout bij laden: {error.message}
        </div>
      </div>
    );
  }

  const rows = (merchants ?? []).map((m) => ({
    id: m.id,
    full_name: m.full_name,
    cif_number: m.cif_number,
    points_balance: Number(m.points_balance),
    status: m.status,
    has_pin: m.pin_hash !== null,
    created_at: m.created_at,
  }));

return (
  <div className="space-y-6">
    <h1 className="text-2xl font-bold text-slate-900">Merchants</h1>
    <CreateMerchantForm />
    <BulkCreateMerchantsForm />
    <MerchantsTable merchants={rows} />
  </div>
);
}
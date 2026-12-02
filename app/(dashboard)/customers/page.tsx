import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import CreateCustomerForm from './create-customer-form';
import CustomersTable from './customers-table';
import BulkCreateCustomersForm from './bulk-create-form';

export const instant = false;

export default async function CustomersPage() {
  await connection();

  const supabase = await createClient();

  const { data: customers, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, account_number, account_last_four, points_balance, status, created_at, pin_hash'
    )
    .eq('role', 'customer')
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Klanten</h1>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 text-sm">
          Fout bij laden: {error.message}
        </div>
      </div>
    );
  }

  const rows = (customers ?? []).map((c) => ({
    id: c.id,
    full_name: c.full_name,
    account_number: c.account_number,
    account_last_four: c.account_last_four,
    points_balance: Number(c.points_balance),
    status: c.status,
    has_pin: c.pin_hash !== null,
    created_at: c.created_at,
  }));

return (
  <div className="space-y-6">
    <h1 className="text-2xl font-bold text-slate-900">Klanten</h1>
    <CreateCustomerForm />
    <BulkCreateCustomersForm />
    <CustomersTable customers={rows} />
  </div>
);
}
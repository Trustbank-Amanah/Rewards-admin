import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import RedemptionsTable from './redemptions-table';

export const instant = false;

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

export default async function RedemptionsPage() {
  await connection();

  const supabase = await createClient();

  const { data, error } = await supabase.rpc('get_bank_scans', {
    p_status: null,
  });

  if (error) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Uitbetalingen</h1>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 text-sm">
          Fout bij laden: {error.message}
        </div>
      </div>
    );
  }

  const scans: BankScan[] = ((data as BankScan[] | null) ?? []).map((s) => ({
    id: s.id,
    reference: s.reference,
    customer_name: s.customer_name,
    account_number: s.account_number,
    srd_amount: s.srd_amount !== null ? Number(s.srd_amount) : null,
    points_redeemed: s.points_redeemed !== null ? Number(s.points_redeemed) : null,
    status: s.status,
    bank_reference: s.bank_reference,
    created_at: s.created_at,
    paid_at: s.paid_at,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Uitbetalingen</h1>
      <RedemptionsTable scans={scans} />
    </div>
  );
}
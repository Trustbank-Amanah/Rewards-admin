'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export interface TrxRow {
  card_no: string;
  trx_no: string;
  trx_amount: number;
  transmission_date: string | null;
  status: string;
  trx_type: string;
}

interface ProcessedRow {
  trx_no: string;
  card_no: string;
  customer_name: string | null;
  trx_amount: number;
  points_allocated: number;
}

interface SkippedRow {
  trx_no: string;
  card_no: string;
  reason: string;
}

export interface ImportSummary {
  transactions_processed: number;
  transactions_skipped: number;
  total_points_allocated: number;
  total_trx_amount: number;
  processed: ProcessedRow[];
  errors: SkippedRow[];
}

export async function importCashbackBatch(
  fileName: string,
  transactions: TrxRow[]
) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Niet ingelogd' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'bank_admin') {
    return { error: 'Geen admin-rechten' };
  }

  if (transactions.length === 0) {
    return { error: 'Geen geldige transacties gevonden in het bestand' };
  }

  const { data: importRecord, error: importError } = await supabase
    .from('cashback_imports')
    .insert({
      imported_by: user.id,
      file_name: fileName,
      transaction_count: 0,
      total_trx_amount: 0,
      total_points_allocated: 0,
      status: 'processing',
    })
    .select()
    .single();

  if (importError) {
    return { error: `Kon import-record niet aanmaken: ${importError.message}` };
  }

  const { data, error } = await supabase.rpc('import_cashback_batch', {
    p_import_id: importRecord.id,
    p_transactions: transactions,
  });

  if (error) {
    await supabase
      .from('cashback_imports')
      .update({ status: 'failed', error_message: error.message })
      .eq('id', importRecord.id);

    return { error: error.message };
  }

  revalidatePath('/import');
  revalidatePath('/dashboard');
  revalidatePath('/customers');

  return {
    success: true,
    summary: data as ImportSummary,
    importId: importRecord.id,
  };
}
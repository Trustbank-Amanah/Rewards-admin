'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export interface MerchantTrxRow {
  cif_number: string;
  log_id: string;
  line_no: string;
  trs_date: string | null;
  trs_time: string | null;
  trans_amount: number;
  onus_offus_flag: string;
  error_code: string;
}

interface ProcessedRow {
  log_id: string;
  line_no: string;
  cif_number: string;
  merchant_name: string | null;
  trans_amount: number;
  points_allocated: number;
}

interface SkippedRow {
  log_id: string;
  line_no: string;
  reason: string;
}

export interface MerchantImportSummary {
  transactions_processed: number;
  transactions_skipped: number;
  total_points_allocated: number;
  total_trx_amount: number;
  processed: ProcessedRow[];
  errors: SkippedRow[];
}

export async function importMerchantCashbackBatch(
  fileName: string,
  transactions: MerchantTrxRow[]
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

  // Maak import-record aan
  const { data: importRecord, error: importError } = await supabase
    .from('cashback_imports')
    .insert({
      imported_by: user.id,
      file_name: `MERCHANT: ${fileName}`,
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

  // Roep RPC aan
  const { data, error } = await supabase.rpc('import_merchant_cashback_batch', {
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

  revalidatePath('/import-merchants');
  revalidatePath('/dashboard');
  revalidatePath('/customers');

  return {
    success: true,
    summary: data as MerchantImportSummary,
    importId: importRecord.id,
  };
}
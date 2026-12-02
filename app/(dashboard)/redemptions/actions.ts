'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function processScan(scanId: string, bankReference: string) {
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

  const { data, error } = await supabase.rpc('bank_process_scan', {
    p_scan_id: scanId,
    p_bank_reference: bankReference,
  });

  if (error) return { error: error.message };

  revalidatePath('/redemptions');
  revalidatePath('/dashboard');

  return { success: true, data };
}
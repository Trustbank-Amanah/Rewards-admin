'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

interface MerchantRow {
  cif_number: string;
  full_name: string;
}

interface BulkResult {
  success: number;
  failed: number;
  results: Array<{
    cif_number: string;
    full_name: string;
    success: boolean;
    error?: string;
  }>;
}

export async function bulkCreateMerchants(rows: MerchantRow[]) {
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

  if (rows.length === 0) {
    return { error: 'Geen rijen om te verwerken' };
  }

  const adminClient = createAdminClient();
  const result: BulkResult = {
    success: 0,
    failed: 0,
    results: [],
  };

  for (const row of rows) {
    const cifNumber = row.cif_number.trim();
    const fullName = row.full_name.trim();

    // Validatie
    if (!/^\d{4,5}$/.test(cifNumber)) {
      result.failed++;
      result.results.push({
        cif_number: cifNumber,
        full_name: fullName,
        success: false,
        error: 'CIF moet 4 of 5 cijfers zijn',
      });
      continue;
    }

    if (fullName.length < 2) {
      result.failed++;
      result.results.push({
        cif_number: cifNumber,
        full_name: fullName,
        success: false,
        error: 'Naam is te kort',
      });
      continue;
    }

    const email = `${cifNumber}@merchant.local`;
    const password = `${cifNumber}-merchant-pwa-secret`;

    try {
      const { data: authUser, error: authError } =
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            role: 'merchant',
            full_name: fullName,
            cif_number: cifNumber,
          },
        });

      if (authError) {
        if (authError.message.includes('already been registered')) {
          result.failed++;
          result.results.push({
            cif_number: cifNumber,
            full_name: fullName,
            success: false,
            error: 'CIF is al in gebruik',
          });
          continue;
        }
        result.failed++;
        result.results.push({
          cif_number: cifNumber,
          full_name: fullName,
          success: false,
          error: authError.message,
        });
        continue;
      }

      if (!authUser.user) {
        result.failed++;
        result.results.push({
          cif_number: cifNumber,
          full_name: fullName,
          success: false,
          error: 'Auth-user niet aangemaakt',
        });
        continue;
      }

      const { error: updateError } = await adminClient
        .from('profiles')
        .update({
          cif_number: cifNumber,
          full_name: fullName,
          role: 'merchant',
          status: 'active',
        })
        .eq('id', authUser.user.id);

      if (updateError) {
        await adminClient.auth.admin.deleteUser(authUser.user.id);
        result.failed++;
        result.results.push({
          cif_number: cifNumber,
          full_name: fullName,
          success: false,
          error: updateError.message,
        });
        continue;
      }

      result.success++;
      result.results.push({
        cif_number: cifNumber,
        full_name: fullName,
        success: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Onbekende fout';
      result.failed++;
      result.results.push({
        cif_number: cifNumber,
        full_name: fullName,
        success: false,
        error: message,
      });
    }
  }

  await adminClient.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'bank_admin',
    action: 'bulk_merchants_created',
    entity_type: 'profiles',
    metadata: {
      total: rows.length,
      success: result.success,
      failed: result.failed,
    },
  });

  revalidatePath('/merchants');
  revalidatePath('/dashboard');

  return { success: true, result };
}
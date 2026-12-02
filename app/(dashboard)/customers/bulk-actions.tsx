'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

interface CustomerRow {
  account_number: string;
  full_name: string;
}

interface BulkResult {
  success: number;
  failed: number;
  results: Array<{
    account_number: string;
    full_name: string;
    success: boolean;
    error?: string;
  }>;
}

export async function bulkCreateCustomers(rows: CustomerRow[]) {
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
    const accountNumber = row.account_number.trim();
    const fullName = row.full_name.trim();

    // Validatie
    if (!/^561431\d{10}$/.test(accountNumber)) {
      result.failed++;
      result.results.push({
        account_number: accountNumber,
        full_name: fullName,
        success: false,
        error: 'Rekeningnummer moet 16 cijfers zijn en beginnen met 561431',
      });
      continue;
    }

    if (fullName.length < 2) {
      result.failed++;
      result.results.push({
        account_number: accountNumber,
        full_name: fullName,
        success: false,
        error: 'Naam is te kort',
      });
      continue;
    }

    const email = `${accountNumber}@customer.local`;
    const password = `${accountNumber}-customer-pwa-secret`;

    try {
      // 1. Maak auth-user aan
      const { data: authUser, error: authError } =
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            role: 'customer',
            full_name: fullName,
            account_number: accountNumber,
          },
        });

      if (authError) {
        if (authError.message.includes('already been registered')) {
          result.failed++;
          result.results.push({
            account_number: accountNumber,
            full_name: fullName,
            success: false,
            error: 'Rekeningnummer is al in gebruik',
          });
          continue;
        }
        result.failed++;
        result.results.push({
          account_number: accountNumber,
          full_name: fullName,
          success: false,
          error: authError.message,
        });
        continue;
      }

      if (!authUser.user) {
        result.failed++;
        result.results.push({
          account_number: accountNumber,
          full_name: fullName,
          success: false,
          error: 'Auth-user niet aangemaakt',
        });
        continue;
      }

      // 2. Update profiel
      const { error: updateError } = await adminClient
        .from('profiles')
        .update({
          account_number: accountNumber,
          account_last_four: accountNumber.slice(-4),
          full_name: fullName,
          role: 'customer',
          status: 'active',
        })
        .eq('id', authUser.user.id);

      if (updateError) {
        await adminClient.auth.admin.deleteUser(authUser.user.id);
        result.failed++;
        result.results.push({
          account_number: accountNumber,
          full_name: fullName,
          success: false,
          error: updateError.message,
        });
        continue;
      }

      result.success++;
      result.results.push({
        account_number: accountNumber,
        full_name: fullName,
        success: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Onbekende fout';
      result.failed++;
      result.results.push({
        account_number: accountNumber,
        full_name: fullName,
        success: false,
        error: message,
      });
    }
  }

  // Audit log
  await adminClient.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'bank_admin',
    action: 'bulk_customers_created',
    entity_type: 'profiles',
    metadata: {
      total: rows.length,
      success: result.success,
      failed: result.failed,
    },
  });

  revalidatePath('/customers');
  revalidatePath('/dashboard');

  return { success: true, result };
}
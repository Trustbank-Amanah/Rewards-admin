'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

interface CreateCustomerInput {
  fullName: string;
  accountNumber: string;
  accountLastFour: string;
}

export async function createCustomer(input: CreateCustomerInput) {
  // 1. Controleer of de gebruiker een bank_admin is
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

  // 2. Valideer input
  const { fullName, accountNumber, accountLastFour } = input;

  if (!fullName || fullName.trim().length < 2) {
    return { error: 'Vul een geldige naam in' };
  }

  if (!/^561431\d{10}$/.test(accountNumber)) {
    return { error: 'Rekeningnummer moet 16 cijfers zijn en beginnen met 561431' };
  }

  if (accountNumber.slice(-4) !== accountLastFour) {
    return { error: 'Laatste 4 cijfers komen niet overeen met het rekeningnummer' };
  }

  // 3. Maak de auth-user aan met de Admin API
  const adminClient = createAdminClient();
  const email = `${accountNumber}@customer.local`;

  const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password: `${accountNumber}-customer-pwa-secret`, // willekeurig wachtwoord; de klant logt in met PIN
    email_confirm: true,
    user_metadata: {
      role: 'customer',
      full_name: fullName.trim(),
    },
  });

  if (authError) {
    if (authError.message.includes('already been registered')) {
      return { error: 'Deze klant bestaat al (rekeningnummer is al in gebruik)' };
    }
    return { error: `Kon auth-user niet aanmaken: ${authError.message}` };
  }

  if (!authUser.user) {
    return { error: 'Auth-user niet aangemaakt' };
  }

  // 4. Update het profiel met rekeningnummer + laatste 4
  // (De trigger heeft het profiel al aangemaakt met role + full_name)
        const { error: updateError } = await supabase
        .from('profiles')
        .update({
            account_number: accountNumber,
            account_last_four: accountLastFour,
            full_name: fullName.trim(),
            status: 'active',
        })
        .eq('id', authUser.user.id);

  if (updateError) {
    // Rollback: verwijder de auth-user
    await adminClient.auth.admin.deleteUser(authUser.user.id);
    return { error: `Kon profiel niet updaten: ${updateError.message}` };
  }

  // 5. Audit log
  await adminClient.from('audit_logs').insert({
    actor_id: user.id,
    actor_role: 'bank_admin',
    action: 'customer_created',
    entity_type: 'profile',
    entity_id: authUser.user.id,
    metadata: {
      full_name: fullName.trim(),
      account_number: accountNumber,
    },
  });

  revalidatePath('/customers');
  revalidatePath('/dashboard');

  return {
    success: true,
    customerId: authUser.user.id,
    accountNumber,
  };
}
'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

interface CreateMerchantInput {
  cifNumber: string;
  fullName: string;
}

export async function createMerchant(input: CreateMerchantInput) {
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
  const { cifNumber, fullName } = input;

  if (!/^\d{4,5}$/.test(cifNumber)) {
    return { error: 'CIF-nummer moet 4 of 5 cijfers zijn' };
  }

  if (!fullName || fullName.trim().length < 2) {
    return { error: 'Vul een geldige naam in' };
  }

  // 3. Maak de auth-user aan met de Admin API
  const adminClient = createAdminClient();
  const email = `${cifNumber}@merchant.local`;
  const password = `${cifNumber}-merchant-pwa-secret`;

  const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      role: 'merchant',
      full_name: fullName.trim(),
      cif_number: cifNumber,
    },
  });

  if (authError) {
    if (authError.message.includes('already been registered')) {
      return { error: 'Deze CIF is al in gebruik' };
    }
    return { error: `Kon auth-user niet aanmaken: ${authError.message}` };
  }

  if (!authUser.user) {
    return { error: 'Auth-user niet aangemaakt' };
  }

  // 4. Update het profiel met CIF-nummer
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      cif_number: cifNumber,
      full_name: fullName.trim(),
      role: 'merchant',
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
    action: 'merchant_created',
    entity_type: 'profile',
    entity_id: authUser.user.id,
    metadata: {
      full_name: fullName.trim(),
      cif_number: cifNumber,
    },
  });

  revalidatePath('/merchants');
  revalidatePath('/dashboard');

  return {
    success: true,
    merchantId: authUser.user.id,
    cifNumber,
  };
}
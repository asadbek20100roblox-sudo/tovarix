import type { Factor, SupabaseClient } from '@supabase/supabase-js';

const label = 'TOVARIX CONTROL';

export type ControlFactor = Pick<Factor, 'id' | 'status'> & { qrCode?: string };
type Mfa = Pick<SupabaseClient['auth']['mfa'], 'listFactors' | 'enroll'>;

export function selectControlFactor(factors: Factor[]): ControlFactor | null {
  const totp = factors.filter(item => item.factor_type === 'totp');
  const found = totp.find(item => item.status === 'verified') ??
    totp.filter(item => item.status === 'unverified' &&
      (item.friendly_name === label || item.friendly_name?.startsWith(label + ' ')))
      .sort((first, second) => second.created_at.localeCompare(first.created_at))[0];
  return found ? { id:found.id, status:found.status } : null;
}

export async function setupControlFactor(mfa: Mfa, replacePending = false) {
  const listed = await mfa.listFactors();
  if (listed.error) return { factor:null, error:listed.error };
  const existing = selectControlFactor(listed.data.all);
  if (existing && (existing.status === 'verified' || !replacePending)) return { factor:existing, error:null };

  const enrolled = await mfa.enroll({ factorType:'totp',
    friendlyName:replacePending ? label + ' ' + crypto.randomUUID().slice(0,8) : label,
  });
  if (!enrolled.error && enrolled.data.type === 'totp') {
    return { factor:{id:enrolled.data.id,status:'unverified',qrCode:enrolled.data.totp.qr_code} as const, error:null };
  }
  // A setup in another tab can create or verify a factor after the initial read.
  if (enrolled.error?.code === 'mfa_factor_name_conflict' || enrolled.error?.code === 'insufficient_aal') {
    const refreshed = await mfa.listFactors();
    const discovered = refreshed.data && selectControlFactor(refreshed.data.all);
    if (discovered) return { factor:discovered, error:null };
  }
  return { factor:existing, error:enrolled.error ?? new Error('TOTP enrollment failed') };
}

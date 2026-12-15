# CONTROL administrator recovery

## Tvx invitation sent

On 2026-12-09 Supabase Auth Admin accepted an invitation for the designated owner mailbox and created one Auth UID. The read-back confirmed `invited_at`. Email confirmation and independent approval of the UID are pending. `ADMIN63` remains unbound and no administrative role was assigned. Mailbox delivery and the hosted recovery redirect have yet to be confirmed by the recipient.

The first Admin API request failed in the invite-only registration trigger. GoTrue inserts the Auth row before it sets `invited_at`. Migration `20261208000000_control_invite_permits.sql` now lets a trusted project operator authorize that insert with an expiring, single-use proof bound to the mailbox. The proof is stripped from Auth user metadata before storage. The trigger consumes the permit transactionally. The migration applied only to Tvx and left public registration closed. Tvx now has 51 migration entries, with the nine earlier candidate migrations still pending.

The invitation was sent through a short-lived Edge helper dedicated to that request. The helper was replaced with a 410 response, and hosted checks found no live permit and no proof in stored user metadata. Keep the helper inactive. The [CONTROL Preview](https://tovarix-cloud-control-yb4nu1w9s-pixel-forge-d3e8.vercel.app/) still passes exact-origin CORS checks.

Open the invitation already sent, then follow steps 2–5 below. Before binding the alias, a trusted Tvx organization owner or an independently verified recovery authority must approve the exact UID through the approved owner channel. Mailbox confirmation establishes control of the email address. Independent approval establishes platform ownership. Record the approval privately, with the Tvx project ref and UID. Keep password setup and TOTP in the owner's browser.

## Diagnosis and scope

Before the invitation, read-only checks in Supabase Tvx (`zocckgjhgzaxzqoggjfe`) found six Auth accounts, zero `ADMIN63` aliases and zero Auth matches for the designated owner address. Two historical administrator rows remained, with no active, confirmed holder of `SUPER_ADMIN`. The existing alias lookup requires a confirmed account bound to its unique alias. Earlier repository reports also recorded that the owner UID had yet to be verified. These observations do not establish that an alias once existed in the former database.

The original protected Preview origin was also missing from the `control-login` allowlist. Both failures can produce the same sign-in message. A wrong password for the real owner has not been established.

## Changes

- CONTROL now reports loading, expired recovery links and failed TOTP in Uzbek, Russian and English. It prevents duplicate requests synchronously, retains password visibility and uses a separate TOTP screen. Password and recovery errors retain generic wording across accounts.
- Added the exact original and updated protected Preview origins to `control-login`. Existing production origins and `TOVARIX_ALLOWED_ORIGINS` remain supported. Supabase deployed the CORS-only change to Tvx. The handler still denies unapproved origins and issues tokens only after Auth password verification and the audited server-side alias check.
- Eight alias requests are allowed in each five-minute window for a known bound administrator, in addition to GoTrue password limits. Verified alias passwords keep the existing `control.password.verified` audit event. CONTROL RPCs still require a confirmed, active administrator, a live server session and AAL2.
- The original CONTROL Preview repair changed no Auth account, password, factor, role or SQL migration. Repository history was used for the historical check. The former TOVARIX and school projects were not queried.

## Protected Preview

[Updated CONTROL Preview](https://tovarix-cloud-control-yb4nu1w9s-pixel-forge-d3e8.vercel.app/). Sign in to Vercel with team access. The public CONTROL alias continues to serve v0.7.0.

## Owner verification and recovery

1. For email redirects, a trusted Tvx project operator verifies that **Authentication → URL Configuration** lists the exact updated Preview URL with a trailing slash under **Redirect URLs** and preserves the current Site URL. Use the invitation already sent. If it expires, arrange a new Admin API invitation with a fresh private permit. Keep public signup closed.
2. The owner opens the genuine Supabase message and confirms the address. The trusted operator verifies the account directly in Tvx Auth and records its exact UID, confirmed email and active status. Do not send passwords, recovery links, TOTP QR codes, session tokens or screenshots of secrets to support. If a matching confirmed account later exists, reuse it so it can retain its current factors.
3. The owner uses **Recover access** in the updated CONTROL Preview and enters their confirmed email. In the same browser, open the received link and set a unique password. If a verified TOTP already exists, CONTROL challenges it before enabling the password form, as required by Supabase Auth. If the invitation opened an active session in CONTROL, sign out before requesting recovery. Verify external email delivery for this project before proceeding.
4. After identity verification and explicit approval of the exact UID, the trusted Tvx project operator can run the transaction below once in the Tvx SQL Editor. The transaction refuses a different binding, a missing or suspended Auth user, an existing incompatible role or alias, and another active confirmed superadmin. An already-correct binding is idempotent. An audit row records the target UID as the subject of the binding.
5. The owner enters `ADMIN63` and their new password. CONTROL proceeds to TOTP enrollment if the verified account has no factor, or challenges the existing factor. Complete AAL2 privately. Verify access and sign out. If a factor is enrolled but lost, stop and use a separate verified owner recovery procedure. A password reset does not clear MFA.

```sql
begin;
set local tovarix.verified_owner_uid = '<exact UUID verified in Tvx Auth>';
set local tovarix.verified_owner_email = '<verified email>';
do $$
declare
  owner_uid uuid := current_setting('tovarix.verified_owner_uid')::uuid;
  owner_email text := current_setting('tovarix.verified_owner_email');
begin
  lock table commerce_private.platform_admins in share row exclusive mode;
  perform 1 from auth.users
    where id = owner_uid and lower(email) = lower(owner_email)
      and email_confirmed_at is not null and (banned_until is null or banned_until <= now())
    for share;
  if not found then raise exception 'Confirmed active owner does not match'; end if;

  if exists (
    select 1 from commerce_private.platform_admins
    where login_alias = 'ADMIN63' and user_id <> owner_uid
  ) then raise exception 'ADMIN63 is bound to another UID'; end if;

  if exists (
    select 1 from commerce_private.platform_admins a join auth.users u on u.id = a.user_id
    where a.role = 'SUPER_ADMIN' and a.user_id <> owner_uid and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until <= now())
  ) then raise exception 'Another active confirmed SUPER_ADMIN exists'; end if;

  if exists (
    select 1 from commerce_private.platform_admins
    where user_id = owner_uid and (role <> 'SUPER_ADMIN' or (login_alias is not null and login_alias <> 'ADMIN63'))
  ) then raise exception 'Owner has an incompatible admin role or alias'; end if;

  insert into commerce_private.platform_admins as a (user_id, role, login_alias)
  values (owner_uid, 'SUPER_ADMIN', 'ADMIN63')
  on conflict (user_id) do update set login_alias = excluded.login_alias where a.login_alias is null;
  if found then
    insert into commerce_private.platform_audit (actor, action)
    values (owner_uid, 'control.owner.alias.bound');
  end if;
end $$;
commit;
```

The recovery steps above require owner confirmation. The actual password, mailbox delivery, TOTP and first successful hosted sign-in remain unverified for `ADMIN63`.

## Verification

| Check | Result |
| --- | --- |
| Hosted Edge `control-login`, version 5 | **PASS**. Both exact Preview origins returned OPTIONS 204 with matching CORS headers and POST 401 for an invalid body. An unapproved origin returned 403 for both. |
| Vercel | **PASS**. Updated deployment was READY, and anonymous access redirected to Vercel Authentication. The public CONTROL release endpoint still reported 0.7.0. |
| Builds, TypeScript, ESLint, Deno, PostgreSQL/RLS and browser tests | **PASS** on application commit `e6d8d4c`. [GitHub Actions](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48229660576). |
| Disposable CONTROL recovery and authorization | **PASS**. Real local GoTrue and Deno, Mailpit and Chromium with Pixel 7 emulation verified wrong and unknown aliases, ordinary-user and banned-user denial, AAL1 denial, invalid/valid TOTP, AAL2 access, email recovery with existing TOTP, password change, sign-out, revoked-session denial, repeat sign-in, localization and mobile width. The SQL operator template also rejected a mismatched owner email and bound the valid fixture only once. |
| Physical Android Chrome and timed JWT expiry | **NOT RUN**. The test checked revocation of an already-issued JWT and ran Chromium mobile emulation. |
| Actual owner and hosted email/factor recovery | **BLOCKED** until the owner confirms the account and the operator verifies the UID and hosted email configuration. |

## Recovery links on Android

[Open the protected CONTROL Preview](https://tovarix-cloud-control-nw4yany3l-pixel-forge-d3e8.vercel.app/). Sign in to Vercel with team access. Use **Recover access** to request a fresh email. Copy the original link without opening it, then paste it into **Recovery link from the email** in CONTROL. Complete TOTP if an existing factor is enrolled, set the new password, then sign in with ADMIN63.

CONTROL accepts only recovery links from its configured Supabase Auth origin. It discards the email's redirect destination and verifies the one-time token with Supabase Auth. An already used or expired link requires a new email. Keep the link private and paste it only into CONTROL. The existing AAL2 gate still protects administrative access.

The hosted Tvx Auth verify endpoint redirects to `http://localhost:3000` when sent the exact Preview HTTPS URL in a request using an invalid recovery token. That establishes the effective fallback for this URL. Updating Auth URL Configuration requires Dashboard access. For direct email clicks, add `https://tovarix-cloud-control-nw4yany3l-pixel-forge-d3e8.vercel.app/` under **Authentication → URL Configuration → Redirect URLs** in Tvx and save. Review the shared Site URL separately since it is the default for other Auth flows. Use an exact URL without wildcards and request a new email afterward. [Tvx URL Configuration](https://supabase.com/dashboard/project/zocckgjhgzaxzqoggjfe/auth/url-configuration)

Vercel marked the Preview READY, and anonymous requests were redirected to Vercel Authentication. The exact Preview origin passes the `control-login` CORS preflight, and an unapproved origin receives 403. The public Web and CONTROL release endpoints still report 0.7.0.

The mobile Chromium regression used a disposable Supabase Auth instance and Mailpit. It verified the intended email redirect, rejected a foreign-origin link, accepted a valid recovery link containing a localhost redirect, required the enrolled TOTP before password reset, and rejected reuse of that link. TypeScript, ESLint, 56 local tests, Web and CONTROL builds, and the [GitHub Actions run](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48580534013) passed. The hosted ADMIN63 mailbox flow and physical Android were not tested.

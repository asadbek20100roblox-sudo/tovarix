# Preview · Instant self-registration

This implementation uses Supabase Auth with email confirmation disabled on a dedicated, synthetic Preview Auth instance. A successful email/password signup receives a session immediately. The browser completes setup using an authenticated RPC. The database creates the profile, tenant, first branch, main register settings and FREE subscription together. A retry or reload continues the same setup. No Trial is consumed. Customer data still follows the existing tenant rules.

Assisted invitations and CONTROL retain their separate flows. CONTROL uses its existing role checks, live sessions and MFA/AAL2. An account captured by instant signup cannot satisfy CONTROL eligibility even if it receives an erroneous platform role. Password recovery still verifies a short-lived Supabase email link. The signup address is not evidence of mailbox ownership when the provider automatically confirms it.

## Protected Preview and rollout

[Protected Web build](https://tovarix-cloud-h954h177h-pixel-forge-d3e8.vercel.app/). The online build uses the existing shared Tvx project with instant signup disabled. Tvx is on the Free plan and had no isolated Auth branch at verification. No Supabase database, Auth setting or public deployment was changed for this task.

The isolated rollout requires a separate approved Preview project or branch in Tvx, populated only with synthetic data. Use the following order:

1. Verify the target ref. Apply the ordered migrations only in the isolated target, including `20261208020000_preview_self_signup.sql`. The migration leaves its flag off.
2. In the isolated Supabase Auth configuration, allow email signup, turn off **Confirm email**, keep anonymous/phone providers off for this scenario and enable native **Cloudflare Turnstile** verification under Bot and Abuse Protection. Save its verification secret only in Supabase. Configure the Auth rate limit for sign-in/signups, for example 10 requests per five minutes per client IP where supported by the project, and set the supported password recovery/email limits. Do not proxy all request IPs through an untrusted forwarder.
3. Set the exact Web Preview URL in the Auth redirect allowlist, confirm test SMTP delivery and keep the standard Supabase password-recovery email flow. Bind the Turnstile site key to the exact Preview hostname. The Preview CSP must allow `https://challenges.cloudflare.com` for scripts and frames.
4. For that protected Vercel build only, set `VITE_SUPABASE_URL`, the matching publishable key, `VITE_TOVARIX_PREVIEW_SIGNUP=1`, `VITE_TOVARIX_PREVIEW_AUTH_REF`, `VITE_TOVARIX_PREVIEW_SIGNUP_HOST` and `VITE_TURNSTILE_SITE_KEY`. The UI rejects the shared Tvx, legacy production and school refs for this mode.
5. After verifying the Auth configuration, run the following as the isolated project's database operator.

```sql
update commerce_private.platform_settings
set preview_self_signup = true
where singleton;
```

6. Verify a synthetic registration without a confirmation email, store creation and FREE billing, duplicate rejection, native CAPTCHA denial without a token, rate-limit denial, password recovery delivery and tenant isolation. Keep the public Vercel domains and shared Auth configuration unchanged. To stop new self-signups in the isolated deployment, set `preview_self_signup` back to false.

## Verification

Local TypeScript, ESLint, SQL security catalog and signup regression passed. The SQL checks seeded only disposable data and verified the disabled-by-default flag, invalid phone rejection, live session requirement, one tenant on repeated setup, FREE without Trial history and denial of CONTROL even with a seeded platform role. The Preview-only browser scenario runs through disposable Supabase-compatible GoTrue, Mailpit, PostgreSQL and Chromium. The loopback test deliberately omits the external CAPTCHA provider. Live hosted CAPTCHA, hosted rate-limit behavior and hosted SMTP require the isolated Preview configuration above.

[GitHub Actions run 48364026728](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48364026728) passed all four jobs. The isolated Vite Preview in mobile Chromium verified that the signup response immediately contains a session, the workspace contains one FREE shop with its register and regional defaults, duplicate signup cannot start a second session, repeated/concurrent setup returns the same tenant, CONTROL denies access and the reset email permits setting a different password. The existing confirmation-required Auth and assisted CONTROL invitation and MFA E2E also passed.

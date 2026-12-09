# Private CONTROL owner access

## Existing account

The approved Tvx project has exactly one account for the designated owner mailbox. It was invited, its email is confirmed and it is active. No ADMIN63 alias or active confirmed SUPER_ADMIN binding was found. This task reused that Auth identity for verification and made no change to the role, password or MFA factors. Production and hosted Tvx configuration were left unchanged.

**Outstanding owner action.** Through the established trusted Tvx owner channel, approve the exact UID of the confirmed user shown under **Authentication → Users** in project `zocckgjhgzaxzqoggjfe`. The operator verifies that UID and email in Tvx and uses the guarded transaction in [CONTROL admin recovery](CONTROL-ADMIN-RECOVERY.md). Mailbox confirmation is complete. Independent authorization for administrative rights is still required. A second account or invitation is unnecessary.

After the binding is approved, the owner can use **Recover access** on the protected CONTROL login with the confirmed email and open the Auth email privately in the same browser. Set the password there. The first ADMIN63 login enrolls TOTP if needed, or challenges the existing factor. Keep passwords, links and codes out of the support channel. Before using a new hosted CONTROL origin, verify its exact Edge CORS origin and Auth callback.

## Candidate controls

- The CONTROL sign-in form accepts an alias through the existing Edge password route. The database resolves only confirmed SUPER_ADMIN aliases and limits attempts to eight per five-minute window. Supabase Auth still enforces its own limits. Failures use a generic response.
- The server-only `control_password_rejected` RPC records an invalid password for a resolved alias. Unknown aliases and requests denied before resolution do not produce per-attempt audit rows. The migration `20261210090100_control_login_audit.sql` and the updated Edge handler require coordinated deployment. The hosted project retains the existing attempt limit and existing password-success audit until then.
- CONTROL keeps auth storage in its browser tab. After 15 minutes without genuine pointer or keyboard interaction, it hides the console, stops refreshing and attempts to revoke the current Auth session. Activity during a reload inherits the previous deadline. Server-side RPC checks continue to deny revoked sessions. During a network outage the local tab still locks. Provider-wide expiry during an outage requires a separate Auth session policy.
- **Settings → Change password** checks CONTROL eligibility and AAL2, invokes Supabase Auth and reauthenticates after the update. Passwords are submitted only to Auth. The existing GoTrue checked-factor requirement remains in force for both password change and recovery.
- The CONTROL HTML declares `noindex,nofollow,noarchive`. The dedicated CONTROL build emits a deny-all robots file. Public Web emits no CONTROL sitemap or navigation entry. The shared Vercel config adds an X-Robots-Tag for `/control.html`. Keep authenticated deployment protection on the dedicated CONTROL origin, including its root rewrite. Server-side role checks and MFA protect the API.

## Verification

TypeScript, ESLint, focused SQL permission and migration checks and the standalone CONTROL build passed locally. Verified build output contains the robots policy and metadata. On hosted Tvx, account status was checked read-only and the current protected Preview still redirects anonymous requests to Vercel Authentication. The public CONTROL URL still reports v0.7.0. [CI 48395883555](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48395883555) passed all four jobs. Pixel 7 emulation with real disposable GoTrue, PostgreSQL, Deno and Mailpit covered alias login and invalid-password audit, AAL1 refusal, TOTP, Settings password change, revoked access, email recovery and timed local logout. Real hosted ADMIN63, hosted password-reset delivery and physical Android remain unverified.

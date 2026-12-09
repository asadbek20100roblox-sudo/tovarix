# CONTROL · Assisted shop onboarding

## Protected previews

- [CONTROL](https://tovarix-cloud-control-midpl2lgj-pixel-forge-d3e8.vercel.app/)
- [Customer Web](https://tovarix-cloud-i918k0bxs-pixel-forge-d3e8.vercel.app/)

Both deployments are READY and require Vercel Authentication. The existing public Web and CONTROL domains continue to serve v0.7.0. The customer's invitation lands on Web. The customer never needs a CONTROL role.

## Operator workflow

1. Open CONTROL on the phone, sign in as an authorized platform administrator and complete TOTP. Choose **Magazinlar**, then **+ Yangi magazin**.
2. Enter the store and owner's names, a valid `+998` phone and the owner's actual email. Address is optional. Select **FREE** or **Trial**. Send the invitation. The list shows delivery, activation and connection date. A request saved during an email failure can be found by name, email or phone and retried from the card.
3. The recipient follows the Supabase email in the browser, sets a password personally and agrees to use the recorded business contacts. On success, they sign in to TOVARIX and can add their first product through **Mahsulotlar**. The form never returns a password or invitation token to the administrator.

The pending record is scoped to a shop request. A store is created once when the confirmed recipient activates it. Existing tenant, business, branch, profile, subscription and audit tables are reused. Activation creates the tenant and first branch, sets UZS, Asia/Tashkent and the main register and starts an eligible 30-day Trial on the server. FREE does not consume the recipient's trial. The invitation expires after one hour. A resend has a one-minute cooldown and eight total attempts per request, including the initial delivery. A confirmed recipient whose initial setup expired gets a password-recovery message on retry. The operator can search and filter the combined directory of pending requests and existing stores. Existing Auth accounts are excluded when starting a new assisted registration.

The phone is stored as an unverified contact. Tvx has no approved SMS-based flow for this feature. Phone-only onboarding requires a configured Supabase SMS provider, explicit consent and a verified OTP flow before it can be enabled.

## Verification

TypeScript, ESLint, Deno, the SQL security catalog and the controlled onboarding regression passed. The regression covers FREE and Trial, request replay with mismatched input, duplicate contacts, invalid phone format, expiration, resend cooldown, stale delivery responses, recovery after a lost response, ordinary and AAL1 account denial and cross-tenant access. GitHub Actions also built Web/PWA, CONTROL and Android and completed its disposable database restore drill.

[GitHub Actions run 48287887634](https://github.com/asadbek20100roblox-sudo/tovarix/actions/runs/48287887634) passed all four jobs. Chromium with Pixel 7 emulation used real local GoTrue, Deno, PostgreSQL and Mailpit. The test opened the shop form from CONTROL with AAL2, submitted a Trial invitation while public registration was closed, followed the email in a separate browser context, set the password, activated the shop, signed in with the owner account and inserted a first product. That account could not access CONTROL. This test used an isolated local inbox. Physical Android Chrome and hosted delivery and activation remain unverified.

## Cloud boundaries and go-live gate

- Applied only `20261208010000_control_shop_onboarding.sql` to approved Tvx. Ordered history now has 52 entries. The nine prior candidate migrations remain pending. No other Supabase project was used.
- Deployed `control-shop-invite` and added the new exact CONTROL origin to `control-login`. The new Edge function requires an authenticated user and a live SUPER_ADMIN AAL2 session before asking Supabase Auth to send an email. The delivery completion RPC is server-only.
- Hosted smoke confirmed both authorized preflights, denial of an unapproved origin and unauthenticated POST, private RLS and grants, disabled public signup and an empty request table.
- Tvx had zero eligible `ADMIN63` bindings at verification. Restore the confirmed owner through the [approved CONTROL recovery flow](CONTROL-ADMIN-RECOVERY.md). Do not add a privileged test user as a substitute for this operator.
- Confirm the customer test mailbox and provider delivery. In Tvx **Authentication → URL Configuration**, allow the specific Web Preview host path pattern `https://tovarix-cloud-i918k0bxs-pixel-forge-d3e8.vercel.app/**` so the invitation returns with its shop query intact. The e2e recipient needs legitimate Vercel team access during Preview.
- Run one hosted end-to-end test on a synthetic shop, verify owner isolation and first product creation, and verify delivery/resend. Approve a customer-accessible Web deployment and exact redirect for actual stores separately. The protected previews are for acceptance testing. Commercial onboarding remains gated.

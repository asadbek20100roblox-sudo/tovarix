# Runtime
Vite + React + TypeScript. index.html → main.tsx → Workspace (cloud), DemoWorkspace (isolated demo) or LegacyApp. TOVARIX.html is the standalone entry. Capacitor wraps the Android build. Supabase Auth → Postgres RPC/RLS, Edge Functions for Gemini, Telegram, payments and CONTROL. Offline intents use IndexedDB and stable request IDs scoped by user/business/store. Reconcile on reconnect.
control.html → control.tsx → ControlConsole. Separate origin, AAL2 and trusted device broker in api/control-device.mjs. CONTROL builds dist-control with root rewrite to control.html and private no-store. Client builds dist. brand-assets.ts versions both icon sets. Never share caches across apps.

## Smart Business
NoticeCenter renders only while the native modal is open. Operational context supplies events. Local keys are scoped per account, business and store. Time groups use UTC+5. ReleaseNews is a nonblocking dashboard panel and Settings history.
VITE_SMART_PLANNING_72=1 is a build-time opt-in for a verified complete schema. Keep it unset on Tvx. The smart_business RPC computes net sales for original sale periods in Asia/Tashkent and aggregates net quantities and pending order lines. Financial planning entries are separate from the payment ledger. Purchase suggestions prefill PurchaseOrders only after confirmation. Re-run tests/smart.test.mjs and staging-readiness on schema changes.

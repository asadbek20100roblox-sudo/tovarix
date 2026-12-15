# TOVARIX v0.9 implementation checkpoint

**Release NO-GO.** Version remains `0.8.0-rc.2`. This checkpoint implements the audit fixes and records the existing retail foundation. The full Smart POS, Smart Inventory, Smart Barcode and Smart Receipts build-out awaits the GO gate and separate roadmap approval.

## Candidate improvements

- **Smart POS foundation.** Restored access to products past the server response cap in POS, inventory and Excel export. Existing checkout continues to use exact UZS and server idempotency. The application no longer displays an incorrect Dashboard gross profit after a partial return with unavailable returned cost.
- **Smart Inventory foundation.** Added `20261210090000_stock_integrity.sql` and the authenticated `adjust_stock_once` contract. The request is scoped to actor and tenant, validated against store and product tenancy, audited through the existing movement operation and serialized before mutation. Existing stock and transaction records remain intact.
- **Smart Barcode foundation.** A camera scan produces one terminal callback. Held Enter and IME composition no longer trigger keyboard barcode handling. Existing formats and internal barcode generation are retained. Specific camera and HID compatibility still requires hardware tests.
- **Smart Receipts foundation.** Added browser checks for the existing non-fiscal 58 mm and 80 mm print layouts. No ESC/POS transport, physical printing, PDF delivery or fiscal certification is claimed.

## Deployment and scope

The protected [Web audit Preview](https://tovarix-cloud-ilqyq9zc4-pixel-forge-d3e8.vercel.app/) uses application commit `75d747a`. The [existing protected CONTROL Preview](https://tovarix-cloud-control-midpl2lgj-pixel-forge-d3e8.vercel.app/) remains available for the assisted shop workflow. Both public aliases remain on v0.7.0. The audit Web Preview uses the shared Tvx schema. Treat it as a review build while the new stock-adjustment RPC is still pending.

The migration was tested in disposable PostgreSQL and was not applied to Tvx. There are 63 local files and 52 hosted entries by ordered name. No data, settings or schema in the old production or school project were touched. The debt notebook was not changed.

See the [release assessment](RELEASE-READINESS.md) for tests, blocked checks and acceptance gates. The [next-phase roadmap](NEXT-PHASE-ROADMAP.md) covers outstanding functionality and dependencies.

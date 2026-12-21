# Smart Retail 1.0.5 · build 26

## Compatible rollout

Client exports the authorized catalog and branch stock to XLSX. A 500-row CSV/XLSX preview and template are available to authorized catalog and cost managers. Barcode cells must be text. The opening format adds category, unit (dona/kg/litr) and stock. Files containing these columns only create new SKUs. The demo stores synthetic changes in the browser. Demo data never authorizes an operation in Tvx.

Settings → Checkout and hardware saves an optional re-encoded logo, address, phone, paper width and print preference per user, business, branch and device. Configure a system printer (USB, Bluetooth or network) first. The browser offers print and Save as PDF where available. Automatic mode opens the system dialog only for a newly confirmed sale. HID scanners work as keyboards. A drawer needs a compatible driver. Web Serial support is limited to a stable ST,GS kg reading at 9600 baud after authorization. There is no native drawer or unattended background printing.

Before the database rollout the device remembers branding and change for new sales. A missing subscription or receipt snapshot defaults to a signed internal receipt. Cashier names require a matching profile. Reprints on another device cannot recover local change, logo, phone or address. Do not imply that a browser printout is fiscal.

## Database rollout

Keep VITE_RETAIL_105 disabled on Tvx. First restore a real encrypted backup in isolation, check the full pending migration chain, reconcile legacy receipts, balances and stock, obtain owner approval and validate RLS before enabling the flag on Client and CONTROL. Never enable an old import flag to bypass rollout. The retail migration reuses the catalog lock, import UUID and price audit. The server checks START+ for import and scales, STANDARD/PLUS/PRO/PREMIUM for prices and shop payment capture. CONTROL can disable eligible pairs under AAL2. Checkout snapshots the signature rule in receipt_terms. No retrospective edits. The shop settlement journal records the card component of an existing sale and refunds bounded by recorded returns. It never bills subscribers.

## External commissioning

- Select a registered Uzbek virtual cash register, get the taxpayer and terminal registration, official sandbox API, verification origin and credentials. Map each SKU to IKPU, package and VAT. Fiscal amounts use tiyin and quantities use thousandths. Implement the provider's authenticated issueOnce with recovery by request ID and persist its official response before issuing the receipt. Check return references and preserve mandatory details on every plan.
- For ASL BELGISI obtain official operator access and test codes. Implement online verification and enrollment into marked_skus and verified_marks using the verified GTIN and serial identity only. Store the digest and validity, never the raw suffix in logs. Handle withdrawals and returns with the operator. A checksum alone never means official verification. Sold codes stay unavailable pending regulator confirmation.
- For Click, Payme, Uzum and UzQR obtain separate merchant sandbox IDs, service identifiers, callback verification material, API documentation and approved origins. Store secrets only in Supabase Edge Function Secrets for Tvx. Implement signed transport and authoritative lookup in the server adapter. Bind a pending order and immutable event ID before generating its expiring QR. Verify the raw callback, merchant, shop, amount, currency and status before calling shop_settlement through service role. The internal journal cannot initiate or refund a bank charge. No public callback endpoint is enabled. Never route merchant events through the subscription webhook.
- Verify devices on site, including printer margins, non-ASCII text, scale stability, disconnects and duplicate scans. Only allowlisted diagnostic codes and seven-day aggregate totals belong in CONTROL. Provider traffic and hardware error ingestion remain to be wired.

## Verification

Use the existing disposable PostgreSQL test target and npm run test:postgres. Run node --test tests/retail105.test.mjs and, after npm run build, node --test tests/integration/retail105.mjs. Browser fixtures use synthetic data only. Screens are in docs/retail105.

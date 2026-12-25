# PRO · 3D product model pilot

> **Unpublished follow-up, 26 December:** migration 85 adds PLUS (5 slots) while retaining PRO/PREMIUM (20). The historical migration-84 description below remains valid for deployed policy 84. See [candidate policy and release gate](night-sprint/product-model-plus.md).

Open Products and tap the product name marked **3D**. The model fetches only after the card opens. Drag to rotate and pinch to zoom; reset restores the view. A permitted, authenticated employee of the same business can inspect the model; owner upload/replace/remove is separate. Ordinary catalog, checkout, pricing, stock, and existing data remain unchanged. Missing/invalid/offline models show a product-name/barcode fallback.

## Limits and access

- Active PRO/PREMIUM (including existing effective full trial) enables viewing and upload; owner can remove an attached model after downgrade. No public catalog/AR, automatic recognition, or AI creation.
- Self-contained GLB 2.0, at most 5 MiB; no URLs, external textures, Draco/meshopt decoders, skeletal animation or malformed graphs. Bounded mesh counts, JPEG/PNG dimensions and object complexity. Tested with original 184 KiB synthetic phone model in `tests/fixtures/demo-phone.glb`.
- Initial pilot: 20 reserved models per business and 100 across all businesses; fixed path prevents uncontrolled revision storage. 500 MiB worst-case model capacity. No paid storage/provider was added. Deleted product slots are retained (not served) until an approved administrator cleanup, so archived bytes cannot bypass the capacity bound. Do not manually edit Storage metadata to remove files.
- The bucket is private. Direct browser Storage reads/writes are disallowed, including if an existing broad policy permits them. Edge validates actual Auth token, same-business product and effective plan, and owner/session before reserving writes. Read requests recheck permissions; storage service credentials remain server-side. No signed public links; model bytes are no-store and object URLs are revoked on close. Upload and delete leases avoid concurrent edits; unknown outcomes require refresh/retry, not duplicate objects.
- Unsupported WebGL or model errors leave the product details visible. No model bytes or viewer startup from checkout or list alone. Renderer is lazy-loaded and excluded from offline shell preload where split into its own chunks.

## Release gate

1. Run full CI (`npm test`, typecheck, lint, web/Android builds, beta-flows including `tests/integration/product-model-ui.mjs`, restore-drill). Unit tests exercise negative same-shop, Auth/session, downgrade, quota and restrictive Storage policy; Edge transport model is synthetic. The UI browser test uses the real GLB and rotates it, but does not contact hosted Storage.
2. Before activating, run CI job product-model-storage (a disposable Supabase CLI stack, not the hosted project) to verify Storage API upload/read/remove of the synthetic GLB with the new Edge function; deny anonymous, other shop, and lower plan. Verify bucket is private, size 5242880, allowed MIME model/gltf-binary, direct operations denied. Do not create customer records or probe live accounts without authorization.
3. Apply only the approved model migration on the correct target; verify the private bucket and base schema (83 prior migrations). Deploy `product-model` Edge v1 with exact shared `product-model.ts`. Verify JWT getUser caller checks and unauthenticated 401. Allow tested own-origin(s) only. No inline service key in app/build.
4. After backend verification, set production `VITE_PRODUCT_MODELS_84=1` and deploy reviewed client, including local model-viewer dependency and shared validator. Keep flag off on any release blocker. The old production version can be restored by rollback; don't delete model files to roll back.

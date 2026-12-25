# Product model pilot – additive PLUS policy (migration 85 candidate)

This is an isolated release candidate, not a hosted entitlement change. Migration 84 remains intact; migration `20261225140000_product_models_plus.sql` is new. No production database, Storage bucket, users, or deployments touched.

## Actual authorization and limits

| Tier | Authorized members/staff view | Business owner upload/replace | Model slots per business |
|---|---|---|---|
| FREE | No | No | 0 |
| START | No | No | 0 |
| STANDARD | No | No | 0 |
| PLUS | Yes | Yes | 5 |
| PRO | Yes | Yes | 20 |
| PREMIUM | Yes | Yes | 20 |

All eligible tiers: one GLB per product; 5 MiB per GLB (5,242,880 bytes); existing shared pilot cap of 100 occupied/reserved slots (not 100 per business). Slots belong to the business across branches. New slot creation is checked on the server under the existing singleton reservation lock. Existing occupied/reserved slots can be replaced on an eligible tier even after downgrade, since replacement consumes no additional slot; no automatic deletion. Further new slots remain unavailable until business occupancy is below its new cap and the shared cap permits it. Owner can remove on any plan; ineligible tiers cannot view or replace. Existing retained slots from deleted products are counted until cleanup; this candidate does not add bulk or automatic deletion.

The private bucket, restrictive Storage RLS, authenticated Edge validation, owner/session/verification checks, service-only reserve/finish and fixed object path remain unchanged. The access RPC returns only static policy version and the authorized business's cap, not another business's records or global occupancy. The original Edge endpoint consumes existing permission fields; no Edge deployment is required by this isolated schema change. Before any real publication verify migration 85 and bucket/Edge compatibility on an authorized nonproduction environment.

## Client UI

Actual permissions remain sourced from the access RPC. Clients receiving migration 84 responses still show PRO/PREMIUM (20 slots); clients receiving verified policy 85 metadata show PLUS/PRO/PREMIUM and the applicable 5/20 cap. The tariff comparison lists candidate potential eligibility as conditional and explicitly says PLUS requires the server update; it does not claim the hosted feature was enabled.

File selection shows name/size, preflights extension and size before reading; runs existing GLB validator and disables submission until local checks pass. Static self-contained triangle meshes only; supported embedded PNG/JPEG textures, 2048 px maximum per side, max four images and eight million decoded pixels; 250k counted vertices, 1.5M accessor elements. External resources, animations/skins, unsupported/compressed decoder extensions and malformed or oversized files are rejected. Server validates again. Upload/remove actions show indeterminate progress (no invented percentages); replacement and deletion require explicit confirmation. Success requires the exact Edge response code. Ambiguous write failures preserve the file selection but disable further writes until the access/model state is refreshed; never resend automatically, and do not infer success from existence of a previously attached model. Failed GET cannot masquerade as an empty slot. Viewer load/renderer retry states and localized staff read-only explanation provided.

## Verification

- PGlite synthetic migration 84 → 85 RED/ GREEN: PLUS initially unavailable, after additive migration allowed five slots; old model preserved. All six tiers, owner/active session, staff read-only, unauthenticated reserve denial, cross-tenant denial, over-limit grandfathered replacement, removal, capacity refill, PRO/PREMIUM and global 100 cap; three focused DB/access/storage tests passed.
- Four new UI-state tests RED/GREEN, plus four original GLB validator tests and one UI contract test: 9/9.
- Four tariff presentation tests passed; GLB tier cap static table checked against the new SQL helper.
- Read-only browser fixture updated for prior and new response schemas, incorrect empty state on failure, and non-owner upload removal. Root coordinates actual WebGL rendering and owner round trip; not executed in this isolate.
- No claims about physical Android/POS rendering, hosted migration status, network throughput, real model data or actual occupancy.

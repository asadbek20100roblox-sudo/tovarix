# PRO product 3D model implementation plan

> Implement test-first; use Jarvis UI/UX router and visual QA.

**Goal:** In PRO/PREMIUM an owner can attach a real bounded GLB product asset. A signed-in permitted employee opens the item and immediately sees a touch-rotatable model; other screens never load it.

**Architecture:** Private Storage bucket, no client writes or public URLs. Authenticated Edge function performs owner/plan/product checks via SQL RPC, validates GLB before storage, and serves model bytes only for authorized reads. Dedicated private SQL slots reserve capacity and serialize per-product write operations. React lazily imports a local model viewer on an expanded product card; error and product identity fallback remain visible. No checkout logic changes.

**Tech:** React/Vite, pinned model-viewer, Supabase Edge, Postgres/RLS and Storage. Initially 5 MiB per GLB, 20 product models per business, 100 total reservations (pilot 500 MiB maximum); no paid upgrades. Embedded JPEG/PNG only, bounded geometry/textures, no external references or compressed decoder extensions. Revoke viewing on downgrade; owner can remove. All synthetic fixtures, never production data.

- [x] Write GLB parser tests including malformed/container, external URI, limits, valid sample; verify red, implement parser, verify green.
- [x] Add secure authorization/slot RPC migration and negative tests: same shop owner, eligible plan and staff read, other-shop/wrong role/downgrade, quotas, busy operations. Verify red/green.
- [x] Add Edge endpoint with authenticated caller; reserve before uploading, revalidate status and release lock; handle errors and deletion; test mocked Storage transport without password/credential output.
- [x] Add mobile inline product card and lazy model viewer, empty/loading/error states, owner file upload/remove, fallback. Test no requests in list/checkout and on product detail opens, touch/rotate and narrow-layout checks.
- [ ] Validate complete suite, TypeScript, lint, build, browser sample. Separate rollout requires approved storage bucket, migration, Edge and client feature flag. No live mutation in this task.

# TOVARIX · 3D and printer follow-up (closed candidate)

User approved PLUS, PRO and PREMIUM for product 3D. Existing released PRO/PREMIUM limits are preserved; new PLUS gate requires additive migration 85 and verification. No live publication/migration or billing change.

## 3D policy
- PLUS: 5 reserved model slots per business, shared across branches. PRO and PREMIUM: 20 each. One self-contained GLB per product, up to 5 MiB, pilot-wide 100 slots (500 MiB worst-case bound for models alone). Retained/reserved slots count. No paid capacity added.
- Only the authenticated owner can upload/replace/remove. Authorized employees of the same business can view, not edit. FREE/START/STANDARD cannot load or upload 3D; the owner can remove old models after downgrade. On downgrade from PRO/PREMIUM to PLUS, existing slots are preserved and replaceable; new slot reservations remain denied until below cap. No automatic deletion. The private bucket and Edge validation remain.
- Render is lazy, fetched only after product details open; WebGL devices and online access required. No AR, auto-model creation or background loading.

## Printer support and boundary
- WebUSB can show only connected devices already authorized for this site, and its native chooser requests access following an explicit click; it is not a generic inventory of all printers. The site filters to printer-class bulk-output compatible devices, but driver/ESC-POS/58–80 mm compatibility must be checked with a real test. Official [Chrome WebUSB](https://developer.chrome.com/docs/capabilities/usb) and [MDN getDevices](https://developer.mozilla.org/en-US/docs/Web/API/USB/getDevices), [requestDevice](https://developer.mozilla.org/en-US/docs/Web/API/USB/requestDevice).
- USB test receipt uses only synthetic text and an explicit user click. It never claims fiscal certification, cuts paper or opens a drawer. No automatic repeat on partial transfer; check paper before retrying. Existing auto receipt logic requires confirmed foreground sale.
- For OS-configured Wi-Fi, USB or Bluetooth printers, use the system print/PDF dialog. Browser cannot reliably enumerate all OS printers via the normal Print API; [MDN window.print](https://developer.mozilla.org/en-US/docs/Web/API/Window/print). Web Bluetooth is BLE/GATT only and model-specific; it is not a generic Classic ESC/POS connector ([MDN Web Bluetooth](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API)). Android may require OTG and OS USB permission; a native app or vendor driver may be needed for incompatible printers. No misleading Bluetooth discovery, no vendor-neutral driver claim.
- Printer preference is a device-scope mode only; no device serial number, secret, or cross-account data. Actual printer connection remains session-local.

## Release conditions
No publication until specifically authorized. Verify physical 58/80 mm printers and target Android/POS, network/driver interruption, paper quality and non-fiscal notice. Verify approved isolated Storage/Edge migration sequence, browser capability and effective plan/role access. Do not imply production PLUS entitlement until migration and live validation authorized.

## Verified locally on the combined candidate
- Owner UI browser: real GLB file selection/validation, upload response, WebGL display, replacement, remove, explicit capacity rejection and ambiguous response refusal; staff read-only and lower-plan locked. Pass.
- Actual Workspace GLB browser: only fetch after product detail opens, real software WebGL render and drag rotation at 320 px, no network outside fixture, legacy and v2 locked/read-error behaviors. Pass.
- Printer UI browser: explicit enumeration, filtering, correct device selection, test-only transfer, unplug, no retry after partial transfer; OS print modal/PDF path mocked. Pass. Existing receipt effect browser: foreground confirmed sale only, no writes on history/pending, no duplicate or automatic retry after loss. Pass.
- Final aggregate TypeScript and ESLint, CLIENT and CONTROL Vite builds, actual candidate demo visual regression, and standalone HTML offline file scenario passed. All relevant UI/browser/backend calls were isolated; no physical printing, live GLB upload, real customer login, billing or actual storage traffic.
- Final full sequential suite including 85 migrations: **193/193 passed**, 0 failures. Earlier targeted checks are included and not additive. Both builds and all targeted browser regressions passed.

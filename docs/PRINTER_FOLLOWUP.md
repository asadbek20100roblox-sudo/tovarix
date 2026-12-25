# TOVARIX CLIENT: printer selection follow-up

## Supported choices
- Browser USB chooser: user clicks the existing Connect USB ESC/POS button, which calls requestDevice with a printer-class filter (class 7). The selected device must have a compatible printer interface protocol 1/2 and bulk OUT endpoint; this descriptor check does **not** prove a model supports ESC/POS raster printing. User must select a compatible 58/80 mm ESC/POS printer.
- Authorized USB list: only an explicit click calls getDevices. Returns attached devices already authorized for the current site, filters to supported printer-class interfaces, and makes a local name/model search available. The user explicitly selects and connects one exact device. No automatic discovery, requestDevice, USB open, connection or test on page entry/reload. If Android asks for USB permission, the user grants it in the OS. The current device must be disconnected before another is selected. Unexpected physical disconnection closes the exact session and clears the active connection; no autoreconnect.
- USB test receipt: explicit button, synthetic TOVARIX TEST / NON-FISCAL text only, using selected 58/80 mm width, without shop/customer/transaction data, cutting or cash-drawer commands. A completed transfer is not proof of physical printing. Partial/failed transfer closes the session and displays a check-paper-before-retry warning. No automatic retry or system-print fallback for the same operation.
- System print test: explicit test-only popup calls window.print(); printer or PDF selection belongs to OS/browser print dialog. For Wi-Fi/USB/Bluetooth printers the user must first install or configure a compatible OS print service. Generic Bluetooth Classic/radio discovery is not implemented: Web Bluetooth exposes BLE/GATT services and requires model-specific support; this app has no verified universal printer protocol. DEMO has only system print test. Selecting the system method ends an active USB session. Existing setting for opening the system dialog after a confirmed sale remains explicit.
- Remember only last chosen method (usb/system) per existing scoped device preference key. No product name, model ids, serial, device address, credentials or printer object is stored. A remembered choice is informative; it never grants access or auto-reconnects. Browser permissions remain browser-owned.

## Relevant official documentation
- MDN USB.getDevices: https://developer.mozilla.org/en-US/docs/Web/API/USB/getDevices
- MDN USB.requestDevice: https://developer.mozilla.org/en-US/docs/Web/API/USB/requestDevice
- Chrome for Developers, Android USB permissions and driver limitations: https://developer.chrome.com/docs/capabilities/build-for-webusb
- Chrome for Developers, Web Bluetooth/BLE/GATT: https://developer.chrome.com/docs/capabilities/bluetooth
- MDN Window.print: https://developer.mozilla.org/en-US/docs/Web/API/Window/print

## Verification
- Existing four receipt transport/at-most-once tests plus five new focused mocked tests: 9/9 passed. New tests demonstrate list filtering/no implicit open; exact selected device; detach; incompatible/busy devices; scoped non-secret method.
- Browser regression fixture tests/integration/printer-followup.mjs uses mocked USB and system print exclusively. Syntax checked; browser run deferred to parent sequential QA. Existing tests/integration/automatic-receipts.mjs remains unmodified and exercises the fresh confirmed-sale effect, history/pending behavior and partial failures.
- Run: node --experimental-strip-types --test tests/printer-followup.test.mjs tests/automatic-receipts.test.mjs
- Run: TOVARIX_CHROMIUM=/tmp/chromium node --test tests/integration/printer-followup.mjs tests/integration/automatic-receipts.mjs
- Initial standalone typecheck omitted two imported source modules from the isolated copy; corrected the copy to include those (no production change). Parent runs full aggregate typecheck/build.
- No actual printer, Android OTG/USB permission/driver, physical print, installed native app, payment, production or data tested. No change to fiscal status, receipt checkout effect, server authorization, tariffs or sale arithmetic.

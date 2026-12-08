# TOVARIX 0.7.0 performance checks

The boot code loads only the selected workspace. Demo no longer imports the cloud application as part of normal startup. Hardware, barcode, chat and Excel libraries still use deferred imports. The service worker deliberately precaches the public shell, including offline route chunks, after initial load. It excludes private API data.

The release evidence records Vite output and the mobile browser viewport checks. There is no measured low-end Android throughput, Lighthouse score or large-catalog benchmark. The existing 30-row visual catalog pagination and current backend result caps remain in place.

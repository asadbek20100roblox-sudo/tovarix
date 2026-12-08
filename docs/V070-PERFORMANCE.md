# TOVARIX 0.7.0 performance checks

The boot code loads only the selected workspace. Demo no longer imports the cloud application as part of normal startup. Hardware, barcode, chat and Excel libraries still use deferred imports. The service worker deliberately precaches the public shell, including offline route chunks, after initial load. It excludes private API data.

Before the split, Vite reported a 613.18 kB main script (181.64 kB gzip). The first split build reported a 236.66 kB entry script (74.67 kB gzip), a 98.01 kB Workspace chunk and a 230.88 kB Supabase chunk. These are build sizes. Cloud mode still loads its workspace and Supabase chunks. The hosted browser test checked mobile viewport layout. There is no measured low-end Android throughput, Lighthouse score or large-catalog benchmark. The existing 30-row visual catalog pagination and current backend result caps remain in place.

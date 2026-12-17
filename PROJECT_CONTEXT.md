# PixelForge UZ · TOVARIX
Multi-tenant store SaaS for Uzbekistan. Uzbek Latin first, Russian and English throughout. UZS whole amounts, fractional weighted quantities, Asia/Tashkent business dates. See ARCHITECTURE.md.
Owners configure branches, catalog, employees and subscriptions. Staff sell, scan, print receipts, retry offline checkouts and handle debts and returns within permissions. CONTROL is a separate administrative PWA. Preserve installed identities, branding, pending sales, billing terms, MFA and trusted devices.
Work on branches from verified deployed sources. Use synthetic local SQL and browser fixtures. Never apply migrations to Tvx without a verified real encrypted backup restore and separate owner permission. Gate schema-dependent UI. No customer sends, real payments, key or AI budget changes. Follow RELEASE_CHECKLIST.md.

Retail release line begins with display 1.0.1 after 1.3.0, internal 1.3.1 and build 17. Subsequent public labels are approved individually. Never derive an Android code from a display label. Existing shops retain stock, unit attributes and history. Device shop suggestions never insert products. Use kilogram-only fractional checkout on Tvx until the retail upgrade passes all release gates.

1.0.2 is Balance & Subscriptions stage 1. The owner deferred CONTROL redesign to 1.0.2.1. Retain list prices. Wallet activation is independent of the backward-compatible UI release. See docs/BALANCE_102.md before touching financial logic.

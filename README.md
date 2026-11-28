# ZeroRecharge
Recharge,Pay &amp; Book - All in one Place.

---

## ZERO RECHARGE – website (Phase 1)

Static website for **GitHub Pages**. HTML + CSS + JavaScript only – no build step, no paid service.

**Status:** Phase 1 – public website (home, header, footer, all public and legal pages). The platform is in **TEST MODE**: nothing real (recharge, payment, booking) is processed. Login / Register screens are designed but accounts are not live until Phase 2 (Supabase).

### Folder structure
```
index.html          single entry page
404.html            redirects to the site
css/style.css       all styles (mobile-first)
js/config.js        contact details, social links, test mode  <- edit here
js/nav.js           menus and footer links
js/router.js        hash router (#/recharge/mobile ...)
js/pages/           one file per group of pages
js/components/      header and footer
assets/             logo icon and hero image
```

### Run locally
```
python -m http.server 8000     (then open http://localhost:8000)
```

### Routing
Hash routing (`#/path`) is used because GitHub Pages is static hosting – refreshing any page never gives a 404.

### Next phases
2 Supabase + accounts · 3 dashboard & referrals · 4 admin panels · 5 recharge & test wallet · 6 booking & support · 7 security audit · 8 production readiness.

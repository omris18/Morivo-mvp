# Morivo website (marketing site) - where things stand

The marketing website is worked on in its own conversation. This file is the starting point for
that conversation: what exists, the decisions already made, and what is open.

## How we work
- The owner follows changes on the live site. After every website change is checked and committed,
  merge it into `main` and push (Vercel deploys from `main`) - she asked for this as the standing
  way of working, no need to ask each time.

## Where it lives
- Inside this Next.js project, under `/site` on the current Vercel address
  (`https://morivo-mvp-l6ep.vercel.app/site`). Planned move: once the company and its domain
  exist, the site goes to the main domain and the app to a subdomain (for example `app.`).
- Pages: `app/site/page.js` (home), `morivo/` (product page with a sub-bar), `planner/`
  (Morivo Planner - coming soon), `pricing/`, `contact/`, `about/`, `media/` (videos and sample books -
  coming soon).
- Shared frame: `app/site/_components/SiteShell.js` - top product bar, language switch (Hebrew /
  English), footer, accessibility menu, `Reveal` (scroll animations, both directions), `Soon` (inactive links),
  `GetMorivo` (Google Play / App Store / browser tiles).
- Texts: `lib/siteContent.js` (Hebrew and English). Styles: `app/site/site.css` (scoped under
  `.siteRoot`).
- Site components must stay out of `components/` subfolders (the translation test reads every
  file in `components/`); keep them in `app/site/_components/`.

## Decisions already made
- Scroll animations run both ways: an element rises in when scrolled to, and fades back out when
  the visitor scrolls back up and it drops below the screen. Elements above the screen stay shown.
- The About page says only what the product already does (why Morivo, four values). It is linked
  from the top bar and the footer. No founder story or team details yet - waiting for the owner.
- Look: light, calm, big type, sticky translucent bar, sections that rise into view (inspired by
  big product sites, with Morivo's own colors and images - not a copy of any site).
- The numbers strip keeps the red-orange Morivo gradient. Its four numbers: 9 languages, 60
  participants in one experience, 25 days in one trip, 8 pieces in every family puzzle.
- Prices are never typed into the site: the pricing page reads `functions/plans.js` (`TIERS` and
  `UPGRADES`), the same source the app charges from. `tests/sitePricing.test.mjs` enforces it.
- Purchases happen in the apps only; the site explains that.
- Contact form messages go to the master inbox as "Website message" (`functions/feedback.js`,
  kind `contact`).
- Store tiles: active automatically once `NEXT_PUBLIC_PLAY_STORE_URL` / `NEXT_PUBLIC_APP_STORE_URL`
  are set in Vercel; swap in Apple's and Google's official badges then.
- "What do we get at the end?" lists, as coming soon in Israel only: a 3D frame with the
  illuminated family puzzle, NFC tags to join instantly by phone, and a printed memory book.

- Footer legal lines (copyright, trademark) take the owner's name from `SITE_COMPANY` in
  `lib/siteContent.js`. For now it is "Morivo" with a ™ mark; no "Ltd." and no ® until the
  company and the trademark are actually registered.

## Open / next
- Once the company exists: its registered name into `SITE_COMPANY`; ® once the mark is registered.
- Real photos and videos (screenshots of the app, a short demo video), sample books.
- About page: the founder's personal story and photo. Testimonials once there are users.
- Morivo Planner page content (being planned in a separate conversation).
- SEO: per-page titles and descriptions, social sharing image, sitemap - once the domain is set.
- Moving to the company domain.

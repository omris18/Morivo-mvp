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
- The About page: why Morivo, the founder's story (his own words about the family trip to
  Thailand, lightly edited, first person, signed "Founder of Morivo" - no name or photo yet), and
  four values. It is linked from the top bar and the footer.
- Real app screens: `Screens` (in `SiteShell.js`) shows five phone screens on the home and product
  pages, and the hero phone shows the map screen. The images in `public/site/screens/` are cropped
  from `store/screenshots/app-store/iphone-6.9/` (only five distinct screens exist there, in Hebrew
  and English). Three of them (route, join, book) are slightly cut off at the side in the source,
  and the map header says "Cyprus" over a Greece trip - replace when new screenshots are taken.
  The Hebrew join, map and mission screens were since replaced with sharp stills from the demo
  recording (the Naxos family day), and so were the English ones (an English run of the same
  recording); route and book are still the old ones in both languages. The live-map feature image
  (`live-map.jpg`, `live-map-en.jpg`) is two real map screens from the same recordings.
- The first video (38 seconds, Hebrew titles, no sound yet) is on the media page:
  `public/site/video/morivo-he.mp4`. `store/video/README.md` says how it was built and has the
  ready command for adding music - the owner wants to add a song or a pleasant sound later.
  Its end card and the demo's ending share the same closing: the logo floats up from below in a
  bubble that pops (the owner asked for this; the text on the end card is unchanged).
- The app demo video (78 seconds, no sound) is first on the media page:
  `public/site/video/morivo-demo-he.mp4`, recorded from the live app by the "Demo video recording"
  workflow and edited with `store/video/demo/` (see `store/video/README.md`). The owner asked for:
  nothing sped up past 1.5x, the description typing readable, page turns in the book, a "wow" end.
- "Why Morivo" (home page, `why` in `siteContent.js`): the owner's own pitch against a regular
  printed album (price per copy, hours of editing, a 24-page limit), lightly edited. The same
  points are a FAQ question and a line under the pricing title. His draft also promised voice
  recordings - left out because the app has no voice recording; add it only if the app gets it.
  Prices stay out of the text (only "about 200 shekels" for a printed album, in words).
- Footer legal lines (copyright, trademark) take the owner's name from `SITE_COMPANY` in
  `lib/siteContent.js`. For now it is "Morivo" with a ™ mark; no "Ltd." and no ® until the
  company and the trademark are actually registered.

## Open / next
The owner's to-do list for the website, with a button on each task that sends it to this
conversation for a step-by-step explanation (same format as the stores list "Morivo לחנויות"):
https://claude.ai/artifact/8mCLKtGQCRGvwyj1iXfzZu - keep it in step with this section.

- Once the company exists: its registered name into `SITE_COMPANY`; ® once the mark is registered.
- The home page's videos-and-books section shows the two real videos (playable in place, loaded
  only on play) and the sample book's cover, which links to the book on the media page.
- The five gallery screens (`public/site/screens/{route,join,map,mission,book}-{he,en}.jpg`) all
  come from one demo run per language (app 1.30.6, the Morivo Studio design): join =
  `phone-01-join`, map = `phone-10-mission-1-after`, mission = `phone-11-mission-2-open`, route =
  `orgphone-route`, book = `orgphone-book-cover`, each scaled to 780 px wide. Earlier notes in
  this file about the route and book screens being old no longer apply. Re-run the recording and
  replace them whenever the app's look changes.
- Search and link previews: `lib/siteMeta.js` holds each page's title and description (Hebrew)
  and the share image (`public/site/share.jpg`, 1200x630, the home hero). The pages are client
  components, so each folder has a small `layout.js` that exports `pageMeta(key)`.
  `app/sitemap.js` and `app/robots.js` produce `/sitemap.xml` and `/robots.txt` (they fail in
  `next dev` with output export, and work in `next build`). All addresses come from
  `SITE_ORIGIN` - set `NEXT_PUBLIC_PUBLIC_URL` in Vercel when the real domain is connected.
- Sample memory book on the media page (`_components/SampleBook.js`, images in
  `public/site/books/naxos-he|en`): a real book from a demo run, one per language, flipped with
  arrows, a click or a swipe. The images are the book stage captured at 3x by
  `tests/live/demo-video.mjs` (`stills/book-hd-*.png`), cut to a square cover/back and 2:1
  spreads. `media.sample.count` and `title` in `lib/siteContent.js` must match the images. The
  English cover shows the family name in Hebrew - an app bug, re-shoot once it is fixed.
- The route (AI planning) and book screens on a phone, in Hebrew and English - the owner decided
  to wait with these and do them alongside the store approvals. Music for both videos.
- About page: the founder's name and photo, if he wants them shown. Testimonials once there are users.
- Morivo Planner page content (being planned in a separate conversation).
- SEO: per-page titles and descriptions, social sharing image, sitemap - once the domain is set.
- Moving to the company domain.

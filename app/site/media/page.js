"use client";
// Videos and sample books (/site/media) - placeholders until they exist; links are not active yet.
import SiteShell, { Reveal, Soon, useSite } from "../_components/SiteShell";

function Media() {
  const { t, lang } = useSite();
  return <>
    <section className="siteHero compact"><Reveal className="siteHeroText center"><h1>{t.media.title}</h1><p className="siteLead">{t.media.sub}</p></Reveal></section>
    <section className="siteMedia" id="videos">
      <Reveal as="h2">{t.nav.videos}</Reveal>
      <div className="siteMediaGrid">{t.media.videos.map((v, i) => <Reveal key={v} delay={i * 100} className="siteMediaCard video"><span className="sitePlay" aria-hidden="true">▶</span><h3>{v}</h3><Soon>{lang === "he" ? "צפייה" : "Watch"}</Soon></Reveal>)}</div>
    </section>
    <section className="siteMedia" id="books">
      <Reveal as="h2">{t.nav.books}</Reveal>
      <div className="siteMediaGrid">{t.media.books.map((b, i) => <Reveal key={b} delay={i * 100} className="siteMediaCard book"><span className="siteBookIcon" aria-hidden="true">📖</span><h3>{b}</h3><Soon>{lang === "he" ? "דפדוף בספר" : "Flip through"}</Soon></Reveal>)}</div>
    </section>
  </>;
}

export default function MediaPage() { return <SiteShell><Media/></SiteShell>; }

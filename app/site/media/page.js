"use client";
// Videos and sample books (/site/media): the app demo and the first short video
// (store/video/README.md says how each was built and how to add music), then placeholders whose links are not active yet.
import SiteShell, { Reveal, Soon, useSite } from "../_components/SiteShell";
import SampleBook from "../_components/SampleBook";

function Media() {
  const { t, lang } = useSite();
  return <>
    <section className="siteHero compact"><Reveal className="siteHeroText center"><h1>{t.media.title}</h1><p className="siteLead">{t.media.sub}</p></Reveal></section>
    <section className="siteMedia" id="videos">
      <Reveal as="h2">{t.nav.videos}</Reveal>
      <Reveal className="siteVideo">
        <video controls playsInline preload="metadata" poster="/site/video/morivo-demo-he-poster.jpg" aria-label={t.media.demo}><source src="/site/video/morivo-demo-he.mp4?v=2" type="video/mp4"/></video>
        <h3>{t.media.demo}</h3>
        <p>{t.media.demoNote}</p>
      </Reveal>
      <Reveal className="siteVideo">
        <video controls playsInline preload="metadata" poster="/site/video/morivo-he-poster.jpg" aria-label={t.media.featured}><source src="/site/video/morivo-he.mp4?v=2" type="video/mp4"/></video>
        <h3>{t.media.featured}</h3>
        {t.media.featuredNote && <p>{t.media.featuredNote}</p>}
      </Reveal>
      <div className="siteMediaGrid">{t.media.videos.map((v, i) => <Reveal key={v} delay={i * 100} className="siteMediaCard video"><span className="sitePlay" aria-hidden="true">▶</span><h3>{v}</h3><Soon>{lang === "he" ? "צפייה" : "Watch"}</Soon></Reveal>)}</div>
    </section>
    <section className="siteMedia" id="books">
      <Reveal as="h2">{t.nav.books}</Reveal>
      <Reveal className="siteBookShow">
        <SampleBook key={lang} dir={t.media.sample.dir} count={t.media.sample.count} rtl={lang === "he"} labels={t.media.sample.labels}/>
        <h3>{t.media.sample.title}</h3>
        <p>{t.media.sample.note}</p>
      </Reveal>
      <div className="siteMediaGrid">{t.media.books.map((b, i) => <Reveal key={b} delay={i * 100} className="siteMediaCard book"><span className="siteBookIcon" aria-hidden="true">📖</span><h3>{b}</h3><Soon>{lang === "he" ? "דפדוף בספר" : "Flip through"}</Soon></Reveal>)}</div>
    </section>
  </>;
}

export default function MediaPage() { return <SiteShell><Media/></SiteShell>; }

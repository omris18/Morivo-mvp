"use client";
// Website home (/site): hero with a phone and floating cards, the two products, features that
// rise into view, numbers, who it's for, videos and sample books (coming soon), and download.
import Link from "next/link";
import SiteShell, { Reveal, Soon, useSite } from "./_components/SiteShell";
import StoreBadges from "../../components/StoreBadges";

function Phone() {
  const { t } = useSite();
  return <div className="sitePhoneWrap" aria-hidden="true">
    <div className="sitePhone"><div className="sitePhoneNotch"/><img src="/route-greece.svg" alt=""/></div>
    {t.floating.map((f, i) => <span key={i} className={`siteFloat f${i + 1}`}>{f}</span>)}
  </div>;
}

function Home() {
  const { t, lang } = useSite();
  return <>
    <section className="siteHero">
      <Reveal className="siteHeroText">
        <p className="siteEyebrow">{t.hero.eyebrow}</p>
        <h1>{t.hero.title}</h1>
        <p className="siteLead">{t.hero.sub}</p>
        <div className="siteCtas"><a className="siteBtn primary" href="/">{t.hero.cta}</a><Link className="siteBtn ghost" href="/site/morivo#how">{t.hero.second} ›</Link></div>
      </Reveal>
      <Reveal delay={150}><Phone/></Reveal>
    </section>

    <section className="siteProducts">
      {t.products.map((p, i) => <Reveal key={p.key} delay={i * 120} className={`siteProduct ${p.key}`}>
        <span className="siteBadge">{p.badge}</span>
        <h2>{p.title}</h2>
        <p>{p.sub}</p>
        <div className="siteProductLinks">{p.links.map(([label, href]) => href.startsWith("/site") ? <Link key={href} className="siteLink" href={href}>{label} ›</Link> : <a key={href} className="siteLink" href={href}>{label} ›</a>)}</div>
        <img className="siteProductArt" src={p.key === "morivo" ? "/morivo-memories.svg" : "/route-learning.svg"} alt=""/>
      </Reveal>)}
    </section>

    <section className="siteFeatures" aria-label={t.nav.morivo}>
      {t.features.map((f, i) => <Reveal key={f.title} className={`siteFeature ${i % 2 ? "flip" : ""}`}>
        <div className="siteFeatureText"><span className="siteFeatureIcon" aria-hidden="true">{f.icon}</span><h2>{f.title}</h2><p>{f.text}</p></div>
        <div className="siteFeatureArt"><img src={f.art} alt=""/></div>
      </Reveal>)}
    </section>

    <section className="siteStats">
      {t.stats.map(([n, label], i) => <Reveal key={label} delay={i * 90} className="siteStat"><b>{n}</b><span>{label}</span></Reveal>)}
    </section>

    <section className="siteForWhom">
      <Reveal as="h2">{t.forWhom.title}</Reveal>
      <div className="siteChips">{t.forWhom.items.map(([icon, label], i) => <Reveal key={label} delay={i * 70} className="siteChip"><span aria-hidden="true">{icon}</span>{label}</Reveal>)}</div>
    </section>

    <section className="siteMedia" id="media">
      <Reveal as="h2">{t.media.title}</Reveal>
      <Reveal as="p" className="siteLead">{t.media.sub}</Reveal>
      <div className="siteMediaGrid">
        {t.media.videos.slice(0, 2).map((v, i) => <Reveal key={v} delay={i * 100} className="siteMediaCard video"><span className="sitePlay" aria-hidden="true">▶</span><h3>{v}</h3><Soon>{lang === "he" ? "צפייה" : "Watch"}</Soon></Reveal>)}
        <Reveal delay={200} className="siteMediaCard book"><span className="siteBookIcon" aria-hidden="true">📖</span><h3>{t.media.books[0]}</h3><Soon>{lang === "he" ? "דפדוף בספר" : "Flip through"}</Soon></Reveal>
      </div>
      <Link className="siteLink" href="/site/media">{t.more} ›</Link>
    </section>

    <section className="siteDownload">
      <Reveal as="h2">{t.download.title}</Reveal>
      <Reveal as="p" className="siteLead">{t.download.sub}</Reveal>
      <Reveal className="siteDownloadRow"><a className="siteBtn primary" href="/">{t.download.web}</a><StoreBadges lang={lang}/></Reveal>
    </section>
  </>;
}

export default function SiteHome() { return <SiteShell><Home/></SiteShell>; }

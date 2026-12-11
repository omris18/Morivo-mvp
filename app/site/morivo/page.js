"use client";
// Product page for the Morivo app (/site/morivo): a second, product bar under the main one
// (overview, how it works, features, questions), then those sections.
import Link from "next/link";
import SiteShell, { GetMorivo, Reveal, Screens, useSite } from "../_components/SiteShell";

function SubNav() {
  const { t } = useSite();
  return <div className="siteSubNav"><div><b>Morivo</b><nav>{[["#overview", t.sub.overview], ["#how", t.sub.how], ["#features", t.sub.features], ["#faq", t.sub.faq]].map(([h, l]) => <a key={h} href={h}>{l}</a>)}</nav><a className="siteBtn primary small" href="/">{t.start}</a></div></div>;
}

function Product() {
  const { t } = useSite();
  return <>
    <section className="siteHero compact" id="overview">
      <Reveal className="siteHeroText center">
        <p className="siteEyebrow">Morivo</p>
        <h1>{t.products[0].sub}</h1>
        <div className="siteCtas"><a className="siteBtn primary" href="/">{t.hero.cta}</a></div>
      </Reveal>
      <Reveal delay={150} className="siteWideArt"><img src="/route-thailand.svg" alt=""/></Reveal>
    </section>
    <Screens/>
    <section className="siteHow" id="how">
      <Reveal as="h2">{t.how.title}</Reveal>
      <ol>{t.how.steps.map(([n, title, text], i) => <Reveal as="li" key={n} delay={i * 110}><span className="siteStepNum">{n}</span><h3>{title}</h3><p>{text}</p></Reveal>)}</ol>
    </section>
    <section className="siteFeatureGrid" id="features">
      <Reveal as="h2" className="siteGridTitle">{t.featuresTitle}</Reveal>
      {t.features.map((f, i) => <Reveal key={f.title} delay={(i % 3) * 90} className="siteFeatureCard"><span aria-hidden="true">{f.icon}</span><h3>{f.title}</h3><p>{f.text}</p></Reveal>)}
    </section>
    <section className="siteForWhom">
      <Reveal as="h2">{t.forWhom.title}</Reveal>
      <div className="siteChips">{t.forWhom.items.map(([icon, label], i) => <Reveal key={label} delay={i * 70} className="siteChip"><span aria-hidden="true">{icon}</span>{label}</Reveal>)}</div>
    </section>
    <section className="siteFaq" id="faq">
      <Reveal as="h2">{t.faq.title}</Reveal>
      {t.faq.items.map(([q, a, list]) => <Reveal as="details" key={q}><summary>{q}</summary><p>{a}</p>
        {list && <>
          <ul className="siteFaqList">{list.now.map(([icon, text]) => <li key={text}><span aria-hidden="true">{icon}</span><span>{text}</span></li>)}</ul>
          <p className="siteFaqSub">{list.soonTitle}</p>
          <ul className="siteFaqList">{list.soon.map(([icon, text]) => <li key={text}><span aria-hidden="true">{icon}</span><span>{text}<span className="siteSoonTag">{list.soonTag}</span></span></li>)}</ul>
        </>}
      </Reveal>)}
    </section>
    <section className="siteDownload"><Reveal as="h2">{t.download.title}</Reveal><Reveal as="p" className="siteLead">{t.download.sub}</Reveal><GetMorivo/></section>
  </>;
}

export default function MorivoPage() { return <SiteShell subnav={<SubNav/>}><Product/></SiteShell>; }

"use client";
// About (/site/about): why Morivo exists and what matters to us. Says only what the product
// already does - no founder or company details until the owner supplies them.
import Link from "next/link";
import SiteShell, { Reveal, useSite } from "../_components/SiteShell";

function About() {
  const { t } = useSite();
  const a = t.about;
  return <>
    <section className="siteHero compact"><Reveal className="siteHeroText center"><p className="siteEyebrow">{a.eyebrow}</p><h1>{a.title}</h1><p className="siteLead">{a.sub}</p></Reveal></section>
    <section className="siteStory">
      <Reveal as="h2">{a.storyTitle}</Reveal>
      {a.story.map(p => <Reveal as="p" key={p}>{p}</Reveal>)}
    </section>
    <section className="siteValues">
      <Reveal as="h2">{a.valuesTitle}</Reveal>
      <div className="siteValueGrid">{a.values.map(([icon, title, text], i) => <Reveal key={title} delay={(i % 2) * 110} className="siteValue"><span aria-hidden="true">{icon}</span><h3>{title}</h3><p>{text}</p></Reveal>)}</div>
    </section>
    <section className="siteAboutCta">
      <Reveal as="h2">{a.ctaTitle}</Reveal>
      <Reveal as="p" className="siteLead">{a.ctaSub}</Reveal>
      <Reveal className="siteCtas center"><Link className="siteBtn primary" href="/site/contact">{a.cta}</Link><a className="siteBtn ghost" href="/">{t.hero.cta} ›</a></Reveal>
    </section>
  </>;
}

export default function AboutPage() { return <SiteShell><About/></SiteShell>; }

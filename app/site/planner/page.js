"use client";
// Morivo Planner (/site/planner): coming soon.
import SiteShell, { Reveal, useSite } from "../_components/SiteShell";

function Planner() {
  const { t } = useSite();
  return <section className="siteHero compact planner">
    <Reveal className="siteHeroText center">
      <span className="siteBadge">{t.soon}</span>
      <h1>{t.planner.title}</h1>
      <p className="siteLead">{t.planner.sub}</p>
      <p>{t.planner.text}</p>
      <ul className="sitePoints">{t.planner.points.map((p, i) => <Reveal as="li" key={p} delay={i * 110}>{p}</Reveal>)}</ul>
    </Reveal>
    <Reveal delay={200} className="siteWideArt"><img src="/route-learning.svg" alt=""/></Reveal>
  </section>;
}

export default function PlannerPage() { return <SiteShell><Planner/></SiteShell>; }

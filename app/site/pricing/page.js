"use client";
// Pricing (/site/pricing). The prices come from functions/plans.js TIERS - the same list the app
// charges by - so the site and the app can never show two different prices. Never type a price
// here (tests/sitePricing.test.mjs).
import SiteShell, { Reveal, useSite } from "../_components/SiteShell";
import { TIERS, UPGRADES, formatPrice } from "../../../lib/plans";

function Pricing() {
  const { t, lang } = useSite();
  const p = t.pricing;
  return <>
    <section className="siteHero compact"><Reveal className="siteHeroText center"><h1>{p.title}</h1><p className="siteLead">{p.sub}</p></Reveal></section>
    <section className="sitePricing">
      <Reveal className="sitePlan free">
        <h2>{p.free}</h2>
        <div className="sitePrice">{p.freePrice}</div>
        <p>{p.freeText}</p>
        <a className="siteBtn ghost" href="/">{p.cta} ›</a>
      </Reveal>
      {TIERS.map((tier, i) => <Reveal key={tier.id} delay={(i + 1) * 90} className="sitePlan">
        <h2>{p.names[tier.id]}</h2>
        <div className="sitePlanSize">{p.upTo.replace("{0}", tier.maxParticipants)}</div>
        <div className="sitePrice">{formatPrice(tier, lang)}</div>
        <small>{p.per}</small>
      </Reveal>)}
    </section>
    <section className="siteUpgrades">
      <Reveal as="h2">{p.upgradeTitle}</Reveal>
      <Reveal as="p" className="siteLead">{p.upgradeSub}</Reveal>
      <div className="siteUpgradeGrid">{UPGRADES.map((u, i) => { const from = TIERS.find(t => t.id === u.from); return <Reveal key={u.id} delay={i * 60} className="siteUpgrade">
        <span>{p.from.replace("{0}", from.maxParticipants).replace("{1}", u.maxParticipants)}</span><b>{p.add.replace("{0}", formatPrice(u, lang))}</b>
      </Reveal>; })}</div>
    </section>
    <section className="siteIncluded">
      <Reveal as="h2">{p.included}</Reveal>
      <ul>{p.features.map((f, i) => <Reveal as="li" key={f} delay={i * 60}><span aria-hidden="true">✓</span>{f}</Reveal>)}</ul>
      <Reveal as="ul" className="siteNotes">{p.notes.map(n => <li key={n}>{n}</li>)}</Reveal>
      <Reveal className="siteCtas center"><a className="siteBtn primary" href="/">{p.cta}</a></Reveal>
    </section>
  </>;
}

export default function PricingPage() { return <SiteShell><Pricing/></SiteShell>; }

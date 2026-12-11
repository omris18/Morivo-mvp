"use client";
// The website's frame: a sticky product bar (like big product sites), the language switch, the
// footer and the accessibility menu. Pages get the language and texts through useSite().
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SITE, SITE_COMPANY } from "../../../lib/siteContent";
import AccessibilityMenu from "../../../components/AccessibilityMenu";
import { PlayIcon, AppleIcon, PLAY_URL, APPLE_URL } from "../../../components/StoreBadges";

const GlobeIcon = () => <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.6"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5s1.3-6.8 3.9-9.5z" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>;

// Where to get Morivo: three tiles - Google Play, App Store and the browser. The store tiles stay
// "coming soon" until NEXT_PUBLIC_PLAY_STORE_URL / NEXT_PUBLIC_APP_STORE_URL are set.
export function GetMorivo() {
  const { t } = useSite();
  const d = t.download;
  const href = { play: PLAY_URL, apple: APPLE_URL, web: "/" };
  const icon = { play: <PlayIcon/>, apple: <AppleIcon/>, web: <GlobeIcon/> };
  return <div className="siteGetTiles">
    {d.tiles.map(([key, name, sub], i) => {
      const body = <><span className={`siteGetIcon ${key}`}>{icon[key]}</span><b>{name}</b><span className="siteGetSub">{sub}</span><span className="siteGetAction">{href[key] ? d.open + " ›" : d.soon}</span></>;
      return <Reveal key={key} delay={i * 110}>{href[key]
        ? <a className="siteGetTile" href={href[key]} {...(key === "web" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{body}</a>
        : <span className="siteGetTile disabled" aria-disabled="true">{body}</span>}</Reveal>;
    })}
  </div>;
}

const Ctx = createContext({ lang: "he", t: SITE.he });
export const useSite = () => useContext(Ctx);

// Elements with className "reveal" fade and rise into place when they scroll into view, and fade
// back out the same way when the visitor scrolls back up and they drop below the screen again.
// Anything above the screen counts as shown (also after a jump straight down the page), so
// scrolling back up never finds a blank page.
export function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => {
      setShown(e.intersectionRatio >= 0.17 || e.boundingClientRect.top <= 0);
    }, { threshold: [0, 0.18], rootMargin: "0px 0px -6% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${shown ? "in" : ""} ${className}`} style={{ transitionDelay: `${shown ? delay : 0}ms` }} {...rest}>{children}</Tag>;
}

// Real app screens (cropped from the store screenshots into public/site/screens), in the visitor's
// language. A row of phones on wide screens; a sideways scroller that snaps on narrow ones.
export function Screens() {
  const { t, lang } = useSite();
  const s = t.screens;
  return <section className="siteScreens" id="screens">
    <Reveal as="h2">{s.title}</Reveal>
    <Reveal as="p" className="siteLead">{s.sub}</Reveal>
    <ul className="siteScreenRow" tabIndex={0} aria-label={s.title}>
      {s.items.map(([key, title, sub], i) => <Reveal as="li" key={key} delay={i * 90}>
        <span className="siteScreenPhone"><img src={`/site/screens/${key}-${lang}.jpg`} alt={title} loading="lazy" width="640" height="1564"/></span>
        <b>{title}</b><span>{sub}</span>
      </Reveal>)}
    </ul>
  </section>;
}

export function Soon({ children, className = "" }) {
  const { t } = useSite();
  return <span className={`siteLink disabled ${className}`} aria-disabled="true" title={t.soon}>{children} <small>· {t.soon}</small></span>;
}

export default function SiteShell({ children, subnav = null }) {
  const [lang, setLang] = useState("he");
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    try { const q = new URLSearchParams(location.search).get("lang"); const saved = q || localStorage.getItem("morivo_lang"); if (saved && saved !== "he") setLang("en"); } catch {}
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = SITE[lang].dir; }, [lang]);
  const t = SITE[lang];
  const switchLang = () => { const next = lang === "he" ? "en" : "he"; setLang(next); try { localStorage.setItem("morivo_lang", next); } catch {} };
  const links = [["/site/morivo", t.nav.morivo], ["/site/planner", t.nav.planner], ["/site/morivo#how", t.nav.how], ["/site/pricing", t.nav.pricing], ["/site/media", t.nav.videos], ["/site/media#books", t.nav.books], ["/site/about", t.nav.about], ["/site/contact", t.nav.contact]];
  return <Ctx.Provider value={{ lang, t }}>
    <div className="siteRoot" dir={t.dir} lang={lang}>
      <a className="siteSkip" href="#site-main">{lang === "he" ? "דילוג לתוכן" : "Skip to content"}</a>
      <header className={`siteNav ${scrolled ? "scrolled" : ""}`}>
        <nav aria-label="Morivo">
          <Link className="siteBrand" href="/site"><img src="/morivo-icon.svg" alt="" width="26" height="26"/>Morivo</Link>
          <ul className={`siteTabs ${open ? "open" : ""}`}>
            {links.map(([href, label]) => <li key={href}><Link href={href} onClick={() => setOpen(false)}>{label}</Link></li>)}
          </ul>
          <div className="siteNavEnd">
            <button type="button" className="siteLangBtn" onClick={switchLang}>{t.lang}</button>
            <a className="siteOpenApp" href="/">{t.nav.open}</a>
            <button type="button" className="siteBurger" aria-expanded={open} aria-label={open ? t.nav.close : t.nav.menu} onClick={() => setOpen(o => !o)}><span/><span/></button>
          </div>
        </nav>
        {subnav}
      </header>
      <main id="site-main">{children}</main>
      <footer className="siteFooter">
        <div className="siteFooterCols">
          <div><h4>{t.footer.products}</h4><Link href="/site/morivo">Morivo</Link><Link href="/site/planner">Morivo Planner</Link><a href="/">{t.nav.open}</a></div>
          <div><h4>{t.footer.learn}</h4><Link href="/site/morivo#how">{t.nav.how}</Link><Link href="/site/about">{t.nav.about}</Link><Link href="/site/pricing">{t.nav.pricing}</Link><Link href="/site/contact">{t.nav.contact}</Link><Link href="/site/media">{t.nav.videos}</Link><Link href="/site/media#books">{t.nav.books}</Link></div>
          <div><h4>{t.footer.legal}</h4><a href={`/privacy?lang=${lang}`}>{t.footer.privacy}</a><a href={`/terms?lang=${lang}`}>{t.footer.terms}</a><a href={`/accessibility?lang=${lang}`}>{t.footer.accessibility}</a><a href={`/account-deletion?lang=${lang}`}>{t.footer.deletion}</a></div>
        </div>
        <p className="siteCopy">© {new Date().getFullYear()} {SITE_COMPANY[lang]}. {t.footer.rights}</p>
        <p className="siteCopy siteTrademark">{t.footer.trademark.replace("{0}", SITE_COMPANY[lang])}</p>
      </footer>
      <AccessibilityMenu lang={lang} dir={t.dir}/>
    </div>
  </Ctx.Provider>;
}

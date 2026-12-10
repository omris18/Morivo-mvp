"use client";
// The website's frame: a sticky product bar (like big product sites), the language switch, the
// footer and the accessibility menu. Pages get the language and texts through useSite().
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SITE } from "../../../lib/siteContent";
import AccessibilityMenu from "../../../components/AccessibilityMenu";

const Ctx = createContext({ lang: "he", t: SITE.he });
export const useSite = () => useContext(Ctx);

// Elements with className "reveal" fade and rise into place when they scroll into view.
export function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${shown ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</Tag>;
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
  const links = [["/site/morivo", t.nav.morivo], ["/site/planner", t.nav.planner], ["/site/morivo#how", t.nav.how], ["/site/media", t.nav.videos], ["/site/media#books", t.nav.books]];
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
          <div><h4>{t.footer.learn}</h4><Link href="/site/morivo#how">{t.nav.how}</Link><Link href="/site/media">{t.nav.videos}</Link><Link href="/site/media#books">{t.nav.books}</Link></div>
          <div><h4>{t.footer.legal}</h4><a href={`/privacy?lang=${lang}`}>{t.footer.privacy}</a><a href={`/terms?lang=${lang}`}>{t.footer.terms}</a><a href={`/accessibility?lang=${lang}`}>{t.footer.accessibility}</a><a href={`/account-deletion?lang=${lang}`}>{t.footer.deletion}</a></div>
        </div>
        <p className="siteCopy">© {new Date().getFullYear()} Morivo. {t.footer.rights}</p>
      </footer>
      <AccessibilityMenu lang={lang} dir={t.dir}/>
    </div>
  </Ctx.Provider>;
}

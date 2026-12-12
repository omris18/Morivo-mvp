// What Google and link previews (WhatsApp, Facebook) see for each website page: its own title
// and description, and one share image. The pages themselves are client components, so each
// folder's layout.js exports pageMeta(key) from here. Hebrew only: it is the site's default
// language, and a static page can carry one set of tags.
import { LIVE_SITE_URL } from "./publicUrl";

// The address the site is served from. Set NEXT_PUBLIC_PUBLIC_URL when the real domain arrives
// and every title, share image and sitemap line follows it.
export const SITE_ORIGIN = (process.env.NEXT_PUBLIC_PUBLIC_URL || LIVE_SITE_URL).replace(/\/$/, "");

export const SITE_PAGES = {
  home: { path: "/site", title: "Morivo · חוויות משותפות וספר זיכרונות", description: "Morivo הופכת טיול משפחתי, חגיגה או יום גיבוש למשימות קטנות ומשותפות, ואת כל מה שצילמתם בדרך לספר זיכרונות מעוצב." },
  morivo: { path: "/site/morivo", title: "האפליקציה · Morivo", description: "מתארים את החוויה, Morivo מציעה מסלול ומשימות, כולם מצטרפים בקישור מהטלפון, ובסוף נבנה ספר זיכרונות לכל משפחה." },
  pricing: { path: "/site/pricing", title: "מחירים · Morivo", description: "חוויה לדוגמה בחינם. חוויה מלאה בתשלום חד-פעמי לפי גודל הקבוצה, בלי מנוי, וספר הזיכרונות כלול." },
  media: { path: "/site/media", title: "סרטונים וספר לדוגמה · Morivo", description: "סרטון הדגמה מהאפליקציה עצמה וספר זיכרונות אמיתי שאפשר לדפדף בו." },
  about: { path: "/site/about", title: "אודות · Morivo", description: "למה Morivo קיימת: חוויה משותפת שווה יותר כשכולם שותפים בה, וכשנשאר ממנה משהו." },
  contact: { path: "/site/contact", title: "צור קשר · Morivo", description: "שאלה, רעיון, שיתוף פעולה או תקלה? נשמח לשמוע." },
  planner: { path: "/site/planner", title: "Morivo Planner · בקרוב", description: "בנייה עצמית של פרויקטים, מהפשוטים ועד המורכבים, באותה קלות של Morivo. בקרוב." },
};

export function pageMeta(key) {
  const p = SITE_PAGES[key];
  const image = { url: "/site/share.jpg", width: 1200, height: 630, alt: "Morivo" };
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: p.title,
    description: p.description,
    alternates: { canonical: p.path },
    openGraph: { type: "website", siteName: "Morivo", locale: "he_IL", url: p.path, title: p.title, description: p.description, images: [image] },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, images: [image.url] },
  };
}

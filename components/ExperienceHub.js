"use client";
// The experience hub ("Morivo Studio"): the organizer's home for one experience. The route on a
// map (from the departure through every destination), the mission timeline with each mission's
// real status, puzzle / passport / memory book at a glance, and the selected mission's details.
// Everything shown comes from the live data - participants' progress, their photos and answers -
// with the same rules as the live management screen (Runtime): a mission is "completed" once
// every participant finished it, "active" while someone is on it right now. Editing stays in the
// Studio editor and live management, which this screen links into.
import { useEffect, useMemo, useState } from "react";
import coordination from "../functions/coordination";
import journeyProgress from "../functions/journeyProgress";
import { journeyFinished, missionUnlockDate, getExperienceTheme } from "../lib/experienceVisuals";
import { missionStatuses } from "../lib/hubStatus";
import { buildRouteGroups, dayRangeText } from "../lib/routeGroups";
import { isStampMission } from "../lib/stampMissions";
import { unlockedPieces, puzzleImage } from "../lib/familyPuzzle";
import { subscribeParticipants, subscribeAllProgress, subscribeAnswers, updateExperienceRemote } from "../lib/morivoData";
import { geocodePlace } from "../lib/geo";
import HubWorldMap from "./HubWorldMap";
import { subscribeMedia } from "../lib/mediaData";
import { firebaseConfigured } from "../lib/firebase";
import { tx, txf, missionLabelsFor } from "../lib/i18n";

const TYPE_ICONS = { photo: "📸", video: "🎬", map: "📍", quiz: "❓", puzzle: "🧩", note: "✍️", story: "📖", reward: "🏆", branch: "🧭" };

// Where another screen should open (the Studio editor reads these once - lib/hubFocus.js).
export function focusNext(kind, value) { try { sessionStorage.setItem(`morivo_focus_${kind}`, String(value)); } catch {} }

const latestPhoto = (media, ids) => {
  const own = media.filter(x => !x.deleted && x.downloadURL && ids.includes(x.missionId) && !/video/.test(x.type || x.contentType || ""));
  own.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return own[0]?.downloadURL || null;
};

export default function ExperienceHub({ experience, setView, lang, t, demo }) {
  const he = lang === "he";
  const [people, setPeople] = useState(demo?.people || []), [progress, setProgress] = useState(demo?.progress || []);
  const [media, setMedia] = useState(demo?.media || []), [answers, setAnswers] = useState(demo?.answers || []);
  const live = firebaseConfigured && experience.id && experience.id !== "thailand-demo" && !demo;
  useEffect(() => {
    if (!live) return;
    const a = subscribeParticipants(experience.id, setPeople), b = subscribeAllProgress(experience.id, setProgress), c = subscribeMedia(experience.id, setMedia), d = subscribeAnswers(experience.id, setAnswers);
    return () => { a(); b(); c(); d(); };
  }, [experience.id, live]);

  const allFlow = experience.flow || [];
  const flow = useMemo(() => coordination.journeyFlow(allFlow), [allFlow]);
  const participants = useMemo(() => people.map(p => journeyProgress.normalizeProgress({ ...p, ...(progress.find(x => x.uid === p.id) || {}) }, allFlow)), [people, progress, allFlow]);
  const statuses = useMemo(() => missionStatuses(experience, flow, participants), [experience, flow, participants]);
  const labels = missionLabelsFor(lang);
  const theme = getExperienceTheme(experience);
  const art = experience.routeArtwork?.url || theme.image || "/route-journey.svg";

  const firstActive = statuses.findIndex(s => s.status === "active");
  const [selectedId, setSelectedId] = useState(null);
  const selIndex = Math.max(0, flow.findIndex(m => m.id === selectedId) >= 0 ? flow.findIndex(m => m.id === selectedId) : firstActive >= 0 ? firstActive : 0);
  const selected = flow[selIndex], selStatus = statuses[selIndex];

  // The route: destinations (multi-destination trips) or the missions themselves.
  const groups = buildRouteGroups(experience, flow, lang).filter(g => g.destination);
  const nodes = (groups.length > 1 ? groups.map(g => ({ key: g.key, title: g.destination, sub: dayRangeText(g.missions, lang, experience), ids: g.missions.map(x => x.m.id), idx: g.missions.map(x => flow.indexOf(x.m)) }))
    : flow.map((m, i) => ({ key: m.id, title: m.title, sub: m.day ? txf(lang, "יום {0}", "Day {0}", m.day) : "", ids: [m.id], idx: [i] })))
    .map(n => {
      const st = n.idx.map(i => statuses[i]).filter(Boolean);
      const state = st.length && st.every(s => s.status === "completed") ? "done" : st.some(s => s.status === "active" || s.status === "partial") ? "now" : "next";
      return { ...n, state, photo: latestPhoto(media, n.ids) };
    });
  // Where each stop is on the map: its missions' own GPS points, else the destination's place,
  // looked up once by name and kept on the experience (destinationCoords).
  const [coords, setCoords] = useState(() => ({ ...(experience.destinationCoords || {}), ...(demo?.coords || {}) }));
  useEffect(() => { setCoords(c => ({ ...(experience.destinationCoords || {}), ...c })); }, [experience.destinationCoords]);
  const pointOf = n => {
    const gps = n.idx.map(i => flow[i]).filter(m => Number.isFinite(m?.lat) && Number.isFinite(m?.lng));
    if (gps.length) return { lat: gps.reduce((a, m) => a + m.lat, 0) / gps.length, lng: gps.reduce((a, m) => a + m.lng, 0) / gps.length };
    const c = coords[n.title]; return c && Number.isFinite(c.lat) ? c : null;
  };
  // The starting point the organizer entered (multi-day trips), looked up and kept the same way.
  const departureName = String(experience.departure || "").trim();
  // What goes on the map: every destination of a multi-destination trip, or the one place of any
  // other experience (its destination or location) - so there is always a map to show.
  const multi = groups.length > 1;
  const placeName = multi ? "" : (groups[0]?.destination || String(experience.location || "").split(",")[0] || "").trim();
  const allIds = flow.map(m => m.id), allIdx = flow.map((m, i) => i);
  const placeNodes = multi ? nodes : placeName ? [{ key: "place", title: placeName, sub: experience.startDate || "", ids: allIds, idx: allIdx,
    state: statuses.length && statuses.every(x => x.status === "completed") ? "done" : statuses.some(x => x.status === "active" || x.status === "partial") ? "now" : "next",
    photo: latestPhoto(media, allIds) }] : [];
  const missing = [...(departureName && !coords[departureName] ? [departureName] : []), ...placeNodes.filter(n => !pointOf(n)).map(n => n.title)];
  const missingKey = missing.join("|");
  const [looking, setLooking] = useState(false);
  const [notFound, setNotFound] = useState(() => new Set());
  // A stop the lookup couldn't find: the organizer types another name for it (e.g. in English).
  const [fixing, setFixing] = useState({});
  async function locateAs(name) {
    const q = String(fixing[name] || "").trim(); if (!q) return;
    try {
      const c = await geocodePlace(q);
      setCoords(x => ({ ...x, [name]: c })); setNotFound(x => { const n = new Set(x); n.delete(name); return n; }); setFixing(x => ({ ...x, [name]: "" }));
      if (live) updateExperienceRemote(experience.id, { destinationCoords: { ...(experience.destinationCoords || {}), ...coords, [name]: c } }).catch(() => {});
    } catch { setFixing(x => ({ ...x, [name + ":err"]: true })); }
  }
  useEffect(() => {
    if (!live || !missing.length) return;
    let alive = true;
    setLooking(true);
    (async () => {
      const found = {}, failed = new Set(notFound);
      for (const name of missing) {
        if (!alive) return;
        const plain = name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
        const withPlace = name === departureName || String(experience.location || "").split(",").length > 1 ? null : [plain, experience.location].filter(Boolean).join(", ");
        // Hebrew names: also try with and without the definite article (פיליפינים / הפיליפינים).
        const tries = [withPlace, plain, /^[\u0590-\u05FF]/.test(plain) ? (plain.startsWith("ה") ? plain.slice(1) : "ה" + plain) : null].filter(Boolean);
        for (const q of tries) { try { found[name] = await geocodePlace(q); break; } catch {} await new Promise(r => setTimeout(r, 1100)); }
        if (found[name]) failed.delete(name); else failed.add(name);
        await new Promise(r => setTimeout(r, 1100)); // the lookup service allows one request a second
      }
      if (alive) { setLooking(false); setNotFound(new Set(failed)); }
      if (!alive || !Object.keys(found).length) return;
      setCoords(c => ({ ...c, ...found }));
      updateExperienceRemote(experience.id, { destinationCoords: { ...(experience.destinationCoords || {}), ...found } }).catch(() => {});
    })();
    return () => { alive = false; };
  }, [experience.id, missingKey, live]);
  const flight = (experience.flights || [])[0];
  // The route starts at the starting point the organizer entered; older trips with flights or
  // several destinations start at Ben Gurion (Morivo starts in Israel).
  const departure = departureName
    ? (coords[departureName] ? { key: "start", title: departureName, ...coords[departureName], start: true } : null)
    : flight || multi ? { key: "start", title: tx(lang, "תל אביב · נתב״ג", "Tel Aviv · TLV"), lat: 32.0114, lng: 34.8867, start: true } : null;
  // The map shows every stop already located (the rest join as soon as they are found).
  const located = placeNodes.filter(n => pointOf(n)).map(n => ({ ...n, ...pointOf(n) }));
  // "Where are we now": the stop whose days include today (by the trip dates), else where the
  // participants are, else the start before the trip and the last stop after it.
  const focusKey = (() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const span = n => { if (!n?.idx) return null; const ds = n.idx.map(i => missionUnlockDate(experience.startDate, flow[i])).filter(Boolean).map(d => d.getTime()); return ds.length ? [Math.min(...ds), Math.max(...ds)] : null; };
    if (experience.startDate) {
      const hit = located.find(n => { const sp = span(n); return sp && today.getTime() >= sp[0] && today.getTime() <= sp[1]; });
      if (hit) return hit.key;
      const first = span(located[0] || {}), lastN = located[located.length - 1];
      if (first && today.getTime() < first[0]) return departure?.key || located[0]?.key;
      if (lastN && span(lastN) && today.getTime() > span(lastN)[1]) return lastN.key;
    }
    return (located.find(n => n.state === "now") || located[0] || {}).key;
  })();
  const mapPoints = located.length ? [...(departure ? [departure] : []), ...located] : null;
  const start = departureName ? { title: departureName, sub: flight ? [flight.flightNumber, flight.date].filter(Boolean).join(" · ") : experience.startDate || "" } : flight ? { title: tx(lang, "טיסת יציאה", "Departure"), sub: [flight.flightNumber, flight.date].filter(Boolean).join(" · ") } : { title: tx(lang, "יוצאים לדרך", "Start"), sub: experience.startDate || "" };

  const active = participants.filter(p => !p.pending);
  const finished = active.filter(p => journeyFinished(p, flow)).length;
  const stampTotal = flow.filter(isStampMission).length;
  const stampsOf = p => flow.filter(m => isStampMission(m) && (p.completedMissionIds || []).includes(m.id)).length;
  const bestStamps = active.reduce((m, p) => Math.max(m, stampsOf(p)), 0);
  const puzzle = puzzleImage(experience.familyPuzzle, experience);
  const pieceTotal = puzzle?.totalPieces || 8;
  const piecesOf = p => unlockedPieces(allFlow, p.completedMissionIds, pieceTotal).size;
  const bestPieces = active.reduce((m, p) => Math.max(m, piecesOf(p)), 0);
  const moments = media.filter(x => !x.deleted).length + answers.filter(x => !x.deleted).length;
  const bookPhoto = latestPhoto(media, flow.map(m => m.id));
  const doneMissions = statuses.filter(s => s.status === "completed").length;

  const statusText = s => ({
    completed: tx(lang, "הושלמה", "Completed"), active: tx(lang, "פעילה עכשיו", "Active now"), partial: tx(lang, "בתהליך", "In progress"),
    locked: tx(lang, "נעולה", "Locked"), upcoming: tx(lang, "בקרוב", "Up next"), draft: tx(lang, "טיוטה", "Draft"),
  })[s];
  const go = (view, anchor) => { setView(view); if (anchor) setTimeout(() => document.querySelector(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" }), 450); };
  const edit = m => { focusNext("mission", m.id); setView("studio"); };
  const [ask, setAsk] = useState("");
  const sendAsk = () => { if (!ask.trim()) return; focusNext("ai", ask.trim()); setView("studio"); };
  const isLive = experience.status === "live";

  return <div className="hub" dir={he ? "rtl" : "ltr"}>
    <header className="hubTop">
      <button type="button" className="hubBack" onClick={() => setView("dashboard")} aria-label={tx(lang, "כל החוויות", "All experiences")}>{he ? "›" : "‹"}</button>
      <h1>{experience.name || tx(lang, "חוויה ללא שם", "Untitled experience")}</h1>
      <span className={"hubState " + (experience.paused ? "paused" : isLive ? "live" : "draft")}>{experience.paused ? tx(lang, "מושהית", "Paused") : isLive ? tx(lang, "פעילה", "Active") : tx(lang, "טיוטה", "Draft")}</span>
      <nav className="hubTabs" aria-label={tx(lang, "תצוגות", "Views")}>
        <button type="button" className="on" aria-current="page">{tx(lang, "סטודיו", "Studio")}</button>
        <button type="button" onClick={() => setView("studio")}>{tx(lang, "עריכה ותצוגה מקדימה", "Edit & preview")}</button>
        <button type="button" onClick={() => setView("runtime")}>{tx(lang, "ניהול בזמן אמת", "Live")}</button>
      </nav>
      <div className="hubActions">
        {isLive && <button type="button" onClick={() => go("runtime", "#experience-share")}>⤴ {tx(lang, "שיתוף", "Share")}</button>}
        {isLive ? <span className="hubPublished">✓ {tx(lang, "פורסמה", "Published")}</span>
          : <button type="button" className="hubPrimary" onClick={() => go("studio", "#publish-experience")}>➤ {tx(lang, "פרסום", "Publish")}</button>}
      </div>
    </header>

    <div className="hubBody">
      <main className="hubMain">
        <div className="hubWelcome">
          <div><h2>{tx(lang, "ברוכים הבאים לסטודיו של Morivo", "Welcome to Morivo Studio")} <span aria-hidden="true">✦</span></h2>
            <p>{tx(lang, "כל רגע בחוויה במקום אחד: המסלול, המשימות, ומה קורה עכשיו.", "Every moment of your experience in one place: the route, the missions and what's happening now.")}</p></div>
          <div className="hubKpis">
            <span><b>{active.length}</b>{tx(lang, "משתתפים", "people")}</span>
            <span><b>{doneMissions}/{flow.length}</b>{tx(lang, "משימות הושלמו", "missions done")}</span>
            <span><b>{finished}</b>{tx(lang, "סיימו את המסע", "finished")}</span>
          </div>
        </div>

        <section className={"hubMap" + (mapPoints || looking ? " onWorld" : "")} aria-label={tx(lang, "המסלול", "The route")} style={{ "--hub-art": `url("${art}")` }}>
          {!mapPoints && looking ? <div className="hubWorldLoading" role="status"><span aria-hidden="true">🌍</span>{tx(lang, "מאתרים את היעדים על המפה…", "Finding your destinations on the map…")}</div> :
          mapPoints ? <HubWorldMap points={mapPoints} focusKey={focusKey} labels={{ group: tx(lang, "שליטה במפה", "Map controls"), zoomIn: tx(lang, "התקרבות", "Zoom in"), zoomOut: tx(lang, "התרחקות", "Zoom out"), focus: tx(lang, "איפה אנחנו היום", "Where we are today"), fit: tx(lang, "כל המסלול", "Whole route") }} endLabel={tx(lang, "ספר הזיכרונות", "Memory book")} onEnd={() => setView("memory")}
            renderNode={(p, i) => p.start
              ? <><span className="hubPin" aria-hidden="true">✈</span><span className="hubLabel"><b>{p.title}</b>{start.sub && <small dir="ltr">{start.sub}</small>}</span></>
              : <><button type="button" className={"hubBubble " + p.state} onClick={() => setSelectedId(flow[p.idx[0]]?.id)} aria-label={p.title}
                  style={p.photo ? { backgroundImage: `url("${p.photo}")` } : { backgroundImage: `url("${art}")`, backgroundPosition: `${(i * 37) % 100}% ${(i * 53) % 100}%` }}>
                  {p.state === "done" && <span className="hubCheck" aria-hidden="true">✓</span>}
                  {p.state === "now" && <span className="hubPulse" aria-hidden="true"/>}
                </button>
                <span className="hubLabel"><b><em>{i + (departure ? 0 : 1)}</em>{p.title}</b>{p.sub && <small>{p.sub}</small>}</span></>}/> :
          <ol className="hubRoute" dir="ltr">
            <li className="hubNode start"><span className="hubPin" aria-hidden="true">✈</span><span className="hubLabel"><b>{start.title}</b>{start.sub && <small dir="ltr">{start.sub}</small>}</span></li>
            {nodes.map((n, i) => <li key={n.key} className={"hubNode " + n.state} style={{ "--i": i }}>
              <button type="button" className="hubBubble" onClick={() => setSelectedId(flow[n.idx[0]]?.id)} aria-label={n.title}
                style={n.photo ? { backgroundImage: `url("${n.photo}")` } : { backgroundImage: `url("${art}")`, backgroundPosition: `${(i * 37) % 100}% ${(i * 53) % 100}%` }}>
                {n.state === "done" && <span className="hubCheck" aria-hidden="true">✓</span>}
                {n.state === "now" && <span className="hubPulse" aria-hidden="true"/>}
              </button>
              <span className="hubLabel"><b><em>{i + 1}</em>{n.title}</b>{n.sub && <small>{n.sub}</small>}</span>
            </li>)}
            <li className="hubNode end"><span className="hubPin flag" aria-hidden="true">⚑</span><span className="hubLabel"><b>{tx(lang, "ספר הזיכרונות", "Memory book")}</b></span></li>
          </ol>}
          <button type="button" className="hubMapBtn" onClick={() => go("runtime", ".experienceRoute")}>🗺 {tx(lang, "צפייה במפה", "View on map")}</button>
        </section>
        {!looking && notFound.size > 0 && <div className="hubNotFound" role="status">
          <b>📍 {tx(lang, "לא מצאנו על המפה:", "Not found on the map:")}</b>
          {[...notFound].map(name => <form key={name} onSubmit={e => { e.preventDefault(); locateAs(name); }}>
            <span>{name}</span>
            <input value={fixing[name] || ""} onChange={e => setFixing(x => ({ ...x, [name]: e.target.value, [name + ":err"]: false }))} placeholder={tx(lang, "שם אחר, למשל באנגלית", "Another name, e.g. in English")} aria-label={txf(lang, "שם אחר עבור {0}", "Another name for {0}", name)}/>
            <button type="submit">{tx(lang, "איתור", "Find")}</button>
            {fixing[name + ":err"] && <small>{tx(lang, "גם זה לא נמצא. נסו שם של עיר.", "Not found either. Try a city name.")}</small>}
          </form>)}
        </div>}

        <section className="hubTimeline">
          <header><div><h3>{tx(lang, "ציר המשימות", "Mission timeline")}</h3><p>{tx(lang, "לחצו על משימה כדי לראות את הפרטים שלה", "Tap a mission to see its details")}</p></div>
            <div className="hubLegend"><i className="completed"/>{statusText("completed")}<i className="active"/>{statusText("active")}<i className="locked"/>{statusText("locked")}</div></header>
          <div className="hubCards">
            {flow.map((m, i) => { const s = statuses[i], photo = latestPhoto(media, [m.id]);
              return <button type="button" key={m.id} className={"hubCard " + s.status + (i === selIndex ? " sel" : "")} onClick={() => setSelectedId(m.id)}>
                <span className="hubNum">{i + 1}</span>
                <b className="hubCardTitle">{m.title}</b>
                <span className="hubThumb" style={photo ? { backgroundImage: `url("${photo}")` } : { backgroundImage: `url("${art}")`, backgroundPosition: `${(i * 29) % 100}% ${(i * 61) % 100}%` }}>{!photo && <span aria-hidden="true">{TYPE_ICONS[m.type] || "⭐"}</span>}</span>
                <small className="hubType">{TYPE_ICONS[m.type] || "⭐"} {labels[m.type] || m.type}</small>
                <span className={"hubStatus " + s.status}>{s.status === "completed" ? "✓ " : s.status === "locked" ? "🔒 " : ""}{statusText(s.status)}{s.total > 0 && s.status !== "completed" && s.status !== "draft" ? ` · ${s.done}/${s.total}` : ""}</span>
              </button>; })}
          </div>
        </section>

        <section className="hubTrio">
          <button type="button" className="hubTile" onClick={() => go("runtime")}>
            <h4>{tx(lang, "התקדמות בפאזל", "Puzzle progress")}</h4>
            <div className="hubTileBody"><span className="hubTileImg puzzle" style={{ backgroundImage: `url("${puzzle?.url || art}")` }}/>
              <span className="hubBig"><b>{bestPieces}/{pieceTotal}</b><small>{tx(lang, "חלקים נפתחו", "pieces unlocked")}</small></span></div>
            <p>{bestPieces >= pieceTotal && active.length ? tx(lang, "הפאזל הושלם! 🎉", "Puzzle complete! 🎉") : tx(lang, "כל משימה שמושלמת פותחת חלק", "Every completed mission unlocks a piece")}</p>
          </button>
          <button type="button" className="hubTile" onClick={() => go("runtime")}>
            <h4>{tx(lang, "דרכון החוויה", "Passport")}</h4>
            <div className="hubTileBody"><span className="hubTileImg passport" aria-hidden="true">{Array.from({ length: Math.min(6, Math.max(stampTotal, 1)) }, (_, k) => <i key={k} className={k < bestStamps ? "on" : ""}>✦</i>)}</span>
              <span className="hubBig"><b>{bestStamps}/{stampTotal}</b><small>{tx(lang, "חותמות נאספו", "stamps collected")}</small></span></div>
            <p>{stampTotal && bestStamps >= stampTotal ? tx(lang, "כל החותמות נאספו! 🎉", "All stamps collected! 🎉") : tx(lang, "חותמת על כל יעד ומשימה מיוחדת", "A stamp for every destination and special mission")}</p>
          </button>
          <button type="button" className="hubTile" onClick={() => setView("memory")}>
            <h4>{tx(lang, "ספר הזיכרונות", "Memory book")}</h4>
            <div className="hubTileBody"><span className="hubTileImg book" style={{ backgroundImage: `url("${bookPhoto || art}")` }}/>
              <span className="hubBig"><b>{moments}</b><small>{tx(lang, "רגעים", "moments")}</small></span></div>
            <p>{moments ? tx(lang, "הספר מתמלא. לחצו לתצוגה מקדימה", "The book is filling up. Tap to preview") : tx(lang, "התמונות והתשובות ייכנסו לכאן", "Photos and answers will land here")}</p>
          </button>
        </section>

        <button type="button" className="hubAdd" onClick={() => { focusNext("add", "1"); setView("studio"); }}>＋ <span><b>{tx(lang, "הוספת משימה חדשה", "Add a new mission")}</b><small>{tx(lang, "בעורך המשימות", "In the mission editor")}</small></span></button>
      </main>

      <aside className="hubSide">
        {selected && <section className="hubPanel">
          <div className="hubPanelHead"><small>{txf(lang, "משימה {0}", "Mission {0}", selIndex + 1)}</small><h3>{selected.title}</h3><span className={"hubStatus " + selStatus.status}>{statusText(selStatus.status)}</span></div>
          <span className="hubPanelImg" style={{ backgroundImage: `url("${latestPhoto(media, [selected.id]) || art}")` }}/>
          <dl className="hubFacts">
            <dt>{tx(lang, "סוג המשימה", "Mission type")}</dt><dd>{TYPE_ICONS[selected.type] || "⭐"} {labels[selected.type] || selected.type}</dd>
            <dt>{tx(lang, "נקודות", "Points")}</dt><dd>⭐ {Number(selected.points ?? 100) || 0}</dd>
            {selected.destination && <><dt>{tx(lang, "יעד", "Destination")}</dt><dd>📍 {selected.destination}</dd></>}
            <dt>{tx(lang, "התקדמות", "Progress")}</dt><dd><span className="hubBar"><i style={{ width: `${selStatus.total ? Math.round(100 * selStatus.done / selStatus.total) : 0}%` }}/></span>{txf(lang, "{0} מתוך {1} השלימו", "{0} of {1} done", selStatus.done, selStatus.total)}</dd>
            {selStatus.now > 0 && <><dt>{tx(lang, "עכשיו במשימה", "On it now")}</dt><dd className="hubWho">{selStatus.here.slice(0, 6).map(p => <span key={p.id} title={p.name}>{String(p.name || "?").slice(0, 1)}</span>)}{selStatus.now > 6 && <em>+{selStatus.now - 6}</em>}</dd></>}
            {Number(selected.puzzlePiece) > 0 && <><dt>{tx(lang, "פרס בפאזל", "Puzzle reward")}</dt><dd>🧩 {txf(lang, "חלק {0}", "Piece {0}", Number(selected.puzzlePiece))}</dd></>}
            {selected.qrCode && <><dt>{tx(lang, "תג NFC / QR", "NFC / QR tag")}</dt><dd dir="ltr">{selected.qrCode}</dd></>}
            {experience.startDate && selected.day && <><dt>{tx(lang, "נפתחת", "Opens")}</dt><dd>🕘 {missionUnlockDate(experience.startDate, selected)?.toLocaleDateString?.(he ? "he-IL" : undefined) || "-"}</dd></>}
          </dl>
          <div className="hubPanelActions">
            <button type="button" onClick={() => go("runtime")}>{tx(lang, "מעקב חי", "Live view")}</button>
            <button type="button" className="hubPrimary" onClick={() => edit(selected)}>{tx(lang, "עריכת המשימה", "Edit mission")}</button>
          </div>
        </section>}
        <section className="hubAi">
          <h4><span aria-hidden="true">✦</span> {tx(lang, "העוזר החכם של Morivo", "Morivo AI assistant")}</h4>
          <p>{tx(lang, "רוצים לשנות משהו? כתבו בקשה והעוזר יעדכן את המשימות.", "Want to change something? Write a request and the assistant updates the missions.")}</p>
          <form onSubmit={e => { e.preventDefault(); sendAsk(); }}><input value={ask} onChange={e => setAsk(e.target.value)} placeholder={tx(lang, "למשל: להוסיף משימת צילום בשקיעה", "e.g. add a sunset photo mission")}/><button type="submit" aria-label={tx(lang, "שליחה", "Send")}>{he ? "←" : "→"}</button></form>
        </section>
      </aside>
    </div>
  </div>;
}

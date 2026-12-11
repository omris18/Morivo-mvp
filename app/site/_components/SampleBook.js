"use client";
// A sample memory book the visitor can flip through (media page). The images are real spreads
// from the app's memory book: `${dir}/00.jpg` is the front cover (square), the last one the back
// cover (square), everything between is a two-page spread (2:1). Pages turn the way the book
// reads: in a Hebrew book the left page turns over to the right, in an English one the reverse.
import { useCallback, useEffect, useRef, useState } from "react";

const TURN_MS = 750, FADE_MS = 420;
const two = n => String(n).padStart(2, "0");

export default function SampleBook({ dir, count, rtl, labels }) {
  const src = i => `${dir}/${two(i)}.jpg`;
  const isCover = i => i === 0 || i === count - 1;
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState(null); // { to, fromLeft } while a page is turning
  const timer = useRef(null), touch = useRef(null);
  useEffect(() => { for (let i = 0; i < count; i++) { const im = new Image(); im.src = src(i); } return () => clearTimeout(timer.current); }, [dir, count]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback(step => {
    const to = at + step;
    if (turn || to < 0 || to >= count) return;
    const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) { setAt(to); return; }
    const flip = !isCover(at) && !isCover(to);
    // Going forward in a Hebrew book lifts the left page; in an English book, the right page.
    setTurn({ to, flip, fromLeft: rtl ? step > 0 : step < 0 });
    timer.current = setTimeout(() => { setAt(to); setTurn(null); }, flip ? TURN_MS : FADE_MS);
  }, [at, turn, count, rtl]); // eslint-disable-line react-hooks/exhaustive-deps

  // The side of the book that means "forward": left in Hebrew, right in English.
  const sideStep = left => (left === rtl ? 1 : -1);
  const onKey = e => { if (e.key === "ArrowLeft") { e.preventDefault(); go(sideStep(true)); } else if (e.key === "ArrowRight") { e.preventDefault(); go(sideStep(false)); } };
  const half = (i, right) => ({ backgroundImage: `url(${src(i)})`, backgroundPosition: right ? "100% 0" : "0 0" });
  const flip = turn?.flip, fade = turn && !turn.flip;
  // Under the turning page: the new spread on the side the page leaves, the old one on the other.
  const leftOf = flip ? (turn.fromLeft ? turn.to : at) : at, rightOf = flip ? (turn.fromLeft ? at : turn.to) : at;
  const spread = (l, r) => <><div className="siteBookHalf l" style={half(l, false)}/><div className="siteBookHalf r" style={half(r, true)}/><div className="siteBookSpine"/></>;
  const page = i => isCover(i) ? <div className="siteBookCover" style={{ backgroundImage: `url(${src(i)})` }}/> : spread(i, i);

  return <div className="siteBook" dir="ltr">
    <div className="siteBookStage" tabIndex={0} role="group" aria-roledescription={labels.book} aria-label={`${labels.page} ${at + 1} / ${count}`} onKeyDown={onKey}
      onTouchStart={e => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go((dx > 0) === rtl ? 1 : -1); }}>
      <div className={`siteBookLayer ${fade ? "out" : ""}`}>{flip ? spread(leftOf, rightOf) : page(at)}</div>
      {fade && <div className="siteBookLayer in">{page(turn.to)}</div>}
      {flip && <div className={`siteBookLeaf ${turn.fromLeft ? "fromLeft" : "fromRight"}`}>
        <div className="siteBookFace" style={half(at, !turn.fromLeft)}/>
        <div className="siteBookFace back" style={half(turn.to, turn.fromLeft)}/>
      </div>}
      <button type="button" className="siteBookHit l" aria-label={sideStep(true) > 0 ? labels.next : labels.prev} onClick={() => go(sideStep(true))} disabled={at + sideStep(true) < 0 || at + sideStep(true) >= count}><span aria-hidden="true">‹</span></button>
      <button type="button" className="siteBookHit r" aria-label={sideStep(false) > 0 ? labels.next : labels.prev} onClick={() => go(sideStep(false))} disabled={at + sideStep(false) < 0 || at + sideStep(false) >= count}><span aria-hidden="true">›</span></button>
    </div>
    <p className="siteBookCount" aria-hidden="true">{at + 1} / {count}</p>
  </div>;
}

"use client";
// The route on a real world map, for the experience hub (components/ExperienceHub.js). The map is
// Natural Earth 1:50m land and borders (public domain), pre-projected to Web Mercator in
// public/world-map.json and drawn here - no map service, works offline in the apps. It zooms to
// the part of the world the trip covers: from the departure (Ben Gurion for a trip with flights
// or several destinations) through every destination, in order, with the path drawn between them.
import { useEffect, useRef, useState } from "react";

let worldPromise = null;
const loadWorld = () => (worldPromise ||= fetch("/world-map.json").then(r => r.json()).catch(() => { worldPromise = null; return null; }));
export const mercY = lat => -Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(80, lat)) * Math.PI / 360)) * 180 / Math.PI;

// The visible window for the points, padded and matched to the box's shape.
export function frame(points, width, height) {
  const xs = points.map(p => p.lng), ys = points.map(p => mercY(p.lat));
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.22 + 1.2;
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  const want = width / height, w = x1 - x0, h = y1 - y0;
  if (w / h < want) { const nw = h * want; x0 -= (nw - w) / 2; x1 = x0 + nw; } else { const nh = w / want; y0 -= (nh - h) / 2; y1 = y0 + nh; }
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

export default function HubWorldMap({ points, renderNode, endLabel, onEnd }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 900, h: 320 });
  const [world, setWorld] = useState(null);
  useEffect(() => { let alive = true; loadWorld().then(w => alive && setWorld(w)); return () => { alive = false; }; }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(200, e.contentRect.width), h: Math.max(160, e.contentRect.height) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const f = frame(points, size.w, size.h);
  const pos = p => ({ x: (p.lng - f.x0) / f.w, y: (mercY(p.lat) - f.y0) / f.h });
  // Places close together (islands, neighbouring towns) are nudged apart on screen so every stop
  // stays readable; the departure stays put. The path follows the shown positions.
  const MIN = size.w < 520 ? 76 : 124;
  const pts = points.map(p => { const q = pos(p); return { ...p, px: q.x * size.w, py: q.y * size.h }; });
  const end = { px: pts[pts.length - 1].px + 80, py: pts[pts.length - 1].py + 56, end: true };
  const all = [...pts, end];
  for (let it = 0; it < 80; it++) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.px - a.px, dy = b.py - a.py, dist = Math.hypot(dx, dy) || 0.01;
    if (dist >= MIN) continue;
    const push = (MIN - dist) / 2, ux = dist > 0.01 ? dx / dist : 1, uy = dist > 0.01 ? dy / dist : 0;
    if (a.start) { b.px += ux * push * 2; b.py += uy * push * 2; } else if (b.start) { a.px -= ux * push * 2; a.py -= uy * push * 2; }
    else { a.px -= ux * push; a.py -= uy * push; b.px += ux * push; b.py += uy * push; }
  }
  all.forEach(p => { p.px = Math.max(46, Math.min(size.w - 46, p.px)); p.py = Math.max(44, Math.min(size.h - 54, p.py)); p.x = p.px / size.w; p.y = p.py / size.h; });
  // The path: gentle arcs from point to point, in map units.
  const mx = p => f.x0 + p.x * f.w, my = p => f.y0 + p.y * f.h;
  let d = "";
  all.forEach((p, i) => {
    if (!i) { d = `M${mx(p)} ${my(p)}`; return; }
    const a = all[i - 1], dx = mx(p) - mx(a), dy = my(p) - my(a), len = Math.hypot(dx, dy) || 1, bend = Math.min(len * 0.22, f.w * 0.06);
    d += ` Q${(mx(a) + mx(p)) / 2 - dy / len * bend} ${(my(a) + my(p)) / 2 + dx / len * bend} ${mx(p)} ${my(p)}`;
  });

  return <div className="hubWorld" ref={box} dir="ltr">
    <svg className="hubWorldSvg" viewBox={`${f.x0} ${f.y0} ${f.w} ${f.h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="hubSea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#101a3a"/><stop offset="1" stopColor="#0a1124"/></linearGradient></defs>
      <rect x={f.x0} y={f.y0} width={f.w} height={f.h} fill="url(#hubSea)"/>
      {world && <path d={world.land} className="hubLand" vectorEffect="non-scaling-stroke"/>}
      {world && <path d={world.borders} className="hubBorders" vectorEffect="non-scaling-stroke"/>}
      <path d={d} className="hubPathGlow" vectorEffect="non-scaling-stroke"/>
      <path d={d} className="hubPath" vectorEffect="non-scaling-stroke"/>
    </svg>
    {pts.map((p, i) => <div key={p.key} className={"hubWorldNode" + (p.y > 0.62 ? " labelUp" : "")} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, "--i": i }}>{renderNode(p, i)}</div>)}
    <button type="button" className="hubWorldEnd" style={{ left: `${end.x * 100}%`, top: `${end.y * 100}%` }} onClick={onEnd}><span aria-hidden="true">⚑</span>{endLabel}</button>
  </div>;
}

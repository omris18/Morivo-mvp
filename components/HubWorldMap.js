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

// view: how far the organizer zoomed (1 = the whole route fits) and where the centre moved to,
// in map units. Drag to move, the buttons (or Ctrl + wheel / two fingers) to zoom.
export default function HubWorldMap({ points, renderNode, endLabel, onEnd, focusKey, labels = {} }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 900, h: 320 });
  const [world, setWorld] = useState(null);
  const [view, setView] = useState({ z: 1, cx: null, cy: null });
  useEffect(() => { let alive = true; loadWorld().then(w => alive && setWorld(w)); return () => { alive = false; }; }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(200, e.contentRect.width), h: Math.max(160, e.contentRect.height) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const fit = frame(points, size.w, size.h);
  const fitCx = fit.x0 + fit.w / 2, fitCy = fit.y0 + fit.h / 2;
  const z = view.z, cx = view.cx ?? fitCx, cy = view.cy ?? fitCy;
  const f = { w: fit.w / z, h: fit.h / z }; f.x0 = cx - f.w / 2; f.y0 = cy - f.h / 2;
  const fitted = z === 1 && view.cx === null;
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
  all.forEach(p => { if (fitted) { p.px = Math.max(46, Math.min(size.w - 46, p.px)); p.py = Math.max(44, Math.min(size.h - 54, p.py)); } p.x = p.px / size.w; p.y = p.py / size.h; });
  // The path: gentle arcs from point to point, in map units.
  const mx = p => f.x0 + p.x * f.w, my = p => f.y0 + p.y * f.h;
  let d = "";
  all.forEach((p, i) => {
    if (!i) { d = `M${mx(p)} ${my(p)}`; return; }
    const a = all[i - 1], dx = mx(p) - mx(a), dy = my(p) - my(a), len = Math.hypot(dx, dy) || 1, bend = Math.min(len * 0.22, f.w * 0.06);
    d += ` Q${(mx(a) + mx(p)) / 2 - dy / len * bend} ${(my(a) + my(p)) / 2 + dx / len * bend} ${mx(p)} ${my(p)}`;
  });

  const clampZ = v => Math.max(0.35, Math.min(40, v));
  const zoomBy = (k, ax = 0.5, ay = 0.5) => setView(v => {
    const nz = clampZ(v.z * k), ocx = v.cx ?? fitCx, ocy = v.cy ?? fitCy, ow = fit.w / v.z, oh = fit.h / v.z, nw = fit.w / nz, nh = fit.h / nz;
    // keep the point under (ax, ay) where it is
    const px = ocx - ow / 2 + ax * ow, py = ocy - oh / 2 + ay * oh;
    return { z: nz, cx: px - ax * nw + nw / 2, cy: py - ay * nh + nh / 2 };
  });
  const focus = () => { const p = points.find(x => x.key === focusKey) || points.find(x => !x.start) || points[0]; if (p) setView({ z: Math.max(3, z), cx: p.lng, cy: mercY(p.lat) }); };
  // Dragging (mouse or one finger) moves the map; two fingers pinch to zoom.
  const drag = useRef(null);
  const onDown = e => {
    if (e.target.closest("button")) return;
    const el = box.current; el.setPointerCapture?.(e.pointerId);
    const ptrs = drag.current?.ptrs || new Map(); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { ptrs, moved: false };
  };
  const onMove = e => {
    const dr = drag.current; if (!dr || !dr.ptrs.has(e.pointerId)) return;
    const prev = dr.ptrs.get(e.pointerId), now = { x: e.clientX, y: e.clientY };
    if (dr.ptrs.size >= 2) {
      const [a, b] = [...dr.ptrs.entries()].map(([id, p]) => id === e.pointerId ? now : p);
      const [oa, ob] = [...dr.ptrs.entries()].map(([, p]) => p);
      const before = Math.hypot(oa.x - ob.x, oa.y - ob.y), after = Math.hypot(a.x - b.x, a.y - b.y);
      if (before > 10) zoomBy(after / before);
    } else {
      const ddx = now.x - prev.x, ddy = now.y - prev.y;
      if (Math.abs(ddx) + Math.abs(ddy) > 0) { dr.moved = true; setView(v => { const vw = fit.w / v.z, vh = fit.h / v.z; return { z: v.z, cx: (v.cx ?? fitCx) - ddx * vw / size.w, cy: (v.cy ?? fitCy) - ddy * vh / size.h }; }); }
    }
    dr.ptrs.set(e.pointerId, now);
  };
  const onUp = e => { const dr = drag.current; if (!dr) return; dr.ptrs.delete(e.pointerId); if (!dr.ptrs.size) drag.current = null; };
  const onWheel = e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = box.current.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.25 : 0.8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  useEffect(() => { const el = box.current; if (!el) return; el.addEventListener("wheel", onWheel, { passive: false }); return () => el.removeEventListener("wheel", onWheel); });

  return <div className="hubWorld" ref={box} dir="ltr" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
    <svg className="hubWorldSvg" viewBox={`${f.x0} ${f.y0} ${f.w} ${f.h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="hubSea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#101a3a"/><stop offset="1" stopColor="#0a1124"/></linearGradient></defs>
      <rect x="-200" y="-200" width="400" height="400" fill="url(#hubSea)"/>
      {world && <path d={world.land} className="hubLand" vectorEffect="non-scaling-stroke"/>}
      {world && <path d={world.borders} className="hubBorders" vectorEffect="non-scaling-stroke"/>}
      <path d={d} className="hubPathGlow" vectorEffect="non-scaling-stroke"/>
      <path d={d} className="hubPath" vectorEffect="non-scaling-stroke"/>
    </svg>
    {pts.map((p, i) => <div key={p.key} className={"hubWorldNode" + (p.y > 0.62 ? " labelUp" : "") + (p.key === focusKey ? " focus" : "")} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, "--i": i }}>{renderNode(p, i)}</div>)}
    <button type="button" className="hubWorldEnd" style={{ left: `${end.x * 100}%`, top: `${end.y * 100}%` }} onClick={onEnd}><span aria-hidden="true">⚑</span>{endLabel}</button>
    <div className="hubZoom" role="group" aria-label={labels.group || "Map"}>
      <button type="button" onClick={() => zoomBy(1.6)} aria-label={labels.zoomIn || "Zoom in"} title={labels.zoomIn}>+</button>
      <button type="button" onClick={() => zoomBy(1 / 1.6)} aria-label={labels.zoomOut || "Zoom out"} title={labels.zoomOut}>−</button>
      <button type="button" onClick={focus} aria-label={labels.focus || "Where we are now"} title={labels.focus}>◎</button>
      <button type="button" onClick={() => setView({ z: 1, cx: null, cy: null })} aria-label={labels.fit || "Whole route"} title={labels.fit}>⤢</button>
    </div>
  </div>;
}

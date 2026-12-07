// What the route background illustration is drawn from - and, because it is also the cache key
// (client and server compare it), any change here makes every experience draw a fresh picture
// the next time its route is opened. Bump artVersion when the picture style itself changes.
const clip = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);

function travelers(exp) {
  const families = Array.isArray(exp.families) ? exp.families : [];
  if (families.length) {
    return families.slice(0, 6).map(f => {
      const ages = (f.childrenAges || f.childAges || []).map(Number).filter(Number.isFinite);
      return `${clip(f.name, 40) || "family"}: ${Number(f.adults) || 0} adults, ${Number(f.children) || 0} children${ages.length ? ` (ages ${ages.join(", ")})` : ""}`;
    }).join("; ");
  }
  if (Number(exp.adultsCount) || Number(exp.childrenCount)) {
    const ages = (exp.childrenAges || []).map(Number).filter(Number.isFinite);
    return `${Number(exp.adultsCount) || 0} adults, ${Number(exp.childrenCount) || 0} children${ages.length ? ` (ages ${ages.join(", ")})` : ""}`;
  }
  return Number(exp.people) ? `${Number(exp.people)} people` : "";
}

function experienceArtContext(exp = {}) {
  const flow = Array.isArray(exp.flow) ? exp.flow : [];
  return JSON.stringify({
    artVersion: 3,
    name: clip(exp.name, 120),
    location: clip(exp.location, 200),
    destinations: (Array.isArray(exp.destinations) ? exp.destinations : []).slice(0, 8).map(d => clip(d, 60)).filter(Boolean),
    type: clip(exp.type, 80),
    travelers: travelers(exp),
    // The organizer's own description: who is going and what they love ("a mother and three
    // girls, shopping malls...") - the heart of the picture.
    story: clip(exp.story, 900),
    // What they will actually do, from the missions (titles only - they change rarely).
    activities: flow.filter(m => m && m.title && !(m.isCoordination || m.isAttractionsPoll || m.isLocationPoll || m.isDestinationPoll)).slice(0, 12).map(m => clip(m.title, 70)),
  });
}
module.exports = { experienceArtContext };

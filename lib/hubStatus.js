// Each mission's status in the experience hub (components/ExperienceHub.js), from every
// participant's progress - the same rules as live management (Runtime):
//   completed - every participant finished it
//   active    - someone is on it right now
//   partial   - some finished it, nobody is on it now
//   locked    - its day hasn't come yet (missions open day by day)
//   upcoming  - nobody reached it yet
//   draft     - the experience isn't published
import { missionDone, missionActive, isMissionDayLocked } from "./experienceVisuals.js";

export function missionStatuses(experience, flow, participants) {
  const people = participants.filter(p => !p.pending);
  const live = experience.status === "live";
  return flow.map((m, i) => {
    const done = people.filter(p => missionDone(p, m, i)).length;
    const here = people.filter(p => missionActive(p, m, flow));
    let status = "upcoming";
    if (!live) status = "draft";
    else if (people.length && done === people.length) status = "completed";
    else if (here.length) status = "active";
    else if (done) status = "partial";
    else if (experience.startDate && isMissionDayLocked(experience.startDate, m)) status = "locked";
    return { status, done, now: here.length, here, total: people.length };
  });
}


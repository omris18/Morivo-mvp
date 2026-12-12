// lib/hubStatus.js: the mission statuses the experience hub shows must match the participants'
// real progress.
import assert from "node:assert/strict";
import { missionStatuses } from "../lib/hubStatus.js";
const flow = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }, { id: "d", title: "D", day: 30 }];
const live = { status: "live", startDate: new Date().toISOString().slice(0, 10) };
const p = (id, done, current) => ({ id, name: id, completedMissionIds: done, currentMissionIndex: current, progressVersion: 2 });
const people = [p("maya", ["a", "b"], 2), p("noa", ["a"], 1), p("adam", ["a"], 1), { id: "inv", name: "Invited", pending: true, completedMissionIds: [], currentMissionIndex: 0 }];
const s = missionStatuses(live, flow, people);
// Everyone (joined) finished A; pending invitations don't count.
assert.deepEqual([s[0].status, s[0].done, s[0].total], ["completed", 3, 3]);
// Noa and Adam are on B now, Maya finished it: active, with who is there.
assert.deepEqual([s[1].status, s[1].done, s[1].now], ["active", 1, 2]);
assert.deepEqual(s[1].here.map(x => x.id).sort(), ["adam", "noa"]);
// Maya is on C.
assert.equal(s[2].status, "active");
// D opens on day 30: locked until then.
assert.equal(s[3].status, "locked");
// Finished by some, nobody on it now (Noa skipped it and moved on): in progress.
const partial = missionStatuses(live, flow, [p("maya", ["a", "b"], 2), { ...p("noa", ["a"], 2), skippedMissionIds: ["b"] }]);
assert.equal(partial[1].status, "partial");
// Not published: every mission is a draft; no participants: up next.
assert.ok(missionStatuses({ status: "draft" }, flow, people).every(x => x.status === "draft"));
assert.equal(missionStatuses({ status: "live" }, flow, [])[0].status, "upcoming");
console.log("hubStatus: completed / active / in progress / locked / up next / draft follow the participants' progress");

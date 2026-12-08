// Day trips are recognized in every language (lib/tripTypes.js) - they get no rooms or hotels.
import assert from "node:assert/strict";
import { TYPE_OPTIONS, isDayTripType, isMultiDayTripType } from "../lib/tripTypes.js";
for (const [lang, options] of Object.entries(TYPE_OPTIONS)) {
  assert.equal(isDayTripType(options[1]), true, `${lang} day trip`);
  assert.equal(isDayTripType(options[0]), false, `${lang} multi-day trip`);
  assert.equal(isDayTripType(options[2]), false, `${lang} birthday`);
  // Flights and hotels: multi-day family trips only.
  assert.equal(isMultiDayTripType(options[0]), true, `${lang} multi-day trip`);
  for (const other of options.slice(1)) assert.equal(isMultiDayTripType(other), false, `${lang} ${other}`);
}
assert.equal(isDayTripType(""), false);
assert.equal(isDayTripType(undefined), false);
console.log("tripTypes: day trips recognized in every language");

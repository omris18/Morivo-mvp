const assert=require('node:assert/strict');
const car=require('../functions/carRental');
const trip={startDate:'2027-03-01',endDate:'2027-03-10',place:'Phuket'};
// Dates default to the trip, stay inside it, and the return is never before the pickup.
assert.deepEqual(car.normalizeCarRequest({luggage:'3',transmission:'automatic',size:'suv'},trip),{luggage:3,transmission:'automatic',size:'suv',pickupDate:'2027-03-01',returnDate:'2027-03-10',pickupPlace:'Phuket'});
const r=car.normalizeCarRequest({pickupDate:'2027-02-20',returnDate:'2027-03-20',transmission:'x',size:'tank',luggage:99,pickupPlace:'Phuket Airport'},trip);
assert.equal(r.pickupDate,'2027-03-01');assert.equal(r.returnDate,'2027-03-10');assert.equal(r.transmission,'any');assert.equal(r.size,'family');assert.equal(r.luggage,12);
assert.equal(car.normalizeCarRequest({pickupDate:'2027-03-08',returnDate:'2027-03-05'},trip).returnDate,'2027-03-08');
assert.equal(car.normalizeCarRequest(null,trip),null);
assert.equal(car.carSearchUrl(r),'https://www.kayak.com/cars/Phuket%20Airport/2027-03-01/2027-03-10');
assert.equal(car.carSearchUrl({}),null);
assert.match(car.carPrompt(r,{prompt:'family trip',people:5}),/Phuket Airport.*2027-03-01 to 2027-03-10.*a family car.*seats for 5 people/s);
assert.match(car.carPrompt({...r,size:'van',transmission:'manual',luggage:1},{}),/van or minivan.*manual transmission.*1 large suitcase[^s]/);
const opts=car.cleanCarOptions([{name:'SUV - Toyota Fortuner or similar',company:'Hertz',why:'Room for all'},{name:''}],r);
assert.equal(opts.length,1);assert.equal(opts[0].url,car.carSearchUrl(r));
const m=car.carMission(opts[0],r,'he');
assert.equal(m.isCar,true);assert.equal(m.organizerDecides,true);assert.match(m.text,/Hertz/);assert.match(m.text,/איסוף: Phuket Airport, 2027-03-01 · החזרה: 2027-03-10/);assert.match(m.text,/kayak\.com\/cars/);
assert.equal(car.carMission(null,r,'he'),null);
console.log('carRental: preferences cleaned, dates kept inside the trip, search link with place and dates, AI prompt, mission');

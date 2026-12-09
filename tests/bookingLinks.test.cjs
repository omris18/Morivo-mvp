const assert=require('node:assert/strict');
const {bookingUrl}=require('../functions/bookingLinks');
const {familyBookingUrl}=require('../functions/families');
const a={id:'a',adults:2,children:1,childrenAges:[7],rooms:1};
const b={id:'b',adults:4,children:4,childrenAges:[2,5,8,10],rooms:2};
const exp={location:'Athens',startDate:'2026-12-06',endDate:'2026-12-10',families:[a,b]};
const stale='https://www.booking.com/hotel/gr/example.html?checkin=2025-01-01&checkout=2025-01-02&checkin_year=2025&group_adults=9&group_children=2&no_rooms=3&age=3&age=4&room1=A,A&aid=123#availability';
for(const family of [a,b]){
 const u=new URL(bookingUrl(stale,exp,family.id));
 assert.equal(u.pathname,'/hotel/gr/example.html');assert.equal(u.searchParams.get('aid'),'123');
 assert.equal(u.searchParams.get('checkin'),exp.startDate);assert.equal(u.searchParams.get('checkout'),exp.endDate);
 assert.equal(u.searchParams.get('group_adults'),String(family.adults));assert.equal(u.searchParams.get('group_children'),String(family.children));assert.equal(u.searchParams.get('no_rooms'),String(family.rooms));assert.deepEqual(u.searchParams.getAll('age'),family.childrenAges.map(String));assert.equal(u.searchParams.has('room1'),false);assert.equal(u.searchParams.has('checkin_year'),false);
}
const missing=new URL(bookingUrl('https://www.booking.com/',exp,'a'));assert.equal(missing.pathname,'/searchresults.html');assert.equal(missing.searchParams.get('ss'),'Athens');assert.equal(missing.searchParams.get('checkin'),exp.startDate);
const updated=new URL(bookingUrl(stale,{...exp,startDate:'2027-01-10',endDate:'2027-01-15'},'a'));assert.equal(updated.searchParams.get('checkin'),'2027-01-10');
const familyLink=familyBookingUrl(a,'The Stanley, Athens','2025-01-01','2025-01-03');const owner=new URL(bookingUrl(familyLink,exp));assert.equal(owner.searchParams.get('group_adults'),'2');assert.equal(owner.searchParams.has('morivo_family'),false);assert.equal(owner.searchParams.get('ss'),'The Stanley, Athens');
const legacy=new URL(bookingUrl(familyLink.replace('&morivo_family=a',''),exp));assert.equal(legacy.searchParams.get('group_children'),'1');
const noChildren=new URL(bookingUrl(stale,{startDate:exp.startDate,endDate:exp.endDate,adultsCount:2,childrenCount:0}));assert.deepEqual(noChildren.searchParams.getAll('age'),[]);
const semicolon=new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=Athens;checkin=2020-01-01;checkout=2020-01-03',exp,'a'));assert.equal(semicolon.searchParams.get('ss'),'Athens');assert.equal(semicolon.searchParams.get('checkin'),exp.startDate);
assert.equal(bookingUrl('https://example.com/?date=old',exp,'a'),'https://example.com/?date=old');
const html=new URL(bookingUrl('https://www.booking.com/?ss=Athens&amp;checkin=old)',exp,'b'));assert.equal(html.searchParams.get('checkin'),exp.startDate);
console.log('PASS: both families, live date changes, missing/stale dates, hotel preservation, legacy family links, child ages, rooms, HTML/markdown and non-booking links');
// A trip through two destinations: each hotel search uses its own destination's dates.
{
 const ph={startDate:'2027-03-01',endDate:'2027-03-11',destinations:['Palawan','Cebu'],families:[a],flow:[
  {id:'h1-hotel',isHotel:true,destination:'Palawan',hotel:'El Nido Resort'},...[1,2,3,4,5,6].map(d=>({id:'p'+d,destination:'Palawan',day:d})),...[7,8,9,10].map(d=>({id:'c'+d,destination:'Cebu',day:d}))]};
 const dates=u=>[u.searchParams.get('checkin'),u.searchParams.get('checkout')];
 const tagged=new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=Some+Cebu+Hotel&morivo_dest=Cebu',ph));
 assert.deepEqual(dates(tagged),['2027-03-07','2027-03-11']);assert.equal(tagged.searchParams.has('morivo_dest'),false);assert.equal(tagged.searchParams.get('group_adults'),'2');
 assert.deepEqual(dates(new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=Hotel+X',ph,null,'Palawan'))),['2027-03-01','2027-03-07']);
 assert.deepEqual(dates(new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=El+Nido+Resort',ph))),['2027-03-01','2027-03-07']);
 // The organizer moves a night: the links follow.
 assert.deepEqual(dates(new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=x&morivo_dest=Cebu',{...ph,destinationNights:{Palawan:7}}))),['2027-03-08','2027-03-11']);
 // Unknown destination -> whole trip, as before.
 assert.deepEqual(dates(new URL(bookingUrl('https://www.booking.com/searchresults.html?ss=x',ph))),['2027-03-01','2027-03-11']);
 console.log('PASS: per-destination dates from the tag, the caller, the hotel name; organizer nights; fallback to the whole trip');
}

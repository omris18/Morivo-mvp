const assert=require('node:assert/strict');
const {staysOf,stayForMission,stayNavUrl,attachStays,isHotelMission}=require('../functions/stays');
// A two-destination trip: Phuket hotel picked in planning, Bangkok decided after a vote.
const exp={flow:[
 {id:'story-1-hotel-a',type:'story',organizerDecides:true,destination:'Phuket',hotel:'Kata Beach Resort'},
 {id:'m1',type:'photo',destination:'Phuket'},
 {id:'story-2-locationpoll-b',type:'story',isLocationPoll:true,destination:'Bangkok',options:[{id:'loc-0',name:'Riva Surya'},{id:'loc-1',name:'Siam Kempinski'}]},
 {id:'m2',type:'note',destination:'Bangkok'},
 {id:'attr',type:'story',isLocationPoll:true,isAttractionsPoll:true,destination:'Bangkok',options:[{id:'loc-0',name:'Wat Pho'}]},
 {id:'m3',type:'note',destination:'Bangkok',hotel:'My own hotel'},
],locationDecisions:{'story-2-locationpoll-b':['loc-1'],attr:['loc-0']}};
assert.ok(isHotelMission(exp.flow[0])&&isHotelMission(exp.flow[2])&&!isHotelMission(exp.flow[4])&&!isHotelMission(exp.flow[1]));
assert.deepEqual(staysOf(exp),[{destination:'Phuket',name:'Kata Beach Resort'},{destination:'Bangkok',name:'Siam Kempinski'}]);
assert.equal(stayForMission(exp,exp.flow[1]).name,'Kata Beach Resort');
assert.equal(stayForMission(exp,exp.flow[3]).name,'Siam Kempinski','switches with the destination');
assert.equal(stayForMission(exp,exp.flow[5]).name,'My own hotel','a hotel set on the mission wins');
assert.equal(stayForMission({flow:[{id:'x-hotel-1',hotel:'Only One',destination:'Eilat'}]},{id:'q'}).name,'Only One','single-hotel trip');
assert.equal(stayForMission({flow:[]},{id:'q'}),null);
assert.equal(stayNavUrl({name:'Kata Beach Resort',destination:'Phuket'}),'https://www.google.com/maps/dir/?api=1&destination=Kata%20Beach%20Resort%2C%20Phuket');
const built=attachStays([{id:'a',destination:'Phuket'},{id:'b',destination:'bangkok '},{id:'c',destination:'Phuket',hotel:'Kept'},{id:'h-hotel-1',destination:'Phuket'}],
 [{destination:'Phuket',hotel:{name:'Kata'}},{destination:'Bangkok',hotel:{name:'Riva'}},{destination:'X',hotel:{poll:true}}]);
assert.equal(built[0].hotel,'Kata');assert.equal(built[0].hotelAuto,true);assert.equal(built[1].hotel,'Riva');assert.equal(built[2].hotel,'Kept');assert.equal(built[3].hotel,undefined);
// An automatically attached hotel follows a later organizer decision for that destination.
assert.equal(stayForMission(exp,{id:'z',destination:'Bangkok',hotel:'Riva Surya',hotelAuto:true}).name,'Siam Kempinski');
console.log('stays: hotel per destination, vote decisions, per-mission override, navigation link, attached when built');
// Dates of the stay in each destination.
{
 const {destinationStays,stayForSearch}=require('../functions/stays');
 const base={startDate:'2027-03-01',endDate:'2027-03-11',destinations:['Palawan','Cebu'],flow:[
  {id:'h1-hotel-a',isHotel:true,destination:'Palawan',hotel:'El Nido Resort'},
  ...[1,2,3,4,5,6].map(d=>({id:'p'+d,destination:'Palawan',day:d})),...[7,8,9,10].map(d=>({id:'c'+d,destination:'Cebu',day:d}))]};
 let s=destinationStays(base);
 assert.deepEqual(s.map(x=>[x.destination,x.nights,x.checkin,x.checkout,x.hotel]),[['Palawan',6,'2027-03-01','2027-03-07','El Nido Resort'],['Cebu',4,'2027-03-07','2027-03-11',null]]);
 // The organizer changes the nights: the other destination gets the rest.
 s=destinationStays({...base,destinationNights:{Palawan:3}});
 assert.deepEqual(s.map(x=>[x.nights,x.checkin,x.checkout]),[[3,'2027-03-01','2027-03-04'],[7,'2027-03-04','2027-03-11']]);
 // Without day info the nights are split evenly; one destination = no per-destination dates.
 assert.deepEqual(destinationStays({...base,flow:[]}).map(x=>x.nights),[5,5]);
 assert.equal(stayForSearch({...base,destinations:['Palawan']},{destination:'Palawan'}),null);
 // A link is matched by its destination, its tag, or the hotel name in the search.
 assert.equal(stayForSearch(base,{destination:'cebu'}).checkin,'2027-03-07');
 assert.equal(stayForSearch(base,{search:'El Nido Resort'}).destination,'Palawan');
 assert.equal(stayForSearch(base,{search:'somewhere else'}),null);
 assert.deepEqual(destinationStays({...base,startDate:''}),[]);
 console.log('stays: dates of each destination from the plan, organizer nights, matching search links');
}

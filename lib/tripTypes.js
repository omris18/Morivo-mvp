// The experience types the creator offers, per language. The first two are family trips: a
// multi-day trip (dates, hotels, several families with rooms) and a day trip (one day, just who's
// coming - no rooms, no hotels).
export const TYPE_OPTIONS={
 en:["Family Trip","Family Day Trip","Birthday","Team Building","School","Museum"],
 he:["טיול משפחתי","טיול משפחתי חד יומי","יום הולדת","גיבוש צוות","בית ספר","מוזיאון"],
 de:["Familienreise","Familientagesausflug","Geburtstag","Teambuilding","Schule","Museum"],
 pl:["Podróż rodzinna","Rodzinna wycieczka jednodniowa","Urodziny","Budowanie zespołu","Szkoła","Muzeum"],
 el:["Οικογενειακό ταξίδι","Μονοήμερη οικογενειακή εκδρομή","Γενέθλια","Ομαδική συνεργασία","Σχολείο","Μουσείο"],
 hu:["Családi utazás","Egynapos családi kirándulás","Születésnap","Csapatépítés","Iskola","Múzeum"],
 ja:["家族旅行","家族日帰り旅行","誕生日","チームビルディング","学校","博物館"],
 it:["Viaggio in famiglia","Gita di un giorno in famiglia","Compleanno","Team building","Scuola","Museo"],
 th:["ทริปครอบครัว","ทริปครอบครัวแบบไปเช้าเย็นกลับ","วันเกิด","กิจกรรมสร้างทีม","โรงเรียน","พิพิธภัณฑ์"]
};

// A one-day family trip, in any language.
export function isDayTripType(type) {
  return Object.values(TYPE_OPTIONS).some(options => options[1] === type);
}

// A multi-day family trip, in any language - the only kind with flights and hotels.
export function isMultiDayTripType(type) {
  return Object.values(TYPE_OPTIONS).some(options => options[0] === type);
}

import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../lib/memoryLayout.js',import.meta.url),'utf8');
const {planBook,spreadsOf,paginateAlbum,photoLayout,randomSource,storyPages,sectionsOf,clothFor,CLOTHS}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

// Long written memories are split without losing a character; media is never lost or reordered.
const text='זיכרון '.repeat(900),photos=Array.from({length:13},(_,i)=>({id:`p${i}`}));
const split=paginateAlbum([{key:'c',photos,quotes:[{id:'q',text}]}]);
assert.deepEqual(split.flatMap(p=>p.photos),photos);
assert.equal(split.flatMap(p=>p.quotes).map(q=>q.text).join('').replace(/\s/g,''),text.replace(/\s/g,''));
assert.ok(split.every(p=>p.quotes.length<=2&&p.photos.length<=4));
const unbroken='א'.repeat(1200);assert.equal(paginateAlbum([{key:'c',quotes:[{id:'q',text:unbroken}]}]).flatMap(p=>p.quotes).map(q=>q.text).join(''),unbroken);
assert.deepEqual(paginateAlbum([]),[]);

// A realistic trip: three destinations, photos of both orientations, words, a puzzle, a story.
const ratios={};
const mk=(id,day,destination,n,q,portrait=[])=>({key:id,index:Number(id.slice(1)),mission:{id,title:`Mission ${id}`,day,destination},
 photos:Array.from({length:n},(_,i)=>{const pid=`${id}-${i}`;ratios[pid]=portrait.includes(i)?0.75:1.5;return {id:pid,downloadURL:`/${pid}.jpg`,contentType:'image/jpeg'}}),
 quotes:Array.from({length:q},(_,i)=>({id:`${id}-q${i}`,text:i?'A longer memory that goes on for a while about the day we had together.':'Short.'}))});
const chapters=[mk('m1',1,'Athens',0,0),mk('m2',1,'Athens',3,0,[1]),mk('m3',2,'Athens',0,1),mk('m4',3,'Naxos',4,0,[0]),mk('m5',4,'Naxos',0,2),mk('m6',5,'Naxos',2,1,[0,1]),mk('m7',6,'Santorini',1,0,[0]),mk('m8',7,'Santorini',1,2)];
const story='First paragraph.\n\n'+'Second paragraph that is fairly long. '.repeat(40)+'\n\nThird.';
const book=planBook({chapters,seed:'a',ratios,story,puzzle:true});

// Same design + same photos = same book; another design = another book.
assert.deepEqual(planBook({chapters,seed:'a',ratios,story,puzzle:true}),book);
assert.notDeepEqual(planBook({chapters,seed:'b',ratios,story,puzzle:true}).map(p=>p.template||p.type),book.map(p=>p.template||p.type));

// Structure of a real book: covers outside, endpapers inside them, title first, closing last.
const types=book.map(p=>p.type);
assert.deepEqual(types.slice(0,3),['cover','endpaper','title']);
assert.deepEqual(types.slice(-3),['colophon','endpaper','back']);
assert.ok(types.includes('story')&&types.includes('contents')&&types.includes('puzzle'));
assert.equal(types.filter(t=>t==='opener').length,3,'one opener per destination');
assert.equal((book.length-2)%2,0,'interior pages fill whole spreads');

// Every photo and every written memory appears exactly once, and nothing is invented.
const shownPhotos=book.flatMap(p=>p.photos||[]).map(p=>p.id).sort();
assert.deepEqual(shownPhotos,chapters.flatMap(c=>c.photos).map(p=>p.id).sort());
const shownQuotes=book.flatMap(p=>(p.type==='words'||p.type==='photoWords')?p.chapter.quotes:[]).map(q=>q.id.replace(/-\d+$/,'')).sort();
assert.deepEqual(shownQuotes,chapters.flatMap(c=>c.quotes).map(q=>q.id).sort());
// A mission with neither photos nor words is listed on an "along the way" page, not given a page of its own.
assert.ok(book.some(p=>p.type==='along'&&p.items.some(i=>i.mission.id==='m1')));

// Contents points at real pages, in order.
const contents=book.find(p=>p.type==='contents');
assert.deepEqual(contents.entries.map(e=>e.label),['Athens','Naxos','Santorini']);
assert.ok(contents.entries.every(e=>book[e.page].type==='opener'));

// Portrait photos go into tall slots: a 3-photo page with a portrait leads with it.
for(let s=0;s<40;s++){
 const l=photoLayout(randomSource(`t${s}`),chapters[1].photos,ratios);
 if(l.template==='side')assert.equal(l.photos[0].id,'m2-1');
 assert.deepEqual(l.photos.map(p=>p.id).sort(),chapters[1].photos.map(p=>p.id).sort());
}
assert.equal(photoLayout(randomSource('x'),chapters[6].photos,ratios).template,'framed','a single portrait is never cropped to a wide bleed');
assert.equal(photoLayout(randomSource('x'),chapters[5].photos,ratios).template,'pair');

// Spreads: covers alone, everything else in facing pairs, every page shown once.
const spreads=spreadsOf(book);
assert.deepEqual(spreads[0],[0]);assert.deepEqual(spreads.at(-1),[book.length-1]);
assert.ok(spreads.slice(1,-1).every(s=>s.length===2));
assert.deepEqual(spreads.flat(),book.map((_,i)=>i));

// Short trips: no contents, no openers, still a complete book.
const small=planBook({chapters:[mk('m1',1,'',1,0)],seed:'s',ratios});
assert.ok(!small.some(p=>p.type==='contents'||p.type==='opener'||p.type==='story'));
assert.deepEqual(spreadsOf(small).flat(),small.map((_,i)=>i));
assert.deepEqual(planBook({chapters:[]}).map(p=>p.type),['cover','endpaper','title','colophon','endpaper','back']);

// Stories break between paragraphs only; one-destination trips aren't split into sections.
assert.equal(storyPages(story).flat().join(' ').replace(/\s+/g,' '),story.replace(/\s+/g,' ').trim());
assert.ok(storyPages(story).length>=2);
assert.ok(storyPages(story).every(page=>page.join('').length<=1150),'no story page overflows');
assert.ok(storyPages('word '.repeat(2000)).every(page=>page.join('').length<=1150));
assert.equal(sectionsOf(paginateAlbum([mk('m1',1,'Rome',1,0),mk('m2',2,'Rome',1,0)])).length,1);
assert.ok(CLOTHS.some(c=>c.key===clothFor('a').key));
console.log('Photo book: stable designs, real book structure, every memory once, orientation-aware layouts, contents and spreads');

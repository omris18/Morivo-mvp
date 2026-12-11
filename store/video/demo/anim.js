// Renders the two animated parts frame by frame: the memory book (page turns) and the closing logo.
const { chromium } = require('playwright'); const fs = require('fs');
const F = '/tmp/claude-0/s/085109633667/scratchpad/vid/build/node_modules/@fontsource/heebo/files';
const icon = fs.readFileSync('/home/user/Morivo-mvp/public/morivo-icon.svg', 'utf8');
const BG = '#0d0b1f', K = 1.55, ST = '/tmp/claude-0/s/085109633667/scratchpad/demo/stills';
const fonts = `@font-face{font-family:H;font-weight:500;src:url(file://${F}/heebo-hebrew-500-normal.woff2)}@font-face{font-family:H;font-weight:700;src:url(file://${F}/heebo-hebrew-700-normal.woff2)}@font-face{font-family:L;font-weight:500;src:url(file://${F}/heebo-latin-500-normal.woff2)}@font-face{font-family:L;font-weight:700;src:url(file://${F}/heebo-latin-700-normal.woff2)}
*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;overflow:hidden;font-family:L,H;color:#fff;direction:rtl;position:relative;background:${BG}}`;
const book = `<meta charset=utf-8><style>${fonts}
.cap{position:absolute;left:0;right:0;bottom:110px;text-align:center;font-size:46px;font-weight:700;display:flex;gap:22px;justify-content:center;align-items:center}
.n{display:inline-flex;width:58px;height:58px;border-radius:50%;background:#7c5cff;align-items:center;justify-content:center;font-size:30px}
#glow{position:absolute;left:260px;top:60px;width:1400px;height:830px;background:radial-gradient(ellipse at center,rgba(124,92,255,.28),transparent 65%)}
#zoom{position:absolute;left:${960-651}px;top:150px;width:1302px;height:651px;perspective:2600px;direction:ltr}
.half{position:absolute;top:0;width:651px;height:651px;background-size:${960*K}px ${453*K}px;background-repeat:no-repeat;backface-visibility:hidden}
.L{left:0;border-radius:6px 0 0 6px}.R{left:651px;border-radius:0 6px 6px 0}
#shadow{position:absolute;left:20px;right:20px;bottom:-26px;height:40px;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),transparent 70%)}
#leaf .shade{position:absolute;inset:0;background:#000}
#cover{position:absolute;left:325.5px;top:0;width:651px;height:651px;background-size:${960*K}px ${453*K}px;background-position:${-270*K}px ${-11*K}px;border-radius:6px;box-shadow:0 30px 60px rgba(0,0,0,.5)}
</style><div id=glow></div><div id=zoom><div id=shadow></div><div id=bl class="half L"></div><div id=br class="half R"></div><div id=leaf class="half"><div class=shade></div></div><div id=cover style="background-image:url(file://${ST}/org-09-book-00.png)"></div></div>
<div class=cap><span class=n>11</span><span>ובסוף היום: ספר זיכרון מוכן</span></div>
<script>
const SP=['01','03','04','05','06'], url=n=>'url(file://${ST}/org-09-book-'+n+'.png)';
const posL='${-60*K}px ${-11*K}px', posR='${-480*K}px ${-11*K}px';
const set=(el,n,right)=>{el.style.backgroundImage=url(n);el.style.backgroundPosition=right?posR:posL};
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, cl=x=>Math.max(0,Math.min(1,x));
const HOLD=[1.0,1.3,1.3,1.3,1.5], FLIP=.8, T0=1.3, OPEN=.6;
window.DUR=T0+OPEN+HOLD.reduce((a,b)=>a+b)+FLIP*4;
window.setT=t=>{
  const zoom=document.getElementById('zoom'),cover=document.getElementById('cover'),bl=document.getElementById('bl'),br=document.getElementById('br'),leaf=document.getElementById('leaf'),shade=leaf.firstChild;
  zoom.style.transform='scale('+(1+0.035*t/DUR)+')';
  const o=ease(cl((t-T0)/OPEN)), inn=ease(cl(t/.45));
  cover.style.opacity=(1-o)*inn; cover.style.transform='translateX('+(o*325)+'px) scale('+(0.9+0.1*inn)+')';
  bl.style.opacity=br.style.opacity=o; document.getElementById('shadow').style.opacity=Math.max(o,inn*.6);
  let u=t-T0-OPEN, i=0, p=0;
  for(;i<SP.length;i++){ if(u<HOLD[i]){p=0;break} u-=HOLD[i]; if(i==SP.length-1){p=0;break} if(u<FLIP){p=ease(u/FLIP);break} u-=FLIP; }
  i=Math.min(i,SP.length-1);
  if(p<=0||i>=SP.length-1){ set(bl,SP[i],0); set(br,SP[i],1); leaf.style.display='none'; return; }
  // Hebrew book: the left page turns over to the right.
  set(bl,SP[i+1],0); set(br,SP[i],1); leaf.style.display='block';
  if(p<.5){ const a=p*180; leaf.style.left='0px'; leaf.style.transformOrigin='100% 50%'; set(leaf,SP[i],0); leaf.style.transform='rotateY('+a+'deg)'; shade.style.opacity=.26*Math.sin(a*Math.PI/180); }
  else { const a=(1-p)*180; leaf.style.left='651px'; leaf.style.transformOrigin='0% 50%'; set(leaf,SP[i+1],1); leaf.style.transform='rotateY('+(-a)+'deg)'; shade.style.opacity=.26*Math.sin(a*Math.PI/180); }
};
</script>`;
const outro = `<meta charset=utf-8><style>${fonts}
#bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#3a2a8c,${BG} 68%)}
.b{position:absolute;border-radius:50%;border:2px solid rgba(190,175,255,.35);background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.28),rgba(150,130,255,.06) 55%,transparent 70%)}
.ring{position:absolute;left:960px;top:400px;border-radius:50%;border:3px solid rgba(170,150,255,.8);transform:translate(-50%,-50%)}
.d{position:absolute;width:16px;height:16px;border-radius:50%;background:#b9a8ff}
#logo{position:absolute;left:960px;top:400px;width:0;height:0}
#logo .ic{position:absolute;left:-105px;top:-105px;width:210px;height:210px;filter:drop-shadow(0 18px 50px rgba(124,92,255,.8))}
#logo svg{width:210px;height:210px}
#bub{position:absolute;left:-170px;top:-170px;width:340px;height:340px;border-radius:50%;border:3px solid rgba(220,210,255,.6);background:radial-gradient(circle at 30% 26%,rgba(255,255,255,.45),rgba(160,140,255,.10) 50%,rgba(160,140,255,.03) 70%)}
#w{position:absolute;left:0;right:0;top:545px;text-align:center;direction:ltr;font-size:150px;font-weight:700;letter-spacing:-2px}
#w span{display:inline-block}
#tag{position:absolute;left:0;right:0;top:760px;text-align:center;font-size:58px;font-weight:500;color:#d9d1ff}
#foot{position:absolute;left:0;right:0;top:900px;text-align:center;font-size:28px;color:#9d95c9}
#flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 37%,rgba(200,185,255,.9),transparent 45%)}
#black{position:absolute;inset:0;background:#000}
</style><div id=bg></div><div id=bubs></div><div id=flash></div><div id=rings></div><div id=drops></div>
<div id=logo><div id=bub></div><div class=ic>${icon}</div></div>
<div id=w>${'Morivo'.split('').map(c=>`<span>${c}</span>`).join('')}</div>
<div id=tag>יוצרים. חווים. זוכרים.</div><div id=foot>כל מה שראיתם נוצר בהדגמה אמיתית של המערכת</div><div id=black></div>
<script>
const cl=x=>Math.max(0,Math.min(1,x)), R=i=>{const x=Math.sin(i*127.1+3.3)*43758.5453;return x-Math.floor(x)};
const bubs=document.getElementById('bubs'),rings=document.getElementById('rings'),drops=document.getElementById('drops');
for(let i=0;i<22;i++){const e=document.createElement('div');e.className='b';bubs.appendChild(e)}
for(let i=0;i<3;i++){const e=document.createElement('div');e.className='ring';rings.appendChild(e)}
for(let i=0;i<16;i++){const e=document.createElement('div');e.className='d';drops.appendChild(e)}
window.DUR=5.2; const T1=.2, POP=1.15;
window.setT=t=>{
  // small bubbles keep rising behind everything
  [...bubs.children].forEach((e,i)=>{const s=26+R(i)*90, sp=140+R(i+50)*260, x=R(i+9)*1920+Math.sin(t*1.5+i)*30, y=1180-((t+R(i+20)*8)*sp)%1400; e.style.width=e.style.height=s+'px'; e.style.left=x+'px'; e.style.top=y+'px'; e.style.opacity=.25+.5*R(i+3)});
  const u=Math.max(0,t-T1);
  // the logo floats up inside a bubble, overshoots the centre and settles
  const y=820*Math.exp(-4.2*u)*Math.cos(7.5*u), x=70*Math.sin(5*u)*Math.exp(-2.6*u);
  const grow=.3+.7*cl(u/.5), w=Math.exp(-4.5*u)*Math.sin(13*u)*.16;
  const logo=document.getElementById('logo'); logo.style.transform='translate('+x+'px,'+y+'px) scale('+(grow*(1+w))+','+(grow*(1-w))+')'; logo.style.opacity=cl(t/.15);
  // the bubble pops
  const p=cl((t-POP)/.28), bub=document.getElementById('bub'); bub.style.transform='scale('+(1+.75*p)+')'; bub.style.opacity=1-p;
  const pp=cl((t-POP)/.9), pe=1-Math.pow(1-pp,3);
  [...drops.children].forEach((e,i)=>{const a=i/16*Math.PI*2+.2, r=170+pe*(260+R(i)*160); e.style.left=(960+Math.cos(a)*r-8)+'px'; e.style.top=(400+Math.sin(a)*r-8+pe*pe*60)+'px'; e.style.opacity=t<POP?0:(1-pp); e.style.transform='scale('+(1.2-pp)+')'});
  [...rings.children].forEach((e,i)=>{const q=cl((t-POP-i*.16)/1.0), qe=1-Math.pow(1-q,3); e.style.width=e.style.height=(340+qe*900)+'px'; e.style.opacity=(t<POP+i*.16)?0:(1-q)*.8});
  document.getElementById('flash').style.opacity=t<POP?0:Math.max(0,.75*(1-(t-POP)/.5));
  const icp=cl((t-POP)/.5); document.querySelector('#logo .ic').style.transform='scale('+(1+.22*Math.exp(-5*(t-POP))*Math.sin(16*(t-POP))*(t>POP?1:0))+')';
  // the name pops in letter by letter, then the line under it
  [...document.querySelectorAll('#w span')].forEach((e,i)=>{const v=t-POP-.25-i*.07; if(v<0){e.style.opacity=0;return} const s=1-Math.exp(-7*v)*Math.cos(12*v); e.style.opacity=cl(v/.12); e.style.transform='translateY('+((1-s)*70)+'px) scale('+(.4+.6*s)+')'});
  const g=cl((t-POP-1.0)/.5), tag=document.getElementById('tag'); tag.style.opacity=g; tag.style.transform='translateY('+((1-g)*24)+'px)';
  document.getElementById('foot').style.opacity=cl((t-POP-1.6)/.5);
  document.getElementById('black').style.opacity=cl((t-(DUR-.4))/.4);
};
</script>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [name, html] of [['book', book], ['outro', outro]]) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    fs.writeFileSync(`${name}.html`, html); fs.rmSync(`f-${name}`, { recursive: true, force: true }); fs.mkdirSync(`f-${name}`);
    await p.goto('file://' + process.cwd() + `/${name}.html`); await p.evaluate(() => document.fonts.ready); await p.evaluate(() => setT(0)); await p.waitForTimeout(600);
    const dur = await p.evaluate(() => DUR), N = Math.round(dur * 30);
    for (let i = 0; i < N; i++) { await p.evaluate(t => setT(t), i / 30); await p.screenshot({ path: `f-${name}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
    console.log(name, dur, N);
  }
  await b.close();
})();

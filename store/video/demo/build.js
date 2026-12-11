const { chromium } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
const F = '/tmp/claude-0/s/085109633667/scratchpad/vid/build/node_modules/@fontsource/heebo/files';
const icon = fs.readFileSync('/home/user/Morivo-mvp/public/morivo-icon.svg', 'utf8');
const BG = '#0d0b1f';
// kind: d=desktop, p=phone, b=book(crop), c=card
const S = [
 { k:'c', dur:2.6, h:'Morivo', s:'מרעיון ליום משפחתי שלא שוכחים' },
 { k:'d', a:4.9, b:6.0, sp:1, n:'1', t:'מתארים את היום במילים שלכם' },
 { k:'z', a:6.0, b:11.9, sp:0.5, hold:2.0, n:'1', t:'מתארים את היום במילים שלכם' },
 { k:'d', a:24, b:28, sp:1.5, n:'2', t:'הבינה המלאכותית מתכננת את המסלול' },
 { k:'d', a:32.3, b:38.7, sp:1.4, n:'2', t:'ומציעה תחנות ומשימות בהתאמה אישית' },
 { k:'d', a:56, b:62.6, sp:1.5, n:'3', t:'עוברים על הכול ומשנים מה שרוצים' },
 { k:'d', a:74.3, b:77.2, sp:1, n:'4', t:'מפרסמים ושולחים קישור למשפחה' },
 { k:'p', a:10.8, b:13.6, sp:1, n:'5', t:'מצטרפים מהטלפון', t2:'בלי להתקין כלום' },
 { k:'p', a:21.2, b:28.4, sp:1.5, n:'6', t:'המסלול של היום', t2:'מחכה על המפה' },
 { k:'p', a:30.8, b:39.4, sp:1.5, n:'7', t:'בכל תחנה משימה', t2:'מצלמים יחד ומעלים' },
 { k:'p', a:53.4, b:57.6, sp:1.4, n:'7', t:'בכל תחנה משימה', t2:'מצלמים יחד ומעלים' },
 { k:'p', a:62.4, b:71.4, sp:1.5, n:'8', t:'או עונים', t2:'במילים שלכם' },
 { k:'p', a:200.8, b:205.8, sp:1.25, n:'9', t:'כל משימה חושפת', t2:'עוד חלק בפאזל המשפחתי' },
 { k:'d', a:290, b:292.7, sp:1, n:'10', t:'המארגן רואה הכול בזמן אמת' },
 { k:'a', f:'a-book.mp4' },
 { k:'a', f:'a-outro.mp4' },
];
const css = `@font-face{font-family:H;font-weight:500;src:url(file://${F}/heebo-hebrew-500-normal.woff2)}@font-face{font-family:H;font-weight:700;src:url(file://${F}/heebo-hebrew-700-normal.woff2)}@font-face{font-family:L;font-weight:500;src:url(file://${F}/heebo-latin-500-normal.woff2)}@font-face{font-family:L;font-weight:700;src:url(file://${F}/heebo-latin-700-normal.woff2)}
*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;overflow:hidden;font-family:L,H;color:#fff;direction:rtl;position:relative}
.hole{position:absolute;box-shadow:0 0 0 4000px ${BG};}.ring{position:absolute;border:2px solid rgba(160,140,255,.45)}
.cap{position:absolute;left:0;right:0;bottom:34px;text-align:center;font-size:46px;font-weight:700;display:flex;gap:22px;justify-content:center;align-items:center}
.n{display:inline-flex;width:58px;height:58px;border-radius:50%;background:#7c5cff;align-items:center;justify-content:center;font-size:30px;flex:none}
.side{position:absolute;right:150px;top:0;bottom:0;width:900px;display:flex;flex-direction:column;justify-content:center;gap:18px}
.side h1{font-size:78px;line-height:1.15;font-weight:700}.side h2{font-size:54px;font-weight:500;color:#c9bfff}
.card{position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,#2a1f66,${BG} 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}
.card svg{width:150px;height:150px}.card h1{font-size:120px;font-weight:700;direction:ltr}.card h2{font-size:52px;font-weight:500;color:#d6ceff}.card p{font-size:28px;color:#9d95c9;margin-top:30px}`;
const html = s => {
  if (s.k==='c') return `<div class="card">${icon}<h1>${s.h}</h1><h2>${s.s}</h2>${s.f?`<p>${s.f}</p>`:''}</div>`;
  const cap = `<div class="cap"><span class="n">${s.n}</span><span>${s.t}</span></div>`;
  if (s.k==='d'||s.k==='z') return `<div class="hole" style="left:288px;top:40px;width:1344px;height:840px;border-radius:18px"></div><div class="ring" style="left:286px;top:38px;width:1348px;height:844px;border-radius:20px"></div>${cap.replace('bottom:34px','')}`.replace('class="cap"','class="cap" style="bottom:70px"');
  if (s.k==='b'||s.k==='i') return `<div class="hole" style="left:210px;top:130px;width:1500px;height:690px;border-radius:14px"></div>`+cap.replace('class="cap"','class="cap" style="bottom:110px"');
  return `<div class="hole" style="left:260px;top:50px;width:453px;height:980px;border-radius:46px"></div><div class="ring" style="left:254px;top:44px;width:465px;height:992px;border-radius:52px;border:6px solid #2b2550"></div><div class="side"><span class="n">${s.n}</span><h1>${s.t}</h1><h2>${s.t2}</h2></div>`;
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const list = [];
  for (let i = 0; i < S.length; i++) { const s = S[i];
    if (s.k==='a') { list.push(`file '${s.f}'`); continue; }
    fs.writeFileSync('o.html', `<meta charset=utf-8><style>${css}</style>${html(s)}`); await p.goto('file://' + process.cwd() + '/o.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: `o${i}.png`, omitBackground: true });
    const enc = '-r 30 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -an';
    let cmd;
    if (s.k==='c') cmd = `ffmpeg -v error -y -loop 1 -t ${s.dur} -i o${i}.png -vf "fade=in:0:10,fade=out:st=${s.dur-0.35}:d=0.35" ${enc} s${i}.mp4`;
    else if (s.k==='i') cmd = `ffmpeg -v error -y -loop 1 -t ${s.dur} -i ${s.img} -i o${i}.png -filter_complex "[0]scale=1500:690:force_original_aspect_ratio=decrease:flags=lanczos,pad=1500:690:-1:-1:color=${BG},pad=1920:1080:210:130:color=${BG}[v];[v][1]overlay,fade=in:0:6" -t ${s.dur} ${enc} s${i}.mp4`;
    else {
      const src = s.k==='p' ? '../participant.webm' : '../organizer.webm';
      const geo = s.k==='z' ? 'crop=608:380:455:192,scale=1344:840:flags=lanczos,pad=1920:1080:288:40' : s.k==='d' ? 'scale=1344:840:flags=lanczos,pad=1920:1080:288:40' : s.k==='b' ? 'crop=1000:460:40:340,scale=1500:690:flags=lanczos,pad=1920:1080:210:130' : 'scale=453:980:flags=lanczos,pad=1920:1080:260:50';
      const d = (s.b - s.a) / s.sp + (s.hold||0); const hold = s.hold ? `,tpad=stop_mode=clone:stop_duration=${s.hold}` : '';
      cmd = `ffmpeg -v error -y -i ${src} -i o${i}.png -filter_complex "[0]trim=start=${s.a}:end=${s.b},setpts=(PTS-STARTPTS)/${s.sp},fps=30,${geo}:color=${BG}${hold}[v];[v][1]overlay,fade=in:0:6,fade=out:st=${(d-0.2).toFixed(2)}:d=0.2" -t ${d.toFixed(2)} ${enc} s${i}.mp4`;
    }
    execSync(cmd, { stdio: 'inherit' }); list.push(`file 's${i}.mp4'`);
  }
  await b.close(); fs.writeFileSync('list.txt', list.join('\n'));
  execSync(`ffmpeg -v error -y -f concat -safe 0 -i list.txt -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart ../morivo-demo-he.mp4`, { stdio: 'inherit' });
})();

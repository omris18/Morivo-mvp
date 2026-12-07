export const missionLabels={he:{photo:"צילום",video:"סרטון",map:"נקודת הגעה",quiz:"חידון בחירה",puzzle:"חידה",note:"שאלה פתוחה",reward:"פרס",story:"סיפור והנחיה",branch:"בחירת מסלול"},en:{photo:"Photo",video:"Video",map:"Checkpoint",quiz:"Multiple choice",puzzle:"Riddle",note:"Open question",reward:"Reward",story:"Story & instructions",branch:"Choose a path"}};
export function guidanceState(experience={}){
  const selected=!!experience.id;
  const hasMissions=selected&&Array.isArray(experience.flow)&&experience.flow.length>0;
  const published=selected&&experience.status==="live"&&!!experience.joinCode;
  return {selected,hasMissions,published,paused:!!experience.paused,needsSelection:!selected};
}
// `tr` picks the text for the language: he/en are built in, every other language comes from the
// caller passing lib/i18n's tx (kept as a parameter so this file has no imports of its own).
// The one-line "what to do" shown in bold at the top of every mission for participants, so even a
// short or story-like mission says plainly what is expected (photo, video, answer, game...).
export function missionAction(mission={},lang="en",tr=(l,h,e)=>l==="he"?h:e){
 if(mission.organizerDecides)return tr(lang,"🗳️ בחרו את האפשרות שאתם מעדיפים","🗳️ Pick the option you prefer");
 const actions={
  photo:["📸 צלמו תמונה והעלו אותה","📸 Take a photo and upload it"],
  video:["🎬 צלמו סרטון קצר והעלו אותו","🎬 Record a short video and upload it"],
  quiz:["✅ בחרו את התשובה הנכונה","✅ Pick the right answer"],
  puzzle:["🧩 פתרו את החידה והקלידו את התשובה","🧩 Solve the riddle and type the answer"],
  note:["✍️ כתבו תשובה קצרה במילים שלכם","✍️ Write a short answer in your own words"],
  branch:["🧭 בחרו את הדרך שלכם","🧭 Choose your path"],
  map:["📍 הגיעו למקום ואשרו שהגעתם","📍 Get to the place and check in"],
  story:["🎲 עשו יחד את מה שכתוב כאן, ואז לחצו על השלמה","🎲 Do together what it says here, then tap complete"],
  reward:["🎉 זמן לחגוג! לחצו על השלמה","🎉 Time to celebrate! Tap complete"],
 };
 const a=actions[mission.type]||actions.story;
 return tr(lang,a[0],a[1]);
}
export function participantHint(mission={},lang="en",tr=(l,h,e)=>l==="he"?h:e){
 if(mission.type==="branch"&&mission.organizerDecides)return tr(lang,"מחכים לבחירת המארגן. המסלול ימשיך אוטומטית אחרי ההחלטה.","Wait for the organizer's choice. Your journey continues automatically after the decision.");
 if(mission.type==="story"&&mission.organizerDecides)return tr(lang,"לחצו על האפשרות המועדפת עליכם או הציעו הצעה משלכם. ההצבעה נשמרת, והמארגן יחליט מתי ממשיכים.","Tap your preferred option or suggest your own. Your vote is saved; the organizer makes the final choice.");
 const hints={
  photo:["בחרו תמונה או צלמו, ואז לחצו על השלמה כדי להעלות אותה ולהמשיך.","Choose or take a photo, then complete the task to upload it and continue."],
  video:["בחרו או צלמו סרטון, ואז לחצו על השלמה. המתינו לסיום ההעלאה.","Choose or record a video, then complete the task. Wait for the upload to finish."],
  quiz:["לחצו על התשובה שבחרתם — היא נבדקת מיד. תשובה נכונה מעבירה לתחנה הבאה; טעות מאפשרת ניסיון נוסף ומפחיתה ניקוד.","Tap an answer to check it immediately. A correct answer moves you on; a wrong answer allows another try with fewer points."],
  puzzle:["כתבו את הפתרון לחידה ולחצו על השלמה כדי לבדוק אותו.","Enter the riddle's solution and complete the task to check it."],
  note:["כתבו במילים שלכם ולחצו על השלמה. זו תשובה אישית, ואין פתרון יחיד שצריך לנחש.","Write in your own words, then complete the task. There is no single correct personal answer."],
  branch:["לחצו על המסלול הרצוי — הבחירה מעבירה אתכם לתחנה המתאימה.","Choose a path to move to its next stop."],
  story:["קראו את ההנחיה, וכשתסיימו לחצו על השלמה כדי להמשיך.","Read the instructions, then complete the task when you are ready to continue."],
  reward:["זה הרגע לחגוג! לחצו על השלמה כדי להתקדם במסע.","Enjoy this moment! Complete the task to continue your journey."],
 };
 if(mission.type==="map")return mission.qrCode?tr(lang,"סרקו את קוד התחנה. אם קיימת גם בדיקת מיקום, אפשר להשתמש באחת הדרכים, ואז ללחוץ על השלמה.","Scan the stop's code. If a location check is also available, either method works; then complete the task."):Number.isFinite(mission.lat)&&Number.isFinite(mission.lng)?tr(lang,"הגיעו לנקודה ולחצו על בדיקת המיקום. אחרי אישור ההגעה תוכלו להשלים.","Reach the stop and check your location. Once confirmed, complete the task."):tr(lang,"הגיעו למקום המתואר בהנחיה, ואז לחצו על השלמה.","Reach the place in the instructions, then complete the task.");
 const hint=hints[mission.type]||hints.story;
 return tr(lang,hint[0],hint[1]);
}

// Text of the marketing website (app/site). Hebrew and English; the site follows the language
// chosen in the app (morivo_lang) and has its own switch. Links marked `soon` are shown but not
// active yet (videos, sample books, Morivo Planner).
export const SITE = {
 he: {
  dir: "rtl",
  nav: { morivo: "Morivo", planner: "Morivo Planner", how: "איך זה עובד", videos: "סרטונים", books: "ספרים לדוגמה", open: "כניסה לאפליקציה", menu: "תפריט", close: "סגירה" },
  soon: "בקרוב",
  more: "למידע נוסף",
  start: "התחילו עכשיו",
  hero: { eyebrow: "Morivo · חוויות וזיכרונות", title: "זיכרונות שמתחילים במסע.", sub: "Morivo הופכת טיול משפחתי, חגיגה או יום גיבוש למשימות קטנות ומשותפות, ואת כל מה שצילמתם בדרך לספר זיכרונות מעוצב.", cta: "התחילו בחינם", second: "איך זה עובד" },
  floating: ["📸 משימת צילום הושלמה", "🧩 נחשף חלק 3 מתוך 8", "🏨 המלון ביעד הזה", "📖 הספר כמעט מוכן"],
  products: [
   { key: "morivo", badge: "זמין עכשיו", title: "Morivo", sub: "תכננו חוויה עם בינה מלאכותית, הזמינו את כולם בקישור, ותנו לזיכרונות להיאסף מעצמם.", links: [["למידע נוסף", "/site/morivo"], ["כניסה לאפליקציה", "/"]] },
   { key: "planner", badge: "בקרוב", title: "Morivo Planner", sub: "בנייה עצמית של פרויקטים, מהפשוטים ועד המורכבים, באותה קלות של Morivo.", links: [["למידע נוסף", "/site/planner"]] }
  ],
  features: [
   { icon: "✨", title: "תכנון עם בינה מלאכותית", text: "מספרים לאן נוסעים ומי בא, ו-Morivo מציעה מסלול יום אחר יום, עם מלונות, רכב ואטרקציות שמתאימים להרכב המשפחה.", art: "/morivo-destinations.svg" },
   { icon: "🎯", title: "משימות לכל הגילאים", text: "צילום, חידה, שאלה פתוחה או סיפור, בכל תחנה במסלול. כל אחד משתתף מהטלפון, בלי להירשם.", art: "/route-journey.svg" },
   { icon: "🗺️", title: "מפה חיה של המסע", text: "כל המשתתפים רואים איפה הם במסלול, מה הבא בתור, ואיך מנווטים לתחנה ולמלון.", art: "/route-greece.svg" },
   { icon: "🧩", title: "פאזל משפחתי מאויר", text: "התמונה המשפחתית הופכת לאיור, וחלק חדש ממנו נחשף עם כל כמה משימות, עד התמונה המלאה בסוף הטיול.", art: "/morivo-coast.svg" },
   { icon: "📖", title: "ספר זיכרונות שנבנה לבד", text: "התמונות והמילים מכל המשימות מסתדרים בספר מעוצב, שאפשר לשתף בקישור ולהדפיס.", art: "/morivo-memories.svg" }
  ],
  stats: [["9", "שפות"], ["60", "משתתפים בחוויה"], ["25", "ימי טיול"], ["0", "הרשמה למשתתפים"]],
  forWhom: { title: "לכל חוויה משותפת", items: [["👨‍👩‍👧‍👦", "טיולים משפחתיים"], ["🎂", "ימי הולדת ובר/בת מצווה"], ["🤝", "ימי גיבוש"], ["🏫", "בתי ספר וטיולים שנתיים"], ["🏛️", "מוזיאונים וסיורים"]] },
  media: { title: "סרטונים וספרים לדוגמה", sub: "לראות את Morivo בפעולה. בקרוב כאן.", videos: ["ככה מתכננים טיול ב-5 דקות", "יום אחד במסע עם המשפחה", "מהמשימה הראשונה לספר המודפס"], books: ["השבוע שלנו באיים היוונים", "יום ההולדת של נועה", "גיבוש צוות בפארק"] },
  download: { title: "Morivo בכל מקום.", sub: "באתר, ובקרוב גם באפליקציות לאייפון ולאנדרואיד.", web: "פתיחה בדפדפן" },
  how: { title: "ארבעה צעדים, חוויה אחת.", steps: [["1", "יוצרים", "מתארים את החוויה, ו-Morivo מציעה מסלול ומשימות."], ["2", "עורכים ומפרסמים", "משנים מה שרוצים: משימות, ימים, מלונות ומשפחות."], ["3", "מזמינים ומנהלים", "שולחים קישור, וכולם מצטרפים מהטלפון. אתם רואים הכול בזמן אמת."], ["4", "שומרים זיכרונות", "ספר הזיכרונות נבנה לבד, ואפשר לשתף ולהדפיס."]] },
  faq: { title: "שאלות נפוצות", items: [
   ["האם המשתתפים צריכים להירשם?", "לא. משתתפים מצטרפים בקישור או בקוד מהמארגן, ומשתתפים מהטלפון בלי ליצור חשבון."],
   ["כמה זה עולה?", "אפשר ליצור חוויה לדוגמה בחינם. החוויה המלאה בתשלום חד-פעמי לפי גודל הקבוצה."],
   ["באילו שפות Morivo זמינה?", "בעברית, אנגלית, גרמנית, פולנית, יוונית, הונגרית, יפנית, איטלקית ותאית."],
   ["מה קורה לתמונות שלנו?", "הן נשמרות לחוויה שלכם בלבד, ואפשר למחוק אותן ואת החשבון בכל רגע. הפרטים במדיניות הפרטיות."]
  ] },
  planner: { title: "Morivo Planner", sub: "בקרוב: בנייה עצמית של פרויקטים, קלים ומורכבים כאחד.", text: "אנחנו עובדים על כלי חדש שיאפשר לבנות כל פרויקט, צעד אחר צעד, באותה פשטות של Morivo. רוצים לשמוע ראשונים? כפתור העדכונים יופיע כאן בקרוב.", points: ["תכנון שלבים ומשימות", "שיתוף עם צוות או משפחה", "מעקב התקדמות ותזכורות"] },
  sub: { overview: "סקירה", how: "איך זה עובד", features: "תכונות", faq: "שאלות" },
  footer: { products: "מוצרים", learn: "למידע", legal: "משפטי", privacy: "מדיניות פרטיות", terms: "תנאי שימוש", accessibility: "הצהרת נגישות", deletion: "מחיקת חשבון", rights: "כל הזכויות שמורות." },
  lang: "English"
 },
 en: {
  dir: "ltr",
  nav: { morivo: "Morivo", planner: "Morivo Planner", how: "How it works", videos: "Videos", books: "Sample books", open: "Open the app", menu: "Menu", close: "Close" },
  soon: "Coming soon",
  more: "Learn more",
  start: "Get started",
  hero: { eyebrow: "Morivo · experiences & memories", title: "Memories that begin with a journey.", sub: "Morivo turns a family trip, a celebration or a team day into small shared missions, and everything you capture along the way into a beautiful memory book.", cta: "Start for free", second: "How it works" },
  floating: ["📸 Photo mission done", "🧩 Piece 3 of 8 revealed", "🏨 Your hotel here", "📖 The book is almost ready"],
  products: [
   { key: "morivo", badge: "Available now", title: "Morivo", sub: "Plan an experience with AI, invite everyone with a link, and let the memories collect themselves.", links: [["Learn more", "/site/morivo"], ["Open the app", "/"]] },
   { key: "planner", badge: "Coming soon", title: "Morivo Planner", sub: "Build your own projects, simple or complex, with the ease of Morivo.", links: [["Learn more", "/site/planner"]] }
  ],
  features: [
   { icon: "✨", title: "Planned with AI", text: "Say where you're going and who's coming; Morivo suggests a day-by-day route with hotels, cars and attractions that fit your group.", art: "/morivo-destinations.svg" },
   { icon: "🎯", title: "Missions for every age", text: "A photo, a riddle, a question or a story at every stop. Everyone plays from their phone, no sign-up.", art: "/route-journey.svg" },
   { icon: "🗺️", title: "A live map of the journey", text: "Everyone sees where they are on the route, what's next, and how to get to the stop and the hotel.", art: "/route-greece.svg" },
   { icon: "🧩", title: "An illustrated family puzzle", text: "Your family photo becomes an illustration, and a new piece is revealed every few missions, until the whole picture at the end of the trip.", art: "/morivo-coast.svg" },
   { icon: "📖", title: "A memory book that builds itself", text: "Photos and words from every mission come together in a designed book you can share by link and print.", art: "/morivo-memories.svg" }
  ],
  stats: [["9", "languages"], ["60", "participants per experience"], ["25", "trip days"], ["0", "sign-ups for participants"]],
  forWhom: { title: "For every shared experience", items: [["👨‍👩‍👧‍👦", "Family trips"], ["🎂", "Birthdays and bar/bat mitzvahs"], ["🤝", "Team days"], ["🏫", "Schools and class trips"], ["🏛️", "Museums and tours"]] },
  media: { title: "Videos and sample books", sub: "See Morivo in action. Coming soon.", videos: ["Plan a trip in 5 minutes", "A day on the journey with the family", "From the first mission to the printed book"], books: ["Our Greek Island Week", "Noa's birthday", "Team day in the park"] },
  download: { title: "Morivo, everywhere.", sub: "On the web, and soon in the iPhone and Android apps.", web: "Open in the browser" },
  how: { title: "Four steps, one experience.", steps: [["1", "Create", "Describe the experience; Morivo suggests a route and missions."], ["2", "Edit & publish", "Change anything: missions, days, hotels and families."], ["3", "Invite & manage", "Send a link and everyone joins from their phone. You see it all live."], ["4", "Keep memories", "The memory book builds itself, ready to share and print."]] },
  faq: { title: "Questions", items: [
   ["Do participants need to sign up?", "No. Participants join with a link or code from the organizer and play from their phone without an account."],
   ["How much does it cost?", "You can make a sample experience for free. The full experience is a one-time payment by group size."],
   ["Which languages?", "Hebrew, English, German, Polish, Greek, Hungarian, Japanese, Italian and Thai."],
   ["What happens to our photos?", "They are kept for your experience only, and you can delete them and your account at any time. Details in the privacy policy."]
  ] },
  planner: { title: "Morivo Planner", sub: "Coming soon: build your own projects, simple or complex.", text: "We're working on a new tool for building any project, step by step, as simply as Morivo. Want to hear first? A sign-up button will appear here soon.", points: ["Plan stages and tasks", "Share with a team or family", "Track progress with reminders"] },
  sub: { overview: "Overview", how: "How it works", features: "Features", faq: "Questions" },
  footer: { products: "Products", learn: "Learn", legal: "Legal", privacy: "Privacy policy", terms: "Terms of use", accessibility: "Accessibility statement", deletion: "Delete account", rights: "All rights reserved." },
  lang: "עברית"
 }
};

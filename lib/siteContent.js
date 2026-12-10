// Text of the marketing website (app/site). Hebrew and English; the site follows the language
// chosen in the app (morivo_lang) and has its own switch. Links marked `soon` are shown but not
// active yet (videos, sample books, Morivo Planner).
// The legal owner shown in the footer (copyright and trademark lines). Until the company is
// registered this is just "Morivo"; then put its full registered name here (he: '... בע"מ',
// en: "... Ltd."). Keep the mark as ™ until the trademark is officially registered - only then ®.
export const SITE_COMPANY = { he: "Morivo", en: "Morivo" };
export const SITE = {
 he: {
  dir: "rtl",
  nav: { morivo: "Morivo", planner: "Morivo Planner", how: "איך זה עובד", pricing: "מחירים", videos: "סרטונים", books: "ספרים לדוגמה", contact: "צור קשר", about: "אודות", open: "כניסה לאפליקציה", menu: "תפריט", close: "סגירה" },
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
  stats: [["9", "שפות באפליקציה"], ["60", "משתתפים בחוויה אחת"], ["25", "ימים בטיול אחד"], ["8", "חלקים בכל פאזל משפחתי"]],
  forWhom: { title: "לכל חוויה משותפת", items: [["👨‍👩‍👧‍👦", "טיולים משפחתיים"], ["🎂", "ימי הולדת ובר/בת מצווה"], ["🤝", "ימי גיבוש"], ["🏫", "בתי ספר וטיולים שנתיים"], ["🏛️", "מוזיאונים וסיורים"]] },
  media: { title: "סרטונים וספרים לדוגמה", sub: "לראות את Morivo בפעולה. בקרוב כאן.", videos: ["ככה מתכננים טיול ב-5 דקות", "יום אחד במסע עם המשפחה", "מהמשימה הראשונה לספר המודפס"], books: ["השבוע שלנו באיים היוונים", "יום ההולדת של נועה", "גיבוש צוות בפארק"] },
  download: { title: "Morivo בכל מקום.", sub: "באתר, ובקרוב גם באפליקציות לאייפון ולאנדרואיד.", web: "פתיחה בדפדפן", tiles: [["play", "Google Play", "לאנדרואיד"], ["apple", "App Store", "לאייפון ולאייפד"], ["web", "דפדפן", "במחשב ובכל טלפון"]], open: "פתיחה", soon: "בקרוב" },
  how: { title: "ארבעה צעדים, חוויה אחת.", steps: [["1", "יוצרים", "מתארים את החוויה, ו-Morivo מציעה מסלול ומשימות."], ["2", "עורכים ומפרסמים", "משנים מה שרוצים: משימות, ימים, מלונות ומשפחות."], ["3", "מזמינים ומנהלים", "שולחים קישור, וכולם מצטרפים מהטלפון. אתם רואים הכול בזמן אמת."], ["4", "שומרים זיכרונות", "ספר הזיכרונות נבנה לבד, ואפשר לשתף ולהדפיס."]] },
  faq: { title: "שאלות נפוצות", items: [
   ["האם המשתתפים צריכים להירשם או להוריד משהו?", "לא. המארגן שולח קישור, קוד או קוד QR, וכל משתתף נכנס מהטלפון שלו תוך כמה שניות, רק עם השם שלו. אין סיסמה, אין חשבון ואין צורך להוריד אפליקציה (אבל מי שרוצה יכול). אם המשתתף החליף טלפון או ניקה את הדפדפן, הקישור האישי שלו מחזיר אותו בדיוק למקום שבו עצר."],
   ["כמה זה עולה, ומה מקבלים בחינם?", "אפשר ליצור חוויה לדוגמה בחינם, לראות איך המסלול נבנה ולערוך את המשימה הראשונה. החוויה המלאה עולה תשלום חד-פעמי לפי גודל הקבוצה, בלי מנוי ובלי חיובים נוספים. ואם בהמשך מצטרפים עוד אנשים, משדרגים לחבילה גדולה יותר ומשלמים רק את ההפרש. כל המחירים מופיעים בעמוד המחירים."],
   ["איך עובד טיול עם כמה משפחות?", "מוסיפים את כל המשפחות כבר ביצירת החוויה. כל משפחה מקבלת קישור הצטרפות משלה, פאזל משלה עם התמונה המשפחתית שלה, וספר זיכרונות משלה. המארגן רואה את כולם במקום אחד, וכל משפחה רואה רק את מה ששייך לה."],
   ["מה קורה לתמונות שלנו, ומי רואה אותן?", "התמונות והמילים נשמרות רק לחוויה שלכם, ורואים אותן רק המארגן והמשתתפים בה. אנחנו לא משתמשים בהן לפרסום. אפשר למחוק תמונה, משתתף או את כל החשבון בכל רגע, וכל המידע נמחק. הפרטים המלאים מופיעים במדיניות הפרטיות."],
   ["אפשר לשנות את התוכנית באמצע הטיול?", "בהחלט. טיולים משתנים, וזה בסדר. המארגן יכול להוסיף, להחליף או לדלג על משימות, לשנות ימים ולשנות מלון בכל רגע, והמשתתפים רואים את העדכון מיד. גם משתתף יכול לדלג על משימה שלא מתאימה לו."],
   ["האם Morivo מזמינה בשבילנו מלונות ורכב?", "לא, ההזמנה נשארת אצלכם. Morivo מציעה מלונות, השכרת רכב ואטרקציות שמתאימים להרכב המשפחה ולתאריכים, עם קישור ישיר לחיפוש בבוקינג ובאתרי השכרה עם התאריכים והמספר הנכון של מבוגרים וילדים."],
   ["מה מקבלים בסוף?", "בסוף החוויה נשארים בידיים שלכם כל הזיכרונות שנאספו בדרך, מסודרים ומעוצבים:", { now: [["📖", "ספר זיכרונות מעוצב שנבנה לבד מכל התמונות והמילים, ואפשר לשתף אותו בקישור עם כל המשפחה"], ["🖨️", "קובץ PDF של הספר, לשמירה ולהדפסה בכל מקום"], ["🧩", "הפאזל המשפחתי המאויר, שלם, בעמוד האחרון של הספר"]], soonTitle: "בקרוב, בישראל בלבד:", soon: [["🖼️", "מסגרת תלת-ממד עם הפאזל המשפחתי המואר"], ["📲", "תגי NFC: סריקה בטלפון ונכנסים מיד לחוויה, בלי להוריד אפליקציה"], ["📚", "ספר זיכרונות מודפס, שנשלח אליכם הביתה"]], soonTag: "עדיין לא זמין" }],
   ["באילו שפות Morivo זמינה, והאם היא נגישה?", "Morivo זמינה בעברית, אנגלית, גרמנית, פולנית, יוונית, הונגרית, יפנית, איטלקית ותאית, וכל משתתף יכול לבחור את השפה שלו. בכל מסך יש תפריט נגישות עם הגדלת טקסט, הקראה, ניגודיות ועוד, והיא עובדת גם עם קורא המסך של הטלפון."]
  ] },
  planner: { title: "Morivo Planner", sub: "בקרוב: בנייה עצמית של פרויקטים, קלים ומורכבים כאחד.", text: "אנחנו עובדים על כלי חדש שיאפשר לבנות כל פרויקט, צעד אחר צעד, באותה פשטות של Morivo. רוצים לשמוע ראשונים? כפתור העדכונים יופיע כאן בקרוב.", points: ["תכנון שלבים ומשימות", "שיתוף עם צוות או משפחה", "מעקב התקדמות ותזכורות"] },
  sub: { overview: "סקירה", how: "איך זה עובד", features: "תכונות", faq: "שאלות" },
  featuresTitle: "כל מה שיש בחוויה אחת.",
  footer: { products: "מוצרים", learn: "למידע", legal: "משפטי", privacy: "מדיניות פרטיות", terms: "תנאי שימוש", accessibility: "הצהרת נגישות", deletion: "מחיקת חשבון", rights: "כל הזכויות שמורות.", trademark: "Morivo™ וסמל Morivo הם סימנים מסחריים של {0}." },
  pricing: { title: "מחיר אחד לחוויה. בלי מנוי.", sub: "חוויה לדוגמה בחינם. החוויה המלאה בתשלום חד-פעמי לפי גודל הקבוצה.", per: "תשלום חד-פעמי לחוויה", upTo: "עד {0} משתתפים", names: { small: "משפחה", medium: "משפחה מורחבת", large: "קבוצה", xl: "קבוצה גדולה" }, included: "בכל חוויה מלאה:", features: ["מסלול מלא יום אחר יום עם בינה מלאכותית", "משימות צילום, חידות ושאלות לכל תחנה", "מפה חיה וניווט לתחנות ולמלון", "המלצות מלונות, רכב ואטרקציות", "פאזל מאויר וספר זיכרונות לכל משפחה", "קישור הצטרפות לכל משפחה, בלי הרשמה"], free: "חוויה לדוגמה", freePrice: "חינם", freeText: "בונים את החוויה, רואים את המסלול ועורכים את המשימה הראשונה.", notes: ["המחירים בשקלים וכוללים מע״מ.", "הרכישה מתבצעת באפליקציית Morivo, דרך App Store או Google Play.", "הקבוצה גדלה? משדרגים באפליקציה ומשלמים רק את ההפרש."], cta: "התחילו בחינם", upgradeTitle: "הקבוצה גדלה? משלמים רק את ההפרש.", upgradeSub: "קניתם חבילה ומצטרפים עוד אנשים? משדרגים באפליקציה לחבילה גדולה יותר, בתוספת ההפרש בלבד:", from: "מ-{0} ל-{1} משתתפים", add: "תוספת {0}" },
  about: { eyebrow: "אודות Morivo", title: "הדרך חשובה כמו היעד.", sub: "Morivo נולדה מרעיון פשוט: חוויה משותפת שווה יותר כשכולם לוקחים בה חלק, וכשנשאר ממנה משהו ביד.", storyTitle: "למה Morivo",
   story: ["מכל טיול חוזרים עם מאות תמונות בטלפון, ורובן לא נפתחות שוב. בדרך, אחד מתכנן, אחת מצלמת, והשאר מחכים שכבר יגיעו.", "Morivo משנה את זה. היא הופכת את המסלול למשימות קטנות שכל אחד יכול לעשות, מהילדה הקטנה ועד סבא, ואוספת את כל מה שנוצר בדרך לספר זיכרונות אחד.", "אותו רעיון עובד גם ביום הולדת, ביום גיבוש, בטיול שנתי ובסיור במוזיאון."],
   valuesTitle: "מה חשוב לנו",
   values: [["👨‍👩‍👧‍👦", "כולם משתתפים", "משימות לכל הגילאים, והצטרפות בקישור מהטלפון, בלי הרשמה."], ["✨", "פשוט מההתחלה", "מתארים את החוויה, ו-Morivo מציעה מסלול ומשימות. משנים רק מה שרוצים."], ["🌍", "בשפה של כל אחד", "9 שפות לבחירת כל משתתף, ותפריט נגישות בכל מסך."], ["📖", "משהו שנשאר", "פאזל משפחתי מאויר וספר זיכרונות שנבנה לבד, לשיתוף ולהדפסה."]],
   ctaTitle: "רוצים לדבר איתנו?", ctaSub: "שאלה, רעיון או שיתוף פעולה? נשמח לשמוע.", cta: "צור קשר" },
  contact: { title: "צור קשר", sub: "שאלה, רעיון, שיתוף פעולה או בעיה? נשמח לשמוע.", name: "שם", email: "מייל לחזרה", topic: "נושא", topics: ["שאלה כללית", "תמיכה באפליקציה", "שיתוף פעולה ועסקים", "נגישות", "פרטיות"], message: "ההודעה", send: "שליחה", sending: "שולחים...", sent: "תודה! ההודעה התקבלה ונחזור אליך בהקדם.", error: "השליחה לא הצליחה. נסו שוב בעוד רגע.", required: "נא למלא שם, מייל תקין והודעה.", privacy: "נשתמש בפרטים רק כדי לענות לך. פרטים במדיניות הפרטיות.", direct: "או במייל:", inApp: "משתמשים באפליקציה? כפתור ⚠ בפינה מאפשר לדווח על תקלה עם צילום מסך." },
  lang: "English"
 },
 en: {
  dir: "ltr",
  nav: { morivo: "Morivo", planner: "Morivo Planner", how: "How it works", pricing: "Pricing", videos: "Videos", books: "Sample books", contact: "Contact", about: "About", open: "Open the app", menu: "Menu", close: "Close" },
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
  stats: [["9", "languages in the app"], ["60", "participants in one experience"], ["25", "days in one trip"], ["8", "pieces in every family puzzle"]],
  forWhom: { title: "For every shared experience", items: [["👨‍👩‍👧‍👦", "Family trips"], ["🎂", "Birthdays and bar/bat mitzvahs"], ["🤝", "Team days"], ["🏫", "Schools and class trips"], ["🏛️", "Museums and tours"]] },
  media: { title: "Videos and sample books", sub: "See Morivo in action. Coming soon.", videos: ["Plan a trip in 5 minutes", "A day on the journey with the family", "From the first mission to the printed book"], books: ["Our Greek Island Week", "Noa's birthday", "Team day in the park"] },
  download: { title: "Morivo, everywhere.", sub: "On the web, and soon in the iPhone and Android apps.", web: "Open in the browser", tiles: [["play", "Google Play", "For Android"], ["apple", "App Store", "For iPhone and iPad"], ["web", "Browser", "On a computer or any phone"]], open: "Open", soon: "Coming soon" },
  how: { title: "Four steps, one experience.", steps: [["1", "Create", "Describe the experience; Morivo suggests a route and missions."], ["2", "Edit & publish", "Change anything: missions, days, hotels and families."], ["3", "Invite & manage", "Send a link and everyone joins from their phone. You see it all live."], ["4", "Keep memories", "The memory book builds itself, ready to share and print."]] },
  faq: { title: "Questions", items: [
   ["Do participants need to sign up or download anything?", "No. The organizer sends a link, a code or a QR code, and each participant joins from their own phone in seconds, with just their name. No password, no account and no app to download (though anyone who wants the app can use it). If someone changes phones or clears their browser, their personal link brings them back exactly where they left off."],
   ["How much does it cost, and what is free?", "You can create a sample experience for free, see how the route comes together and edit the first mission. The full experience is a one-time payment by group size - no subscription and no extra charges. If more people join later, move up to a bigger package and pay only the difference. All prices are on the pricing page."],
   ["How does a trip with several families work?", "Add all the families when you create the experience. Each family gets its own join link, its own puzzle made from its own family photo, and its own memory book. The organizer sees everyone in one place, and each family sees only what belongs to it."],
   ["What happens to our photos, and who sees them?", "Photos and words are kept for your experience only, and only its organizer and participants see them. We don't use them for advertising. You can delete a photo, a participant or your whole account at any time, and the data is erased. The full details are in the privacy policy."],
   ["Can we change the plan in the middle of the trip?", "Of course - trips change, and that's fine. The organizer can add, swap or skip missions, move days and change the hotel at any moment, and participants see the update right away. Participants can also skip a mission that doesn't suit them."],
   ["Does Morivo book hotels and cars for us?", "No, the booking stays with you. Morivo suggests hotels, rental cars and attractions that fit your group and dates, with a direct link to the search on Booking and rental sites, already set to your dates and number of adults and children."],
   ["What do we get at the end?", "At the end of the experience, all the memories collected along the way stay with you, arranged and designed:", { now: [["📖", "A designed memory book that builds itself from all the photos and words, to share by link with the whole family"], ["🖨️", "A PDF of the book, to keep and print anywhere"], ["🧩", "The illustrated family puzzle, complete, on the last page of the book"]], soonTitle: "Coming soon, in Israel only:", soon: [["🖼️", "A 3D frame with the illuminated family puzzle"], ["📲", "NFC tags: tap with a phone to join the experience instantly, no app to download"], ["📚", "A printed memory book, sent to your home"]], soonTag: "Not available yet" }],
   ["Which languages, and is it accessible?", "Morivo is available in Hebrew, English, German, Polish, Greek, Hungarian, Japanese, Italian and Thai, and every participant can choose their own language. Every screen has an accessibility menu with bigger text, reading aloud, contrast and more, and it works with your phone's screen reader."]
  ] },
  planner: { title: "Morivo Planner", sub: "Coming soon: build your own projects, simple or complex.", text: "We're working on a new tool for building any project, step by step, as simply as Morivo. Want to hear first? A sign-up button will appear here soon.", points: ["Plan stages and tasks", "Share with a team or family", "Track progress with reminders"] },
  sub: { overview: "Overview", how: "How it works", features: "Features", faq: "Questions" },
  featuresTitle: "Everything in one experience.",
  footer: { products: "Products", learn: "Learn", legal: "Legal", privacy: "Privacy policy", terms: "Terms of use", accessibility: "Accessibility statement", deletion: "Delete account", rights: "All rights reserved.", trademark: "Morivo™ and the Morivo logo are trademarks of {0}." },
  pricing: { title: "One price per experience. No subscription.", sub: "A sample experience is free. The full experience is a one-time payment by group size.", per: "one-time, per experience", upTo: "Up to {0} participants", names: { small: "Family", medium: "Extended family", large: "Group", xl: "Large group" }, included: "Every full experience includes:", features: ["A full day-by-day route planned with AI", "Photo missions, riddles and questions at every stop", "A live map with directions to stops and the hotel", "Hotel, car and attraction suggestions", "An illustrated puzzle and a memory book for every family", "A join link for every family, no sign-up"], free: "Sample experience", freePrice: "Free", freeText: "Build the experience, see the route and edit the first mission.", notes: ["Prices are in Israeli shekels and include VAT.", "Purchases are made in the Morivo app, through the App Store or Google Play.", "Group grew? Upgrade in the app and pay only the difference."], cta: "Start for free", upgradeTitle: "Group grew? Pay only the difference.", upgradeSub: "Bought a package and more people are joining? Move up to a bigger one in the app, for just the difference:", from: "From {0} to {1} participants", add: "Add {0}" },
  about: { eyebrow: "About Morivo", title: "The way there matters as much as the destination.", sub: "Morivo began with a simple idea: a shared experience is worth more when everyone takes part, and when something of it stays with you.", storyTitle: "Why Morivo",
   story: ["We come back from every trip with hundreds of photos on a phone, and most are never opened again. Along the way one person plans, another takes the pictures, and the rest wait to arrive.", "Morivo changes that. It turns the route into small missions anyone can do, from the youngest child to grandpa, and gathers everything made along the way into one memory book.", "The same idea works for a birthday, a team day, a class trip and a museum tour."],
   valuesTitle: "What matters to us",
   values: [["👨‍👩‍👧‍👦", "Everyone takes part", "Missions for all ages, and joining by a link from the phone, no sign-up."], ["✨", "Simple from the start", "Describe the experience; Morivo suggests a route and missions. Change only what you want."], ["🌍", "In everyone's language", "9 languages, chosen by each participant, and an accessibility menu on every screen."], ["📖", "Something that stays", "An illustrated family puzzle and a memory book that builds itself, ready to share and print."]],
   ctaTitle: "Want to talk to us?", ctaSub: "A question, an idea or a partnership? We'd love to hear from you.", cta: "Contact us" },
  contact: { title: "Contact us", sub: "A question, an idea, a partnership or a problem? We'd love to hear from you.", name: "Name", email: "Email for our reply", topic: "Topic", topics: ["General question", "App support", "Partnerships and business", "Accessibility", "Privacy"], message: "Message", send: "Send", sending: "Sending...", sent: "Thank you! We got your message and will get back to you soon.", error: "Sending failed. Please try again in a moment.", required: "Please fill in your name, a valid email and a message.", privacy: "We use your details only to answer you. Details in the privacy policy.", direct: "Or by email:", inApp: "Using the app? The ⚠ button in the corner reports a problem with a screenshot." },
  lang: "עברית"
 }
};

# Morivo: store listing texts

Copy-paste texts for Google Play Console and App Store Connect. Hebrew is the main listing
(primary language: Hebrew). English is added as a second language. The character limits are
the stores' own, and `tests/storeListing.test.cjs` checks every text against them.

---

## עברית (שפה ראשית)

### שם האפליקציה
- **App Store (עד 30 תווים):** `Morivo`
- **Google Play (עד 30 תווים):** `Morivo - טיול משפחתי וזיכרונות`

### כותרת משנה (App Store בלבד, עד 30 תווים)
`טיולים, משימות וספר זיכרונות`

### תיאור קצר (Google Play, עד 80 תווים)
`מתארים את הטיול, מקבלים מסלול ומשימות לכל המשפחה, ובסוף ספר זיכרונות מוכן.`

### טקסט קידום (App Store, עד 170 תווים, אפשר לשנות בלי גרסה חדשה)
`הטיול נגמר, הסיפור נשאר. Morivo הופכת טיול משפחתי למסע משותף של משימות קטנות, ואוספת את כל התמונות לספר זיכרונות מעוצב.`

### תיאור מלא (עד 4000 תווים)
```
כמה תמונות מהטיול האחרון נשארו תקועות בטלפון?

Morivo הופכת טיול, חופשה משפחתית, יום הולדת או יום כיף למסע משותף, ובסוף מחכה לכם ספר זיכרונות מוכן.

איך זה עובד
• מתארים את הטיול במילים שלכם: מי נוסע, לאן ומה אוהבים. Morivo בונה מסלול ומשימות מותאמות.
• כל המשתתפים מצטרפים בקוד אחד או בסריקת QR, בלי הרשמה ובלי סיסמאות.
• בכל עצירה מחכה משימה ברורה: לצלם תמונה משפחתית, לענות על חידה, לבחור יחד את הפעילות הבאה.
• בסוף הטיול כל התמונות והמילים נאספות לבד לספר זיכרונות מעוצב, שאפשר לדפדף בו, לשתף ולהדפיס.

למה משפחות אוהבות את Morivo
• כולם משתתפים: גם הילדים, גם הסבים, כל אחד מהטלפון שלו.
• מפת מסע מאוירת בהשראת הטיול שלכם, שמראה איפה אתם ומה מחכה הלאה.
• המארגן רואה בזמן אמת מי השלים מה, ומתאם החלטות עם הסקרים המובנים.
• ספר זיכרונות בעיצוב פרימיום, בלי לבחור ולסדר תמונות לבד.
• עובד בעברית, באנגלית ובעוד שפות.

פרטיות
אין פרסומות ואין מכירת מידע. התמונות שייכות לקבוצה שלכם בלבד, ומארגן יכול למחוק חוויה או את כל החשבון בכל רגע מתוך האפליקציה.

יש רגעים שכדאי להפוך לסיפור.
```

### מילות מפתח (App Store, עד 100 תווים, מופרדות בפסיק בלי רווחים)
`טיול,משפחה,חופשה,זיכרונות,אלבום,משימות,מסלול,ילדים,תמונות,יום הולדת,חוויה,טיולים`

---

## English

### App name
- **App Store:** `Morivo`
- **Google Play:** `Morivo - Family Trip Memories`

### Subtitle (App Store)
`Trips, missions, memory books`

### Short description (Google Play)
`Describe your trip, get a route and missions for all, end with a memory book.`

### Promotional text (App Store)
`The trip ends, the story stays. Morivo turns a family trip into a shared journey of small missions and gathers every photo into a beautifully designed memory book.`

### Full description
```
How many photos from your last trip are still stuck on your phone?

Morivo turns a trip, a family holiday, a birthday or a day out into a shared journey, and a finished memory book is waiting for you at the end.

How it works
• Describe the trip in your own words: who is going, where, and what you love. Morivo builds a route and matching missions.
• Everyone joins with one code or a QR scan, with no sign-up and no passwords.
• A clear mission waits at every stop: take a family photo, solve a riddle, choose the next activity together.
• When the trip ends, every photo and every word is gathered into a designed memory book to flip through, share and print.

Why families love Morivo
• Everyone takes part: kids and grandparents alike, each from their own phone.
• An illustrated journey map inspired by your trip shows where you are and what comes next.
• The organizer sees live who finished what, and settles decisions with built-in polls.
• A premium memory book, with no photo sorting on your part.
• Works in English, Hebrew and more languages.

Privacy
No ads and no selling of data. Photos belong to your group only, and an organizer can delete an experience or the whole account at any time inside the app.

Some moments deserve a story.
```

### Keywords (App Store)
`trip,family,travel,vacation,memories,photo book,album,missions,itinerary,kids,birthday,scavenger`

---

## Store settings (both stores)

| Field | Value |
|---|---|
| Category | **Travel** (App Store secondary: Lifestyle) |
| Price | Free |
| Ads | None |
| Age rating | App Store: 4+. Google Play (IARC questionnaire): no violence, no sexual content, no gambling, no drugs; **yes** to "users can interact / share content" (photos and text within a private group). Expected result: Everyone / 3+ with "Users Interact". |
| Target audience (Play) | 18+ (the account holders are adult organizers; children take part under a parent). Do **not** tick the under-13 groups, or the app falls under the Families policy. |
| Privacy policy URL | `https://<your site>/privacy` |
| Terms of use URL | `https://<your site>/terms` |
| Account deletion URL (Play) | `https://<your site>/account-deletion` |
| Support URL (App Store) | `https://<your site>/` (or a contact page) |
| Marketing URL | optional |
| Copyright (App Store) | `2026 Morivo` |

`<your site>` is the live address, today `morivo-mvp-omris18s-projects.vercel.app`, or your own domain once you have one.

## Notes for the App Review team (App Store: "Notes", Play: "App access")

Reviewers must be able to see the app working without guessing. The demo account is made and
filled by GitHub Actions -> **Store demo account (App Review / Google Play)** -> Run workflow: it
signs in (or signs up the first time) and, if the account is empty, creates a real English
experience, publishes it and joins it as a participant with photos. Its email and password are
only in the repository secrets `STORE_DEMO_EMAIL` / `STORE_DEMO_PASSWORD` and in the store
consoles - never in this file (the repository is public). The join code: sign in with the demo
account, open the experience, and copy the code from its invite section.

```
Morivo has two roles.
Organizer: sign in with the demo account below. It already has a published experience with a participant, photos and a memory book; you can also create a new one with the AI.
Email: DEMO-EMAIL-HERE
Password: DEMO-PASSWORD-HERE
Participant (no account): on the sign-in screen tap "Join with a code", type any name and the join code DEMO-CODE-HERE, accept the terms and tap "Join".
Account deletion: signed in, tap "Delete account" at the top of the screen.
NFC is optional: organizers can write a mission link onto an NFC tag; everything else works without it.
```

## Screenshots

Ready in `store/screenshots/` (Hebrew and English, 5 each, real app screens):

| Folder | Size | Where to upload |
|---|---|---|
| `app-store/iphone-6.9/` | 1320×2868 | App Store Connect: iPhone 6.9" display |
| `app-store/ipad-13/` | 2064×2752 | App Store Connect: iPad 13" display |
| `google-play/phone/` | 1080×1920 | Play Console: phone screenshots |
| `google-play/tablet-10in/` | 1600×2560 | Play Console: 10-inch tablet screenshots (optional) |

Graphics in `store/graphics/`: `play-icon-512.png` (Play app icon), `play-feature-graphic-1024x500.png`
(Play feature graphic), `app-store-icon-1024.png` (the same icon the app ships with; App Store
Connect reads it from the build).

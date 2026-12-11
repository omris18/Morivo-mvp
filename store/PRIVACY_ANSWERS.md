# תשובות לשאלוני הפרטיות של החנויות

שתי החנויות שואלות איזה מידע האפליקציה אוספת. התשובות כאן מתאימות למה שהקוד באמת עושה,
למדיניות הפרטיות (`/privacy`) ולקובץ הפרטיות של iOS (`ios/App/App/PrivacyInfo.xcprivacy`).
אם משנים אחד מהם, צריך לעדכן את כולם.

תשובות כלליות לשתי החנויות:
- **מעקב (Tracking) / פרסום:** לא. אין פרסומות, אין שיתוף מידע עם מפרסמים, אין מכירת מידע.
- **הצפנה בהעברה:** כן, כל התקשורת היא HTTPS.
- **אפשר לבקש מחיקה:** כן, בתוך האפליקציה (כפתור "מחיקת החשבון") ובכתובת `/account-deletion`.

---

## Google Play: Data safety

**Does your app collect or share any of the required user data types?** Yes
**Is all of the user data collected by your app encrypted in transit?** Yes
**Do you provide a way for users to request that their data is deleted?** Yes (URL: `https://<האתר>/account-deletion`)

מה לסמן (Collected = כן, Shared = לא בכולם, כי ספקי השירות כמו Firebase נחשבים "service providers" ולא שיתוף):

| קטגוריה ב-Play | סוג מידע | Collected | Shared | חובה/רשות | למה (Purpose) |
|---|---|---|---|---|---|
| Personal info | Name | ✔ | ✘ | Required | App functionality |
| Personal info | Email address | ✔ | ✘ | Optional (רק למארגנים) | App functionality, Account management |
| Personal info | User IDs | ✔ | ✘ | Required | App functionality |
| Photos and videos | Photos, Videos | ✔ | ✘ | Optional | App functionality |
| Location | Precise location | ✔ | ✘ | Optional | App functionality |
| App activity | Other user-generated content (תשובות למשימות) | ✔ | ✘ | Optional | App functionality |
| App activity | App interactions (התקדמות במשימות) | ✔ | ✘ | Required | App functionality |
| Device or other IDs | Device or other IDs (אסימון התראות; כתובת רשת ודפדפן בתיעוד אישור התנאים) | ✔ | ✘ | Required | App functionality, Fraud prevention, security, and compliance |
| App info and performance | Crash logs (תקלות שהאפליקציה מדווחת לבד) | ✔ | ✘ | Required | App functionality, Analytics |
| App info and performance | Diagnostics (מסך, גרסה וסוג מכשיר שמצורפים לדיווח ולתקלה) | ✔ | ✘ | Required | App functionality, Analytics |
| App activity | Other user-generated content (הודעה בכפתור "דיווח על תקלה") | ✔ | ✘ | Optional | App functionality, Developer communications |
| Financial info | Purchase history (רכישת חבילה ושדרוג) | ✔ | ✘ | Optional | App functionality |

הערות לטבלה:
- **מייל וצילום מסך בדיווח:** המייל בדיווח הוא רשות (רק אם מסמנים "אפשר לחזור אליי") - כבר מכוסה בשורת Email
  address, להוסיף לה גם את המטרה Developer communications. צילום המסך מכוסה בשורת Photos.
- **Purchase history:** לסמן כשמפעילים את התשלומים. עד אז האפליקציה לא מוכרת כלום.

**לא לסמן:** Health, Messages (SMS/email), Contacts, Calendar, Audio files, Files and docs, Web browsing,
Financial info > Payment info / Credit score (את התשלום עצמו מבצעות החנויות, Morivo לא רואה פרטי כרטיס).
ההקראה בתפריט הנגישות רצה על מנוע הדיבור של הטלפון, והטקסט לא נשלח לשרת.

**"Is this data processed ephemerally?"** לא (נשמר כל עוד החוויה קיימת).

---

## App Store Connect: App Privacy

**Do you or your third-party partners collect data from this app?** Yes

לכל אחד מהסוגים הבאים: **Linked to the user: Yes**, **Used for tracking: No**, **Purpose: App Functionality** בלבד.

| קבוצה | סוג |
|---|---|
| Contact Info | Name, Email Address |
| User Content | Photos or Videos, Other User Content |
| Identifiers | User ID |
| Location | Precise Location |
| Identifiers | Device ID (אסימון התראות, רק למי שמפעיל התראות) |
| User Content | Customer Support (ההודעה וצילום המסך בכפתור "דיווח על תקלה") |
| Purchases | Purchase History (רכישת חבילה ושדרוג - לסמן כשמפעילים תשלומים) |
| Other Data | Other Data Types (תיעוד אישור התנאים: גרסה, זמן, כתובת רשת ודפדפן) |

ובנפרד, **Diagnostics > Crash Data**: Linked to the user: **No** (התקלות נשמרות בלי מזהה משתמש),
Used for tracking: No, Purpose: App Functionality.

**לא לסמן:** Health & Fitness, Financial Info, Sensitive Info, Contacts, Browsing/Search History,
Usage Data, Diagnostics > Performance Data / Other Diagnostic Data.

> כל זה כבר מופיע גם בקובץ הפרטיות של iOS (`ios/App/App/PrivacyInfo.xcprivacy`).

---

## הרשאות שהאפליקציה מבקשת (למקרה שהבודקים שואלים)

| הרשאה | למה | מתי |
|---|---|---|
| מצלמה | צילום תמונות וסרטונים למשימות, סריקת QR | רק כשלוחצים לצלם/לסרוק |
| גלריה | בחירת תמונה קיימת למשימה | רק כשבוחרים תמונה |
| מיקרופון | הקלטת קול בסרטון משימה | רק בצילום סרטון |
| מיקום (בזמן שימוש בלבד) | קביעת מקום של משימה, אישור הגעה | רק כשלוחצים על פעולת מיקום |
| NFC | כתיבת קישור משימה על תג | רק כשהמארגן בוחר לכתוב תג |
| התראות | התראות טיסה והודעות מהמארגן | רק כשלוחצים להפעיל התראות |

## מה השתנה מאז הגרסה הקודמת של השאלונים (דצמבר 2026)
- **דיווח על תקלה:** הודעה, צילום מסך ומייל - שניהם רשות - עם המסך, הגרסה וסוג המכשיר.
- **דיווחי תקלות אוטומטיים:** הודעת השגיאה, גרסה ומכשיר, בלי מזהה משתמש.
- **אישור תנאים:** נשמרים גרסת המסמכים, זמן האישור, כתובת הרשת והדפדפן - כהוכחה לאישור.
- **רכישות:** חבילה ושדרוג דרך החנויות (כשהתשלומים יופעלו). Morivo לא רואה פרטי תשלום.

# העלאת Morivo לחנויות: המדריך המלא

כל מה שאפשר להכין בלי לשלם ובלי להעלות גרסה כבר מוכן בפרויקט. המדריך הזה הוא מה שנשאר
לעשות, לפי הסדר. כתוב בשבילך, בלי ידע טכני.

---

## מה כבר מוכן

| נושא | מצב |
|---|---|
| אייקון האפליקציה (אייפון, אנדרואיד) ומסכי פתיחה | ✅ בעיצוב Morivo |
| גרסה | ✅ נלקחת אוטומטית מהגרסה של האתר (למשל 1.10.0) |
| הרשאות (מצלמה, גלריה, מיקום, מיקרופון, NFC) | ✅ עם הסבר בעברית ובאנגלית |
| קובץ פרטיות של אפל (Privacy Manifest) | ✅ |
| שאלת ההצפנה של אפל | ✅ נענתה בתוך האפליקציה, לא ישאלו אותך |
| כפתור "חזור" באנדרואיד | ✅ סוגר חלון פתוח, חוזר מסך אחורה, ובמסך הבית ממזער |
| קישורי שיתוף מתוך האפליקציה | ✅ מובילים לאתר החי ולא ל-localhost |
| עמוד מחיקת חשבון ציבורי | ✅ `/account-deletion` |
| עמודי פרטיות ותנאי שימוש | ✅ `/privacy`, `/terms` |
| טקסטים לחנויות (עברית ואנגלית) | ✅ `store/LISTING.md` |
| תשובות לשאלוני הפרטיות | ✅ `store/PRIVACY_ANSWERS.md` |
| צילומי מסך בכל הגדלים (40 תמונות) | ✅ `store/screenshots/` |
| אייקון 512 ותמונת נושא 1024×500 לגוגל | ✅ `store/graphics/` |
| בנייה אוטומטית של אנדרואיד חתום (AAB) | ✅ ממתין למפתח חתימה |
| בנייה והעלאה אוטומטית של אייפון, **בלי מק** | ✅ ממתין לחשבון אפל |
| בדיקה אוטומטית שהאפליקציה לאייפון נבנית | ✅ רצה על כל שינוי |

---

## לפני שמשלמים: 3 החלטות

1. **מזהה האפליקציה `com.morivo.app`.** אחרי הפרסום הראשון אי אפשר לשנות אותו לעולם. אם רוצים
   משהו אחר, זה הזמן להגיד לי.
2. **חשבון פרטי או חשבון של חברה?**
   - **גוגל, חשבון פרטי:** חובה לפני פרסום להריץ "בדיקה סגורה" עם **לפחות 12 בודקים
     במשך 14 ימים רצופים**. כדאי להתחיל לגייס 12 אנשים (משפחה, חברים) כבר עכשיו.
   - **גוגל, חשבון חברה:** פטור מה-12 בודקים, אבל צריך מספר D-U-N-S (חינמי, לוקח כמה ימים
     עד שבועיים) ואימות של החברה.
   - **אפל:** בחשבון פרטי יופיע בחנות השם הפרטי שלך כמפתחת. בחשבון חברה יופיע שם החברה (גם כאן
     צריך D-U-N-S).
3. **מייל לפניות וכתובת האתר:** ב-GitHub → Settings → Secrets and variables → Actions →
   לשונית **Variables** → New repository variable:
   - `NEXT_PUBLIC_CONTACT_EMAIL`: המייל שיופיע בעמודי הפרטיות והמחיקה
   - `NEXT_PUBLIC_PUBLIC_URL`: כתובת האתר (אם יש דומיין משלך, למשל `https://morivo.app`)

   אותם שני משתנים כדאי להוסיף גם ב-Vercel (Settings → Environment Variables), כדי שגם האתר יציג אותם.

---

## גוגל פליי (25$ חד-פעמי)

### שלב 1: חשבון
1. נכנסים ל-https://play.google.com/console, נרשמים ומשלמים 25$.
2. מאמתים זהות (תעודה מזהה) וטלפון. האימות לוקח בין יום לכמה ימים.

### שלב 2: מפתח חתימה (פעם אחת בחיים של האפליקציה)
גוגל דורשת שכל גרסה תהיה חתומה באותו "מפתח העלאה". הכי פשוט: **תבקשי ממני ליצור אותו**. אכין
לך קובץ מפתח וסיסמה ואשלח אותם אלייך ישירות. הם לא נשמרים ב-GitHub, כי ה-repository ציבורי.

אחרי שהם אצלך:
1. **שומרים גיבוי** של הקובץ ושל הסיסמה במקום בטוח (Google Drive פרטי, מנהל סיסמאות).
2. ב-GitHub → Settings → Secrets and variables → Actions → לשונית **Secrets** → New repository secret:
   - `ANDROID_KEYSTORE_BASE64`: התוכן של קובץ הטקסט ששלחתי (מעתיקים את כל הטקסט)
   - `ANDROID_KEYSTORE_PASSWORD`: הסיסמה

> אם המפתח הזה יאבד, אפשר לבקש מגוגל לאפס אותו (בזכות Play App Signing), אבל זה לוקח זמן.
> לכן הגיבוי חשוב.

### שלב 3: בניית הקובץ להעלאה
1. GitHub → לשונית **Actions** → **Android release (Google Play)** → **Run workflow**.
2. אחרי כ-10 דקות נכנסים לריצה → למטה תחת **Artifacts** מורידים את `morivo-play-bundle`
   ופותחים את ה-zip. בפנים יש את `app-release.aab`.

### שלב 4: יצירת האפליקציה ב-Play Console
1. **Create app** → שם: `Morivo` → שפת ברירת מחדל: עברית → App → Free.
2. **Test and release → Testing → Internal testing** → Create new release → מעלים את
   `app-release.aab`. כשגוגל שואלת על **Play App Signing**, מאשרים (ברירת המחדל).
3. מוסיפים את עצמך כבודקת, מתקינים מהקישור שגוגל נותנת ובודקים בטלפון.

### שלב 5: למלא את דף האפליקציה (תפריט "Grow → Store presence" ו-"Policy → App content")
- **Main store listing:** הטקסטים מ-`store/LISTING.md` (עברית). אחר כך **Add translation →
  English** עם הטקסטים באנגלית.
- **Graphics:** App icon = `store/graphics/play-icon-512.png`, Feature graphic =
  `store/graphics/play-feature-graphic-1024x500.png`, Phone screenshots =
  `store/screenshots/google-play/phone/he/` (ובאנגלית מ-`en/`), Tablet = `tablet-10in/`.
- **Privacy policy:** `https://<האתר>/privacy`
- **App access:** "All or some functionality is restricted" → מוסיפים את פרטי חשבון הדמו (ראו
  "חשבון דמו לבודקים" למטה).
- **Ads:** No.
- **Content rating:** ממלאים את השאלון לפי `store/LISTING.md` (טבלת Store settings).
- **Target audience:** 18 ומעלה בלבד.
- **Data safety:** לפי `store/PRIVACY_ANSWERS.md`.
- **Data deletion:** `https://<האתר>/account-deletion`
- **App category:** Travel & Local. מייל ליצירת קשר.

### שלב 6: בדיקה סגורה ופרסום
- **חשבון פרטי:** Testing → **Closed testing** → מעלים את אותו AAB, מוסיפים 12 בודקים לפחות
  (רשימת מיילים), וכולם צריכים ללחוץ על קישור ההצטרפות ולהתקין. אחרי 14 ימים מופיע כפתור
  **Apply for production**.
- **חשבון חברה:** אפשר ישר **Production → Create new release**.
- בדיקת גוגל לוקחת בדרך כלל בין כמה שעות לכמה ימים.

---

## אפל App Store (99$ לשנה)

**לא צריך מק.** הבנייה, החתימה וההעלאה רצות בענן של GitHub.

### שלב 1: חשבון
1. https://developer.apple.com/programs/enroll, מומלץ דרך אפליקציית **Apple Developer** באייפון
   (הכי מהיר לאימות זהות). משלמים 99$.
2. האישור לוקח בין יום ליומיים (בחשבון חברה יותר).

### שלב 2: רישום מזהה האפליקציה
1. https://developer.apple.com/account → **Certificates, IDs & Profiles** → **Identifiers** → **+**.
2. **App IDs → App** → Description: `Morivo`, Bundle ID: **Explicit** → `com.morivo.app`.
3. ברשימת היכולות מסמנים **NFC Tag Reading** → Continue → Register.

### שלב 3: יצירת האפליקציה ב-App Store Connect
1. https://appstoreconnect.apple.com → **Apps** → **+** → **New App**.
2. Platform: iOS. Name: `Morivo`. Primary language: Hebrew. Bundle ID: `com.morivo.app`. SKU: `morivo-ios`.

### שלב 4: מפתח API, כדי ש-GitHub יוכל לבנות ולהעלות בשמך
1. App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API** →
   **Team Keys** → **+**.
2. שם: `GitHub`, Access: **Admin** (חייב Admin כדי שהמערכת תוכל ליצור את תעודת החתימה לבד).
3. מורידים את הקובץ `AuthKey_XXXXXX.p8`. **אפשר להוריד אותו רק פעם אחת**, אז שומרים גיבוי.
4. ב-GitHub → Settings → Secrets and variables → Actions → **Secrets**, מוסיפים 4 סודות:
   - `APPLE_TEAM_ID`: ב-developer.apple.com → Account → **Membership details** → Team ID (10 תווים)
   - `APP_STORE_CONNECT_KEY_ID`: ה-Key ID שמופיע ליד המפתח
   - `APP_STORE_CONNECT_ISSUER_ID`: ה-Issuer ID שמופיע מעל רשימת המפתחות
   - `APP_STORE_CONNECT_API_KEY`: פותחים את קובץ ה-p8 בפנקס רשימות ומעתיקים **את כל הטקסט**,
     כולל השורות `-----BEGIN PRIVATE KEY-----` ו-`-----END PRIVATE KEY-----`

### שלב 5: בנייה והעלאה
1. GitHub → **Actions** → **iOS release (TestFlight / App Store)** → **Run workflow**.
2. אחרי כ-20 דקות הגרסה מופיעה ב-App Store Connect → **TestFlight** (אפל מעבדת אותה עוד 5–30 דקות).
3. מתקינים באייפון את אפליקציית **TestFlight** ובודקים את Morivo על המכשיר.

> את התהליך הזה אי אפשר היה לבדוק עד הסוף בלי חשבון אפל. אם הריצה הראשונה נכשלת, שלחי לי את
> הקישור לריצה ואתקן.

### שלב 6: למלא את דף האפליקציה ב-App Store Connect
- **App Information:** Category = Travel (משנית: Lifestyle). Privacy Policy URL = `https://<האתר>/privacy`.
- **Pricing and Availability:** Free, כל המדינות (או רק ישראל בהתחלה).
- **App Privacy:** לפי `store/PRIVACY_ANSWERS.md`.
- **Age Rating:** ממלאים "None" בכל השאלות → יוצא 4+.
- **הגרסה (1.0 Prepare for Submission):**
  - צילומי מסך: iPhone 6.9" מ-`store/screenshots/app-store/iphone-6.9/he/`, iPad 13" מ-`ipad-13/he/`
  - Promotional Text, Description, Keywords, Support URL: מ-`store/LISTING.md`
  - **Build:** בוחרים את הגרסה שהועלתה מ-TestFlight
  - **App Review Information:** פרטי חשבון הדמו וההערות (ראו למטה)
- להוסיף שפה: למעלה ליד שם השפה → **English (U.S.)** → טקסטים וצילומים באנגלית.
- **Add for Review → Submit.** הבדיקה של אפל לוקחת בדרך כלל 1–3 ימים.

---

## חשבון דמו לבודקים (לשתי החנויות)

הבודקים צריכים לראות את האפליקציה עובדת. לפני ההגשה:
1. יוצרים חשבון מארגן חדש (למשל `review@...` עם סיסמה פשוטה) **בכניסה עם מייל וסיסמה**, לא עם גוגל.
2. יוצרים בו חוויה לדוגמה ומפרסמים אותה. רושמים את קוד ההצטרפות.
3. ממלאים את הנוסח מ-`store/LISTING.md` (חלק "Notes for the App Review team") עם המייל,
   הסיסמה והקוד.
4. לא מוחקים את החשבון הזה כל עוד האפליקציה בחנות: הבודקים חוזרים אליו בכל גרסה.

---

## כל גרסה חדשה מעכשיו

1. אני מעלה את מספר הגרסה בכל שינוי (זה כבר חלק מהעבודה שלי).
2. גוגל: **Actions → Android release → Run workflow** → מורידים את ה-AAB → Play Console →
   Production (או Testing) → Create new release → מעלים.
3. אפל: **Actions → iOS release → Run workflow** → App Store Connect → גרסה חדשה (+ Version) →
   בוחרים Build → Submit.

---

## חשוב לדעת (סיכונים ונקודות פתוחות)

- **אפל ו"אתר בתוך אפליקציה" (סעיף 4.2):** אפל דוחה לפעמים אפליקציות שמרגישות כמו אתר עטוף.
  ל-Morivo יש שימוש במצלמה, סריקת QR, NFC ומיקום, וזה עוזר. אם תגיע דחייה כזו, אפשר להשיב
  לבודקים, ולפעמים להוסיף יכולת "טבעית" (למשל התראות push) ולהגיש שוב.
- **תשלומים:** כרגע כבויים. כשמפעילים אותם, אפל **וגם** גוגל דורשות לגבות על שירות דיגיטלי
  רק דרך מערכת התשלומים שלהן (עמלה של 15–30%). צריך להחליט לפני: לגבות רק באתר ולא להציג
  תשלום בתוך האפליקציות, או לבנות רכישה בתוך האפליקציה.
- **התראות (push):** לא עובדות עדיין בתוך האפליקציות (רק באתר), ולכן הכפתור מוסתר שם. זה שלב
  נפרד שדורש הגדרות ב-Firebase ובחשבון אפל.
- **App Check:** **לא להפעיל אכיפה (Enforce)** ב-Firebase לפני שמגדירים את Play Integrity
  ו-App Attest לאפליקציות. אחרת האפליקציות יפסיקו לעבוד. אגיד לך מתי.
- **כניסה עם גוגל:** מושבתת בתוך האפליקציות (גוגל חוסמת אותה בתוך אפליקציה כזו), ונשארת
  כניסה עם מייל וסיסמה. בזכות זה אפל לא מחייבת "Sign in with Apple".
- **הגבלת מפתח Firebase:** אם פעם הגבלת את מפתח ה-API של Firebase לכתובות אתר מסוימות
  (Google Cloud → Credentials), צריך להוסיף גם `localhost`, כי משם האפליקציות פונות.

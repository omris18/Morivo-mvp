// Privacy policy and terms of use, Hebrew and English. Other app languages show the English
// text (the pages say so). Each section is [heading, paragraphs[]]; a paragraph that is an
// array renders as a bulleted list.
export const LEGAL_UPDATED = "2026-12-02";

export const PRIVACY = {
 en: {
  title: "Privacy policy",
  intro: "Morivo helps organizers turn a trip, a celebration or a day together into small shared missions, and turns the photos and words people add into a memory book. This policy explains what information Morivo handles, why, who processes it for us, and how you can delete it.",
  sections: [
   ["What we collect", [[
    "Organizer account: your email address and display name, when you sign in with Google or with email and a password.",
    "What organizers create: experience titles, dates, destinations, missions, notes, flights, hotels and family details such as the number of adults and children and children's ages.",
    "Participants: the name you type when you join, your progress through the missions, and the photos, videos and written answers you add. Joining needs no email - the app gives your device an anonymous technical ID so you can continue where you left off.",
    "Location: only when you choose to use a location feature (for example, setting a mission's place or confirming you reached it). We do not track your location in the background.",
    "Notifications: if you turn them on, a device token used only to send you this experience's updates.",
    "Technical information: your language and basic service logs needed to keep Morivo running and secure."
   ]]],
   ["How we use it", [[
    "To run the experience: show missions, record progress, and share updates within the group.",
    "To build the memory book from the photos, videos and words added during the experience.",
    "For optional AI features: drafting an experience plan, translating it, and writing the book's story.",
    "For safety: uploaded photos and written answers are checked automatically, and content that breaks the rules is removed.",
    "To send notifications you turned on, including flight status alerts for flights the organizer added.",
    "To prevent abuse and keep the service secure."
   ], "We do not sell personal information and do not use it for advertising."]],
   ["Who processes it for us", [[
    "Google Firebase - database, file storage, sign-in, notifications and server functions.",
    "Vercel - hosting of the website.",
    "OpenAI and Google (Gemini) - generating and translating experience text, writing the memory book story, and automatic moderation of photos and written answers. Only the content needed for the task is sent.",
    "OpenStreetMap (Nominatim) - turning an address an organizer types into a point on the map.",
    "AeroDataBox - flight status for flight numbers an organizer adds.",
    "Booking, map and attraction websites - only when you tap their links; their own privacy policies apply there."
   ], "These providers may process information on servers outside your country, under their own security and data protection commitments."]],
   ["Who can see what", [
    "The organizer sees everything added to their experience. Participants see the experience and, after the trip, the memory book of their group or family. A memory book becomes viewable by others only if the organizer creates a share link - anyone with that link can open it, so share it only with people you trust."
   ]],
   ["Children", [
    "Morivo accounts are for adults (18+). Children can take part in a family experience under the supervision of a parent or the organizer. The organizer is responsible for having the parents' consent before adding a child's name, age or photos. A parent can ask the organizer to remove a child's content at any time, and the organizer can remove it from the experience."
   ]],
   ["Keeping and deleting information", [
    "Information is kept for as long as the experience exists. An organizer can delete an experience from the dashboard, or delete their whole account from the account menu (\"Delete account\"); deleting the account permanently removes every experience the organizer created together with its missions, photos, videos, answers and memory books.",
    "Photos and words a participant added to someone else's experience are part of that experience's book. The organizer can remove them, and you can ask the organizer to do so."
   ]],
   ["Security", [
    "Connections are encrypted, access rules let only authorized people read each experience, and uploads are checked automatically. No system is perfectly secure, so please don't upload anything you would not want the group to see."
   ]],
   ["Your rights", [
    "You can ask to see, correct or delete your information, and object to its use, as provided by the Israeli Privacy Protection Law and, where it applies, the EU General Data Protection Regulation (GDPR). Organizers can do most of this directly in the app; participants can ask their organizer, or contact us."
   ]],
   ["Changes to this policy", [
    "If we change this policy, we will update the date at the top. Significant changes will be shown in the app."
   ]]
  ],
  contact: "Questions or requests about privacy:",
  contactFallback: "Questions or requests about privacy: contact us through the person who organized your experience, or delete your account from the account menu in the app."
 },
 he: {
  title: "מדיניות פרטיות",
  intro: "Morivo עוזרת למארגנים להפוך טיול, חגיגה או יום משותף למשימות קטנות שכולם משתתפים בהן, ולהפוך את התמונות והמילים שכולם מוסיפים לספר זיכרונות. המדיניות הזו מסבירה איזה מידע Morivo מטפלת בו, למה, מי מעבד אותו עבורנו ואיך אפשר למחוק אותו.",
  sections: [
   ["איזה מידע נאסף", [[
    "חשבון מארגן: כתובת אימייל ושם תצוגה, כשנכנסים עם Google או עם אימייל וסיסמה.",
    "מה שהמארגנים יוצרים: שם החוויה, תאריכים, יעדים, משימות, הערות, טיסות, מלונות ופרטי משפחה כמו מספר המבוגרים והילדים וגילי הילדים.",
    "משתתפים: השם שמקלידים בהצטרפות, ההתקדמות במשימות, והתמונות, הסרטונים והתשובות הכתובות שמוסיפים. ההצטרפות לא דורשת אימייל: האפליקציה נותנת למכשיר מזהה טכני אנונימי כדי שאפשר יהיה להמשיך מאותה נקודה.",
    "מיקום: רק כשבוחרים להשתמש באפשרות מיקום (למשל כדי לקבוע את המקום של משימה או לאשר שהגעתם אליו). אנחנו לא עוקבים אחרי המיקום ברקע.",
    "התראות: אם מפעילים אותן, מזהה מכשיר שמשמש רק לשליחת עדכונים של החוויה.",
    "מידע טכני: השפה ויומני שירות בסיסיים שנדרשים כדי להפעיל את Morivo ולשמור עליה מאובטחת."
   ]]],
   ["למה אנחנו משתמשים במידע", [[
    "כדי להפעיל את החוויה: להציג משימות, לשמור התקדמות ולשתף עדכונים בתוך הקבוצה.",
    "כדי לבנות את ספר הזיכרונות מהתמונות, הסרטונים והמילים שנוספו במהלך החוויה.",
    "לאפשרויות הבינה המלאכותית (לבחירתכם): ניסוח תוכנית לחוויה, תרגום שלה וכתיבת הסיפור של הספר.",
    "לבטיחות: תמונות ותשובות כתובות נבדקות אוטומטית, ותוכן שמפר את הכללים מוסר.",
    "כדי לשלוח התראות שהפעלתם, כולל עדכוני סטטוס לטיסות שהמארגן הוסיף.",
    "כדי למנוע שימוש לרעה ולשמור על אבטחת השירות."
   ], "אנחנו לא מוכרים מידע אישי ולא משתמשים בו לפרסום."]],
   ["מי מעבד את המידע עבורנו", [[
    "Google Firebase: מסד נתונים, אחסון קבצים, התחברות, התראות ופונקציות שרת.",
    "Vercel: אחסון האתר.",
    "OpenAI ו-Google (Gemini): ניסוח ותרגום של טקסט החוויה, כתיבת הסיפור של ספר הזיכרונות, ובדיקה אוטומטית של תמונות ותשובות כתובות. נשלח רק התוכן שנדרש למשימה.",
    "OpenStreetMap (Nominatim): הפיכת כתובת שהמארגן מקליד לנקודה במפה.",
    "AeroDataBox: סטטוס טיסות למספרי טיסה שהמארגן הוסיף.",
    "אתרי הזמנות, מפות ואטרקציות: רק כשלוחצים על קישור אליהם, ושם חלה מדיניות הפרטיות שלהם."
   ], "ספקים אלה עשויים לעבד מידע בשרתים מחוץ לישראל, בהתאם להתחייבויות האבטחה והגנת המידע שלהם."]],
   ["מי רואה מה", [
    "המארגן רואה את כל מה שנוסף לחוויה שלו. המשתתפים רואים את החוויה, ואחרי הטיול את ספר הזיכרונות של הקבוצה או המשפחה שלהם. ספר זיכרונות נגיש לאחרים רק אם המארגן יוצר קישור שיתוף. כל מי שמחזיק בקישור יכול לפתוח אותו, ולכן כדאי לשתף אותו רק עם אנשים שאתם סומכים עליהם."
   ]],
   ["ילדים", [
    "חשבונות Morivo מיועדים לבגירים (18+). ילדים יכולים להשתתף בחוויה משפחתית בהשגחת הורה או המארגן. המארגן אחראי לקבל את הסכמת ההורים לפני שהוא מוסיף שם, גיל או תמונות של ילד. הורה יכול לבקש מהמארגן בכל עת להסיר תוכן של ילד, והמארגן יכול להסיר אותו מהחוויה."
   ]],
   ["שמירה ומחיקה של מידע", [
    "המידע נשמר כל עוד החוויה קיימת. מארגן יכול למחוק חוויה מלוח הבקרה, או למחוק את כל החשבון מתפריט החשבון (\"מחיקת החשבון\"). מחיקת החשבון מסירה לצמיתות את כל החוויות שהמארגן יצר, יחד עם המשימות, התמונות, הסרטונים, התשובות וספרי הזיכרונות שלהן.",
    "תמונות ומילים שמשתתף הוסיף לחוויה של מישהו אחר הן חלק מהספר של אותה חוויה. המארגן יכול להסיר אותן, ואפשר לבקש ממנו לעשות זאת."
   ]],
   ["אבטחה", [
    "החיבורים מוצפנים, כללי גישה מאפשרים רק לאנשים המורשים לקרוא כל חוויה, וקבצים שעולים נבדקים אוטומטית. אין מערכת מאובטחת לחלוטין, ולכן אל תעלו דבר שלא הייתם רוצים שהקבוצה תראה."
   ]],
   ["הזכויות שלכם", [
    "אפשר לבקש לעיין במידע, לתקן אותו או למחוק אותו, ולהתנגד לשימוש בו, כפי שקובעים חוק הגנת הפרטיות ותקנותיו, ובמקרים הרלוונטיים גם תקנת הגנת המידע של האיחוד האירופי (GDPR). מארגנים יכולים לעשות את רוב הפעולות האלה בעצמם באפליקציה. משתתפים יכולים לפנות למארגן או אלינו."
   ]],
   ["שינויים במדיניות", [
    "אם נשנה את המדיניות, נעדכן את התאריך שבראש העמוד. שינויים משמעותיים יוצגו באפליקציה."
   ]]
  ],
  contact: "שאלות ובקשות בנושא פרטיות:",
  contactFallback: "שאלות ובקשות בנושא פרטיות: פנו אלינו דרך מי שארגן את החוויה שלכם, או מחקו את החשבון מתפריט החשבון באפליקציה."
 }
};

export const TERMS = {
 en: {
  title: "Terms of use",
  intro: "These terms apply to anyone who uses Morivo - organizers who create experiences and participants who join them. By using Morivo you agree to them.",
  sections: [
   ["The service", [
    "Morivo lets an organizer create an experience with missions, invite participants, follow progress, and turn what everyone adds into a memory book that can be viewed, shared and printed."
   ]],
   ["Accounts", [
    "Organizers must be 18 or older. Keep your sign-in details to yourself; you are responsible for what is done with your account. Participants join with a name and a link or code from the organizer."
   ]],
   ["Your content", [
    "Photos, videos and words you add remain yours. You allow Morivo to store, process (including by the AI and moderation services listed in the privacy policy), display and print them only in order to provide the service to you and your group. Only add content you have the right to share, and only add other people - especially children - with their or their parents' consent."
   ]],
   ["Not allowed", [[
    "Anything illegal, hateful, harassing or sexually explicit, and any sexual or exploitative content involving minors.",
    "Content that infringes someone else's rights, or private details of others without their permission.",
    "Trying to access experiences you were not invited to, or to break, overload or misuse the service."
   ], "We may remove content or close accounts that break these rules."]],
   ["Safety and real-world missions", [
    "Missions happen in the real world. Participants take part at their own discretion and responsibility, and parents remain responsible for their children. Follow local laws and safety instructions, and skip any mission that doesn't feel safe."
   ]],
   ["AI-generated content", [
    "Plans, suggestions, translations and stories written with AI may contain mistakes. Check important details - opening hours, prices, bookings, routes and safety - before relying on them."
   ]],
   ["Payments", [
    "If publishing an experience requires payment, the price is shown before you pay. Payment is handled by a third-party payment provider under its own terms."
   ]],
   ["Third-party links", [
    "Links to booking, map and attraction sites are provided for convenience. Those sites are not operated by Morivo, and any booking you make there is between you and them."
   ]],
   ["Availability and liability", [
    "We work to keep Morivo available and your memories safe, but the service is provided \"as is\" and may occasionally be unavailable. Keep your own copies of anything important - you can download the memory book as a PDF. To the extent the law allows, Morivo is not liable for indirect damages or for loss arising from use of the service."
   ]],
   ["Ending use", [
    "You can stop using Morivo and delete your account at any time from the account menu. We may suspend access that breaks these terms."
   ]],
   ["Changes and law", [
    "We may update these terms; the date at the top shows the latest version. These terms are governed by the laws of the State of Israel, and the competent courts in Tel Aviv-Yafo have exclusive jurisdiction."
   ]]
  ],
  contact: "Questions about these terms:",
  contactFallback: "Questions about these terms: contact us through the person who organized your experience."
 },
 he: {
  title: "תנאי שימוש",
  intro: "התנאים האלה חלים על כל מי שמשתמש ב-Morivo: מארגנים שיוצרים חוויות ומשתתפים שמצטרפים אליהן. השימוש ב-Morivo מהווה הסכמה להם.",
  sections: [
   ["השירות", [
    "Morivo מאפשרת למארגן ליצור חוויה עם משימות, להזמין משתתפים, לעקוב אחרי ההתקדמות ולהפוך את מה שכולם מוסיפים לספר זיכרונות שאפשר לצפות בו, לשתף ולהדפיס."
   ]],
   ["חשבונות", [
    "מארגנים צריכים להיות בני 18 ומעלה. שמרו את פרטי ההתחברות לעצמכם. אתם אחראים למה שנעשה בחשבון שלכם. משתתפים מצטרפים עם שם ועם קישור או קוד מהמארגן."
   ]],
   ["התוכן שלכם", [
    "התמונות, הסרטונים והמילים שאתם מוסיפים נשארים שלכם. אתם מאשרים ל-Morivo לשמור אותם, לעבד אותם (כולל באמצעות שירותי הבינה המלאכותית והבדיקה האוטומטית שמפורטים במדיניות הפרטיות), להציג ולהדפיס אותם, וזאת רק כדי לתת את השירות לכם ולקבוצה שלכם. הוסיפו רק תוכן שמותר לכם לשתף, והוסיפו אנשים אחרים, ובמיוחד ילדים, רק בהסכמתם או בהסכמת הוריהם."
   ]],
   ["מה אסור", [[
    "כל תוכן לא חוקי, מסית, מטריד או בעל אופי מיני מפורש, וכל תוכן מיני או נצלני שמערב קטינים.",
    "תוכן שפוגע בזכויות של אחרים, או פרטים אישיים של אחרים בלי רשותם.",
    "ניסיון להיכנס לחוויות שלא הוזמנתם אליהן, או לשבש, להעמיס או לנצל לרעה את השירות."
   ], "אנחנו רשאים להסיר תוכן או לסגור חשבונות שמפרים את הכללים האלה."]],
   ["בטיחות ומשימות בעולם האמיתי", [
    "המשימות מתקיימות בעולם האמיתי. המשתתפים משתתפים בהן לפי שיקול דעתם ובאחריותם, וההורים נשארים אחראים לילדיהם. הקפידו על החוק המקומי ועל הוראות הבטיחות, ודלגו על כל משימה שלא מרגישה בטוחה."
   ]],
   ["תוכן שנכתב בבינה מלאכותית", [
    "תוכניות, הצעות, תרגומים וסיפורים שנכתבו בעזרת בינה מלאכותית עלולים לכלול טעויות. בדקו פרטים חשובים, כמו שעות פתיחה, מחירים, הזמנות, מסלולים ובטיחות, לפני שאתם מסתמכים עליהם."
   ]],
   ["תשלומים", [
    "אם פרסום חוויה כרוך בתשלום, המחיר מוצג לפני התשלום. התשלום מתבצע אצל ספק תשלומים חיצוני ולפי התנאים שלו."
   ]],
   ["קישורים לאתרים אחרים", [
    "קישורים לאתרי הזמנות, מפות ואטרקציות ניתנים לנוחותכם. האתרים האלה לא מופעלים על ידי Morivo, וכל הזמנה שתבצעו בהם היא ביניכם לבינם."
   ]],
   ["זמינות ואחריות", [
    "אנחנו עושים מאמץ לשמור על Morivo זמינה ועל הזיכרונות שלכם בטוחים, אבל השירות ניתן כמות שהוא (\"AS IS\") ועלול לפעמים לא להיות זמין. שמרו עותק של כל דבר חשוב: אפשר להוריד את ספר הזיכרונות כקובץ PDF. ככל שהדין מאפשר, Morivo לא אחראית לנזקים עקיפים או לאובדן שנובע מהשימוש בשירות."
   ]],
   ["הפסקת השימוש", [
    "אפשר להפסיק להשתמש ב-Morivo ולמחוק את החשבון בכל עת מתפריט החשבון. אנחנו רשאים להשעות גישה שמפרה את התנאים האלה."
   ]],
   ["שינויים ודין חל", [
    "אנחנו רשאים לעדכן את התנאים. התאריך שבראש העמוד מציין את הגרסה האחרונה. על התנאים האלה חלים דיני מדינת ישראל, ולבתי המשפט המוסמכים בתל אביב-יפו סמכות השיפוט הבלעדית."
   ]]
  ],
  contact: "שאלות על התנאים:",
  contactFallback: "שאלות על התנאים: פנו אלינו דרך מי שארגן את החוויה שלכם."
 }
};

// The public "delete your account" page (/account-deletion) - Google Play asks every app that
// has accounts for a web address explaining how to delete one, reachable without the app.
export const DELETION = {
 en: {
  title: "Delete your Morivo account",
  intro: "You can delete your Morivo account and its data yourself at any time, in the app or on the website. Deletion is immediate and permanent.",
  sections: [
   ["How to delete your account", [[
    "Open Morivo - the app, or the website in any browser (the link at the bottom of this page).",
    "Sign in with the same account you use as an organizer.",
    "At the top of the screen, next to \"Signed in as\" and your email address, tap \"Delete account\".",
    "Read the summary and confirm with \"Delete permanently\"."
   ], "If the app asks you to sign in again first, that is a security check: sign out, sign in, and repeat the last step."]],
   ["What is deleted", [[
    "Your sign-in account (email address and display name).",
    "Every experience you created, with its missions, schedule, family details, join codes and messages.",
    "Every photo, video and written answer added to those experiences, and their memory books and share links."
   ], "Nothing is kept in a backup for restoring later, except what the law requires us to keep."]],
   ["Participants who joined without an account", [
    "Joining an experience does not create an account; your name, photos and answers belong to that experience. To remove them, ask the organizer - they can remove your content, or delete the whole experience, from their dashboard. You can also contact us."
   ]],
   ["Deleting only some data", [
    "An organizer can delete a single experience (and everything in it) from the dashboard without deleting the account."
   ]]
  ],
  contact: "Can't sign in, or need help deleting your data? Write to us:",
  contactFallback: "Can't sign in, or need help deleting your data? Contact us through the person who organized your experience."
 },
 he: {
  title: "מחיקת החשבון שלכם ב-Morivo",
  intro: "אפשר למחוק את החשבון ב-Morivo ואת המידע שבו בכל עת, בעצמכם, באפליקציה או באתר. המחיקה מיידית וסופית.",
  sections: [
   ["איך מוחקים את החשבון", [[
    "פתחו את Morivo - באפליקציה, או באתר מכל דפדפן (הקישור בתחתית העמוד).",
    "התחברו עם אותו חשבון שבו אתם מארגנים חוויות.",
    "בראש המסך, ליד כתובת המייל שלכם, לחצו על \"מחיקת החשבון\".",
    "קראו את הסיכום ואשרו ב\"מחיקה לצמיתות\"."
   ], "אם האפליקציה מבקשת להתחבר מחדש לפני המחיקה, זו בדיקת אבטחה: התנתקו, התחברו שוב וחזרו על הצעד האחרון."]],
   ["מה נמחק", [[
    "חשבון ההתחברות (כתובת המייל והשם).",
    "כל החוויות שיצרתם, כולל המשימות, הלו\"ז, פרטי המשפחות, קודי ההצטרפות וההודעות.",
    "כל התמונות, הסרטונים והתשובות שנוספו לחוויות האלה, וספרי הזיכרונות וקישורי השיתוף שלהן."
   ], "לא נשמר עותק לשחזור, מלבד מה שהחוק מחייב אותנו לשמור."]],
   ["משתתפים שהצטרפו בלי חשבון", [
    "הצטרפות לחוויה לא יוצרת חשבון; השם, התמונות והתשובות שלכם שייכים לחוויה. כדי להסיר אותם, פנו למארגן - הוא יכול להסיר את התוכן שלכם או למחוק את כל החוויה מלוח הבקרה. אפשר גם לפנות אלינו."
   ]],
   ["מחיקה של חלק מהמידע", [
    "מארגן יכול למחוק חוויה אחת (וכל מה שבה) מלוח הבקרה, בלי למחוק את החשבון."
   ]]
  ],
  contact: "לא מצליחים להתחבר, או צריכים עזרה במחיקת המידע? כתבו לנו:",
  contactFallback: "לא מצליחים להתחבר, או צריכים עזרה במחיקת המידע? פנו אלינו דרך מי שארגן את החוויה שלכם."
 }
};

// The accessibility statement (/accessibility) - required of Israeli services by the Equal Rights
// for Persons with Disabilities (Service Accessibility Adjustments) Regulations, 2013. Its own date
// (`updated`): changing it does not ask anyone to accept the terms again.
export const ACCESSIBILITY = {
 en: {
  title: "Accessibility statement",
  updated: "2026-12-11",
  intro: "Morivo wants everyone to be able to plan, join and remember experiences, including people with disabilities. We are working to make the website and the apps accessible following Israeli Standard 5568 (based on WCAG 2.0, level AA) and the Equal Rights for Persons with Disabilities (Service Accessibility Adjustments) Regulations, 2013.",
  sections: [
   ["What we have done", [[
    "An accessibility menu on every screen of the website and the apps (the blue icon at the bottom-right): bigger text, reading text aloud, high contrast, grayscale, highlighted links and buttons, a readable font, wider spacing, stopping animations, a big mouse cursor and a strong keyboard focus.",
    "The screens can be used with a keyboard, and work with the screen readers and text-size settings built into phones and computers (VoiceOver, TalkBack, NVDA).",
    "Hebrew is shown right-to-left and other languages left-to-right; the apps are available in nine languages.",
    "Buttons and fields have descriptive labels, and images we create have text alternatives.",
    "Settings in the accessibility menu are kept on the device, so they stay on the next time."
   ]]],
   ["What is not fully accessible yet", [[
    "Photos and videos that participants upload, and some AI-written text, may not have a text description.",
    "Maps, hotel searches and other pages we link to (such as Google Maps and Booking.com) belong to other companies, and their accessibility is their responsibility.",
    "The illustrated family puzzle and the memory book designs are visual; their text content is also available as text in the app."
   ], "We keep improving. If something is hard to use, please tell us - we will look for a solution or another way to get you the service."]],
   ["Contact the accessibility coordinator", ["For accessibility questions, problems or requests, use the ⚠ \"Report a problem\" button in the app (the bottom-right corner) and choose \"A problem or bug\", or write to us at the address below. Please describe the problem, the screen, and the device and browser you use."]]
  ],
  contact: "Accessibility contact:",
  contactFallback: "Accessibility contact: use the ⚠ \"Report a problem\" button at the bottom-right of every screen in Morivo."
 },
 he: {
  title: "הצהרת נגישות",
  updated: "2026-12-11",
  intro: "ב-Morivo אנחנו רוצים שכל אחד יוכל לתכנן חוויה, להצטרף אליה ולשמור ממנה זיכרונות, כולל אנשים עם מוגבלות. אנחנו פועלים להנגיש את האתר והאפליקציות לפי תקן ישראלי 5568 (המבוסס על WCAG 2.0, ברמה AA) ותקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע\"ג-2013.",
  sections: [
   ["מה עשינו", [[
    "תפריט נגישות בכל מסך באתר ובאפליקציות (הסמל הכחול בפינה השמאלית התחתונה): הגדלת טקסט, הקראת טקסט, ניגודיות גבוהה, גווני אפור, הדגשת קישורים וכפתורים, גופן קריא, ריווח רחב, עצירת אנימציות, סמן עכבר גדול והדגשת מיקוד מקלדת.",
    "אפשר להשתמש במסכים עם מקלדת, והם עובדים עם קוראי המסך והגדלת הטקסט המובנים בטלפונים ובמחשבים (VoiceOver, TalkBack, NVDA).",
    "עברית מוצגת מימין לשמאל ושאר השפות משמאל לימין; האפליקציות זמינות בתשע שפות.",
    "לכפתורים ולשדות יש תוויות מתארות, ולתמונות שאנחנו יוצרים יש חלופה טקסטואלית.",
    "ההגדרות בתפריט הנגישות נשמרות במכשיר, ונשארות גם בפעם הבאה."
   ]]],
   ["מה עוד לא נגיש במלואו", [[
    "לתמונות ולסרטונים שמשתתפים מעלים, ולחלק מהטקסטים שכותבת הבינה המלאכותית, ייתכן שאין תיאור טקסטואלי.",
    "מפות, חיפושי מלונות ועמודים אחרים שאנחנו מקשרים אליהם (כמו Google Maps ו-Booking.com) שייכים לחברות אחרות, והנגישות שלהם באחריותן.",
    "הפאזל המשפחתי המאויר ועיצובי ספר הזיכרונות הם חזותיים; התוכן הכתוב שלהם זמין גם כטקסט באפליקציה."
   ], "אנחנו ממשיכים לשפר. אם משהו קשה לשימוש, ספרו לנו - נחפש פתרון או דרך אחרת לתת לכם את השירות."]],
   ["פנייה לרכז הנגישות", ["לשאלות, תקלות או בקשות בנושא נגישות, לחצו על כפתור ⚠ \"דיווח על תקלה\" באפליקציה (בפינה השמאלית התחתונה) ובחרו \"תקלה או באג\", או כתבו לנו לכתובת שלמטה. נשמח אם תתארו את הבעיה, את המסך, ואת המכשיר והדפדפן שבהם אתם משתמשים."]]
  ],
  contact: "פנייה בנושא נגישות:",
  contactFallback: "פנייה בנושא נגישות: דרך כפתור ⚠ \"דיווח על תקלה\" בפינה השמאלית התחתונה של כל מסך ב-Morivo."
 }
};

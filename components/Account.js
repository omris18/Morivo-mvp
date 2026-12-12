"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Capacitor} from "@capacitor/core";
import {firebaseConfigured} from "../lib/firebase";
import {upgradeToEmailAccount, signInWithEmail, sendPasswordReset, signOutUser, signInWithGoogle, signInWithGoogleNative, signInWithAppleNative, deleteMyAccount} from "../lib/morivoData";
import {tx,getDir} from "../lib/i18n";
import {TermsCheckbox} from "./TermsDialog";
import {acceptTermsRemote,recordingAcceptance} from "../lib/terms";

// gate: the sign-in screen in front of the organizer area (components/SignInGate.js) - the same
// form, shown in the page instead of in a window.
export default function Account({user,t,isMaster=false,lang,gate=false}){
 const [mode,setMode]=useState("save");
 // Signing up requires ticking the terms checkbox; the acceptance is recorded once the account exists.
 const [agreed,setAgreed]=useState(false);
 const [open,setOpen]=useState(false);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false);
 const [confirmDelete,setConfirmDelete]=useState(false),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState("");
 const wrapRef=useRef(null);
 // The sign-in / sign-up window is centred over the page (a portal), so Escape closes it here
 // and a tap on the dimmed backdrop closes it there.
 useEffect(()=>{
  if(!open)return;
  function onKey(e){ if(e.key==="Escape") setOpen(false); }
  document.addEventListener("keydown",onKey);
  return ()=>document.removeEventListener("keydown",onKey);
 },[open]);

 if(!firebaseConfigured) return null;
 const a=t.account;

 const isReal = user && user.isAnonymous===false;

 if(isReal){
   return <div className="accountBar accountSignedIn">
     {isMaster&&<span className="masterBadge">{tx(lang,"מנהל מערכת","MASTER")}</span>}
     <span className="accountIdentity">{a.signedInAs} <b dir="ltr">{user.email||user.displayName}</b></span>
     <button onClick={signOutUser}>{a.signOut}</button>
     <button type="button" className="accountDeleteLink" onClick={()=>{setConfirmDelete(true);setDeleteError("")}}>{tx(lang,"מחיקת החשבון","Delete account")}</button>
     {confirmDelete&&typeof document!=="undefined"&&createPortal(<div dir={getDir(lang)} className="accountDeleteOverlay" role="presentation" onClick={()=>!deleting&&setConfirmDelete(false)}>
      <section className="accountDeleteCard" role="alertdialog" aria-modal="true" aria-labelledby="account-delete-title" onClick={e=>e.stopPropagation()}>
       <h3 id="account-delete-title">{tx(lang,"למחוק את החשבון לצמיתות?","Delete your account permanently?")}</h3>
       <p>{tx(lang,"כל החוויות שיצרתם יימחקו, כולל המשימות, התמונות, הסרטונים, התשובות וספרי הזיכרונות שלהן, והמשתתפים לא יוכלו עוד להיכנס אליהן. אי אפשר לבטל את הפעולה.","Every experience you created will be deleted, with its missions, photos, videos, answers and memory books, and participants will no longer be able to open it. This cannot be undone.")}</p>
       {deleteError&&<p className="accountError" role="alert">{deleteError}</p>}
       <div className="accountDeleteActions">
        <button type="button" disabled={deleting} onClick={()=>setConfirmDelete(false)}>{tx(lang,"ביטול","Cancel")}</button>
        <button type="button" className="accountDeleteConfirm" disabled={deleting} onClick={async()=>{setDeleting(true);setDeleteError("");try{await deleteMyAccount();window.location.reload()}catch(e){setDeleteError(e?.code==="functions/unauthenticated"||/recent/i.test(e?.message||"")?tx(lang,"מטעמי אבטחה, התנתקו, התחברו שוב ונסו שוב.","For security, sign out, sign in again and try again."):tx(lang,"המחיקה לא הושלמה. נסו שוב בעוד רגע.","Deletion did not finish. Please try again in a moment."));setDeleting(false)}}}>{deleting?tx(lang,"מוחקים…","Deleting…"):tx(lang,"מחיקה לצמיתות","Delete permanently")}</button>
       </div>
      </section>
     </div>,document.body)}
   </div>;
 }

 // In the apps Google's web sign-in can't run inside the WebView, so the native Google SDK signs
 // in instead (lib/morivoData.js signInWithGoogleNative) - the same account as on the website.
 // Sign in with Apple is offered on iPhone (Apple's guideline 4.8, since Google is offered).
 const nativeApp = typeof window!=="undefined" && Capacitor.isNativePlatform();
 const iosApp = nativeApp && Capacitor.getPlatform()==="ios";
 const signInError=e=>{
   const code=String(e?.code||"");
   if(/cancel/i.test(code)||/cancel/i.test(e?.message||""))return "";
   if(code==="auth/account-exists-with-different-credential"||code==="auth/email-already-in-use")return tx(lang,"כבר יש חשבון עם המייל הזה. התחברו בדרך שבה נרשמתם (למשל מייל וסיסמה).","There's already an account with this email. Sign in the way you signed up (for example, email and password).");
   if(code==="auth/network-request-failed")return tx(lang,"אין חיבור כרגע. בדקו את האינטרנט ונסו שוב.","No connection right now. Check your internet and try again.");
   return tx(lang,"ההתחברות לא הצליחה. נסו שוב.","Sign-in didn't work. Please try again.");
 };
 const needsAgreement=()=>{if(mode==="save"&&!agreed){setError(tx(lang,"כדי להירשם יש לסמן שקראתם ואתם מאשרים את תנאי השימוש ומדיניות הפרטיות.","To sign up, tick that you have read and agree to the terms of use and privacy policy."));document.getElementById("account-terms")?.focus();return true}return false};
 const recordSignup=()=>{if(mode==="save")recordingAcceptance(acceptTermsRemote("signup")).catch(()=>{})};
 async function apple(){
   if(busy||!iosApp)return;
   setError("");if(needsAgreement())return;setBusy(true);
   try{ await signInWithAppleNative(); recordSignup(); }
   catch(e){ setError(signInError(e)); }
   finally{ setBusy(false); }
 }

 // Email sign-in / sign-up errors in words people understand (not Firebase's codes).
 const emailError=e=>{
   const code=String(e?.code||"");
   if(["auth/invalid-credential","auth/wrong-password","auth/user-not-found","auth/invalid-login-credentials"].includes(code))return tx(lang,"המייל או הסיסמה לא נכונים.","The email or password is incorrect.");
   if(code==="auth/weak-password")return tx(lang,"בחרו סיסמה של 6 תווים לפחות.","Choose a password of at least 6 characters.");
   if(code==="auth/invalid-email"||code==="auth/missing-email")return tx(lang,"כתובת המייל לא נראית תקינה.","That email address doesn't look right.");
   if(code==="auth/too-many-requests")return tx(lang,"יותר מדי ניסיונות. חכו כמה דקות ונסו שוב.","Too many attempts. Wait a few minutes and try again.");
   return signInError(e)||tx(lang,"ההתחברות לא הצליחה. נסו שוב.","Sign-in didn't work. Please try again.");
 };
 async function forgot(){
   if(busy)return;
   setError("");setNotice("");
   if(!email.trim()){setError(tx(lang,"כתבו למעלה את כתובת המייל, ואז לחצו שוב על \"שכחתי סיסמה\".","Type your email address above, then tap \"Forgot password?\" again."));document.querySelector(".accountForm input[name=email]")?.focus();return;}
   setBusy(true);
   try{await sendPasswordReset(email.trim(),lang);setNotice(tx(lang,"אם יש חשבון עם המייל הזה, שלחנו אליו קישור לבחירת סיסמה חדשה. כדאי לבדוק גם בתיקיית הספאם.","If there's an account with this email, we've sent it a link to choose a new password. Check the spam folder too."));}
   catch(e){const c=String(e?.code||"");setError(/invalid-email|missing-email|too-many|network/.test(c)?emailError(e):tx(lang,"לא הצלחנו לשלוח את הקישור. נסו שוב בעוד רגע.","We couldn't send the link. Please try again in a moment."));}
   finally{setBusy(false);}
 }

 async function submit(event){
   event.preventDefault();
   if(busy)return;
   setError("");setNotice("");
   if(!email.trim()||!password.trim())return setError(a.enterEmailPassword);
   if(needsAgreement())return;
   setBusy(true);
   try{
     if(mode==="save"){await upgradeToEmailAccount(email.trim(),password);recordSignup();}
     else await signInWithEmail(email.trim(),password);
   }catch(e){setError(emailError(e))}finally{setBusy(false)}
 }

 async function google(){
   if(busy)return;
   setError("");
   if(needsAgreement())return;
   setBusy(true);
   try{ if(nativeApp)await signInWithGoogleNative(); else await signInWithGoogle(); recordSignup(); }
   catch(e){ if(e.code!=="auth/popup-closed-by-user") setError(nativeApp?signInError(e):e.message); }
   finally{ setBusy(false); }
 }

 // Two clear doors: "Sign in" for people who already used Morivo (here or in an earlier
 // experience), "Sign up" for new people - signing up keeps everything made as a guest.
 const openAs=m=>{setMode(m);setError("");setOpen(true)};
 const signUp=mode==="save";
 const panel=(
  <section className={"accountBar accountGuest accountPanel"+(gate?" accountPanelInline":"")} role={gate?undefined:"dialog"} aria-modal={gate?undefined:"true"} aria-labelledby="account-panel-title" onClick={e=>e.stopPropagation()}>
   {!gate&&<button type="button" className="accountPanelClose" aria-label={tx(lang,"סגירה","Close")} disabled={busy} onClick={()=>setOpen(false)}>✕</button>}
   <div className="accountIntro">
    <span className="accountMark" aria-hidden="true">✦</span>
    <div>
     <h3 id="account-panel-title">{signUp?tx(lang,"הרשמה","Sign up"):a.signIn}</h3>
     <span className="accountMessage">{signUp?tx(lang,"חשבון חינמי: כל מה שיצרתם עד עכשיו נשמר בו, ואפשר להיכנס אליו מכל מכשיר.","A free account: everything you made so far is kept in it, and you can open it on any device."):tx(lang,"כבר הייתם ב-Morivo, באתר או באפליקציה? התחברו כדי לראות את החוויות שלכם.","Used Morivo before, on the site or in the app? Sign in to see your experiences.")}</span>
    </div>
   </div>
   <form className="accountForm" onSubmit={submit}>
    {signUp&&<TermsCheckbox lang={lang} checked={agreed} onChange={v=>{setAgreed(v);if(v)setError("")}} id="account-terms"/>}
    {iosApp&&<button className="accountApple" type="button" disabled={busy} onClick={apple}><span aria-hidden="true"></span>{tx(lang,"המשך עם Apple","Continue with Apple")}</button>}
    <button className="accountGoogle" type="button" disabled={busy} onClick={google}>{a.continueGoogle}</button>
    <div className="accountOr"><span>{tx(lang,"או עם אימייל","or with email")}</span></div>
    <label className="accountField">
     <span>{a.email}</span>
     <input name="email" type="email" dir="ltr" autoComplete="email" placeholder={a.email} required disabled={busy} value={email} onChange={e=>setEmail(e.target.value)}/>
    </label>
    <label className="accountField">
     <span>{a.password}</span>
     <input name="password" type="password" dir="ltr" autoComplete={signUp?"new-password":"current-password"} placeholder={a.password} required disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/>
    </label>
    {!signUp&&<button type="button" className="accountForgot" disabled={busy} onClick={forgot}>{tx(lang,"שכחתי סיסמה","Forgot password?")}</button>}
    <button className="primary" type="submit" disabled={busy}>{busy?a.working:signUp?tx(lang,"יצירת חשבון","Create account"):a.signIn}</button>
   </form>
   {error&&<p className="accountError" role="alert">{error}</p>}
   {notice&&<p className="accountNotice" role="status">{notice}</p>}
   <button className="accountSwitch" type="button" disabled={busy} onClick={()=>{setMode(signUp?"signin":"save");setError("");setNotice("");}}>{signUp?a.alreadyHaveAccount:a.newHere}</button>
   {!signUp&&<p className="legalConsent">{tx(lang,"בכניסה הראשונה תתבקשו לאשר את תנאי השימוש ומדיניות הפרטיות.","On your first sign-in you will be asked to accept the terms of use and privacy policy.")}</p>}
  </section>
 );
 if(gate)return panel;
 return <div className="accountWrap" ref={wrapRef}>
  <div className="accountDoors">
   <button type="button" className="accountTrigger" aria-haspopup="dialog" onClick={()=>openAs("signin")}>{a.signIn}</button>
   <button type="button" className="accountTrigger accountTriggerMain" aria-haspopup="dialog" onClick={()=>openAs("save")}>{tx(lang,"הרשמה","Sign up")}</button>
  </div>
  {open&&typeof document!=="undefined"&&createPortal(<div dir={getDir(lang)} className="accountOverlay" role="presentation" onClick={()=>!busy&&setOpen(false)}>
  {panel}
  </div>,document.body)}
 </div>;
}

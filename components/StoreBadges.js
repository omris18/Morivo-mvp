"use client";
// "Get the app" buttons for Google Play and the App Store - on the website only (never inside
// the apps themselves). Until the apps are published they are shown but disabled ("Coming
// soon"); each one turns into a real link once its store address is configured:
// NEXT_PUBLIC_PLAY_STORE_URL / NEXT_PUBLIC_APP_STORE_URL (Vercel). When the apps are live, Apple
// and Google ask for their official badge artwork in marketing - swap the drawings below then.
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { tx } from "../lib/i18n";

export const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || "";
export const APPLE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "";

export const PlayIcon = () => <svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true"><path d="M1 1.2 12.3 11 1 20.8c-.4-.3-.6-.8-.6-1.4V2.6c0-.6.2-1.1.6-1.4z" fill="#34a853"/><path d="m16.1 7.6-3.8 3.4L1 1.2c.5-.4 1.2-.4 1.9 0z" fill="#fbbc04"/><path d="M16.1 14.4 2.9 21c-.7.4-1.4.3-1.9-.2L12.3 11z" fill="#ea4335"/><path d="M16.1 7.6 19 9.3c1.3.8 1.3 2.6 0 3.4l-2.9 1.7-3.8-3.4z" fill="#4285f4"/></svg>;
export const AppleIcon = () => <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true"><path fill="currentColor" d="M14.9 11.7c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-1.9-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.8C4.6 6.1 3 7.1 2.1 8.6.3 11.7 1.6 16.4 3.4 18.9c.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.8-1.1-2.8-4.4zM12.4 4.3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>;

function Badge({ href, icon, small, big, soon }) {
  const body = <><span className="storeBadgeIcon">{icon}</span><span className="storeBadgeText"><small>{small}</small><b>{big}</b></span></>;
  return href
    ? <a className="storeBadge" href={href} target="_blank" rel="noopener noreferrer">{body}</a>
    : <span className="storeBadge disabled" aria-disabled="true" title={soon}>{body}</span>;
}

export default function StoreBadges({ lang }) {
  // Rendered only after mount: the static site can't know on the server whether it runs in an app.
  const [web, setWeb] = useState(false);
  useEffect(() => { setWeb(!Capacitor.isNativePlatform()); }, []);
  if (!web) return null;
  const soon = tx(lang, "בקרוב", "Coming soon");
  return <div className="storeBadges" role="group" aria-label={tx(lang, "הורדת האפליקציה", "Get the app")}>
    <Badge href={PLAY_URL} icon={<PlayIcon/>} small={PLAY_URL ? tx(lang, "זמין ב-", "Get it on") : soon} big="Google Play" soon={soon}/>
    <Badge href={APPLE_URL} icon={<AppleIcon/>} small={APPLE_URL ? tx(lang, "הורדה מ-", "Download on the") : soon} big="App Store" soon={soon}/>
  </div>;
}

"use client";
// Android's back button/gesture inside the installed app. Without a handler it closes the whole
// app from any screen; this makes it behave like people expect from an app:
// 1. an open window (mission, poll, confirmation...) closes first,
// 2. then an inner screen (Studio, Runtime, the memory book...) returns to its parent screen,
// 3. on a home screen the app goes to the background (and stays where it was).

// The screen back leads to, or null on a home screen.
export function backTarget(view) {
  if (view === "family") return "studio";
  // An experience's screens step back to its hub, the hub to the list of experiences.
  if (["studio", "runtime", "memory"].includes(view)) return "hub";
  if (["hub", "ai", "master"].includes(view)) return "dashboard";
  return null; // dashboard, participant, portal, public memory book
}

const visible = el => !!el && el.getClientRects().length > 0;

// Closes the top-most open window, the way a person would: its own close button, else a tap
// on the dimmed backdrop, else Escape. Returns true when there was a window to close.
export function closeTopOverlay(doc = document) {
  const open = [...doc.querySelectorAll('[role="dialog"],[role="alertdialog"],[aria-modal="true"]')].filter(visible);
  const top = open[open.length - 1];
  if (!top) return false;
  const close = [...top.querySelectorAll("button")].find(b =>
    visible(b) && (/close/i.test(b.className) || /^[×✕✖]$/.test((b.textContent || "").trim())));
  if (close) { close.click(); return true; }
  // Windows close when their backdrop - the dialog element itself, or the overlay around a
  // card that stops clicks - is tapped.
  const backdrop = top.getAttribute("role") === "alertdialog" ? top.parentElement : top;
  backdrop?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  setTimeout(() => {
    if (top.isConnected && visible(top)) doc.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  }, 80);
  return true;
}

// Installs the handler on Android; a no-op on the web and on iOS (which has no back button).
// Returns a cleanup function.
export function installNativeBack({ getView, setView }) {
  let handle, cancelled = false;
  (async () => {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    const { App } = await import("@capacitor/app");
    const h = await App.addListener("backButton", () => {
      if (closeTopOverlay()) return;
      const target = backTarget(getView());
      if (target) setView(target);
      else App.minimizeApp();
    });
    if (cancelled) h.remove(); else handle = h;
  })().catch(e => console.warn("back button", e));
  return () => { cancelled = true; handle?.remove(); };
}

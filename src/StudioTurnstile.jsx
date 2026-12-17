import { useEffect, useRef, useState } from "react";

let scriptPromise;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile unavailable"));
    script.onerror = () => { script.remove(); reject(new Error("Turnstile unavailable")); };
    document.head.appendChild(script);
  }).catch(error => { scriptPromise = undefined; throw error; });
  return scriptPromise;
}
export default function StudioTurnstile({ onToken }) {
  const ref = useRef(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true, widget, api;
    onToken("");
    const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
    if (!sitekey) { setError(true); return; }
    loadTurnstile().then(instance => {
      if (!active) return;
      api = instance;
      widget = api.render(ref.current, {
        sitekey, action: "visual_ai", theme: "dark", appearance: "interaction-only",
        callback: token => { if (active) { setError(false); onToken(token); } },
        "expired-callback": () => { if (active) onToken(""); },
        "error-callback": () => { if (active) { onToken(""); setError(true); } },
      });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (api && widget !== undefined) api.remove(widget); onToken(""); };
  }, [onToken]);
  return <><div ref={ref} />{error && <span>Security verification unavailable. Reload to retry.</span>}</>;
}

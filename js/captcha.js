/* Cloudflare Turnstile — the bot check of the shared Supabase project "Personal Websites".
   One widget and one site key serve every site that signs in (Shakkil, the portfolio, Maha, Noja):
   Supabase holds a single secret. Supabase asks for a token on a password sign-in, a sign-up, an
   emailed code or link, and a password reset; reading data, refreshing a session and opening an email
   link need none. Without a token the call still goes out: Supabase refuses it only while its CAPTCHA
   protection is on, so a blocked or failed widget never hangs the form.
   The same code lives in Shakkil's src/lib/account/captcha.ts; keep the copies in step. */

export const TURNSTILE_SITE_KEY = "0x4AAAAAAGtcl3ImlzG9DZ0F";
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const WAIT_MS = 15000;

let loading = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise(resolve => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve(window.turnstile || null);
    s.onerror = () => { loading = null; resolve(null); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Supabase refused the call because the check gave no valid token. */
export const isCaptchaError = e => !!e && (e.code === "captcha_failed" || /captcha/i.test(e.message || ""));

/** Renders the check into `el` (invisible unless it needs a click). withToken(f) runs one auth call with a
    fresh token (undefined if the widget could not give one) and asks for the next: a token works once. */
export function mountCaptcha(el, language = "auto", siteKey = TURNSTILE_SITE_KEY) {
  let token = "", failed = !siteKey, removed = false, id = null, ts = null, waiting = [];
  const settle = t => { token = t || ""; const w = waiting; waiting = []; w.forEach(f => f(t)); };
  if (siteKey) loadTurnstile().then(t => {
    if (removed) return;
    if (!t) { failed = true; settle(undefined); return; }
    ts = t;
    id = t.render(el, {
      sitekey: siteKey, language, appearance: "interaction-only",
      callback: t2 => { failed = false; settle(t2); },
      "expired-callback": () => { token = ""; },
      "error-callback": () => { failed = true; settle(undefined); },
    });
  });
  const next = () => token ? Promise.resolve(token) : failed ? Promise.resolve(undefined)
    : new Promise(resolve => { waiting.push(resolve); setTimeout(() => resolve(undefined), WAIT_MS); });
  return {
    async withToken(f) {
      const t = await next();
      token = "";
      if (ts && id) ts.reset(id);
      return f(t);
    },
    remove() { removed = true; if (ts && id) ts.remove(id); },
  };
}

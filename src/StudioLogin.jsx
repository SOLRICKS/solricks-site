import { useEffect, useRef, useState } from "react";
import { auth, signInWithEmail } from "./firebase";
import {
  cancelStudioPasskey,
  enrollStudioPasskey,
  getStudioPasskeyCount,
  passkeyErrorMessage,
  signInWithStudioPasskey,
  supportsStudioPasskeys,
} from "./studioPasskeys";

export default function StudioLogin({ apiBase, authLoading, onClose, onSignedIn }) {
  const [mode, setMode] = useState("passkey");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupRequested, setSetupRequested] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [setupComplete, setSetupComplete] = useState(false);
  const operation = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      operation.current?.abort();
      cancelStudioPasskey();
    };
  }, []);

  function begin(kind) {
    if (operation.current || authLoading) return null;
    const controller = new AbortController();
    operation.current = controller;
    setError("");
    setBusy(kind);
    return controller;
  }

  function finish(controller) {
    if (operation.current === controller) operation.current = null;
    if (mounted.current) setBusy("");
  }

  function switchMode(next) {
    if (operation.current) return;
    setError("");
    setPassword("");
    setMode(next);
  }

  async function handlePasskey(phone) {
    const controller = begin(phone ? "phone" : "passkey");
    if (!controller) return;
    try {
      await signInWithStudioPasskey(apiBase, phone, controller.signal);
      if (mounted.current && !controller.signal.aborted) onSignedIn();
    } catch (err) {
      if (mounted.current && !controller.signal.aborted) setError(passkeyErrorMessage(err));
    } finally {
      finish(controller);
    }
  }

  async function handleEmail(event) {
    event.preventDefault();
    const controller = begin("email");
    if (!controller) return;
    try {
      const { user } = await signInWithEmail(email.trim(), password);
      if (!mounted.current || controller.signal.aborted) return;
      setPassword("");
      // Never lock out existing users when the optional passkey service is down.
      let count = null;
      if (supportsStudioPasskeys()) {
        try {
          count = await getStudioPasskeyCount(apiBase, user, controller.signal);
        } catch {
          // Email/password authentication remains independent of the passkey API.
        }
      }
      if (!mounted.current || controller.signal.aborted) return;
      if (count !== null && (count === 0 || setupRequested)) {
        setMode("setup");
      } else {
        onSignedIn();
      }
    } catch (err) {
      if (mounted.current && !controller.signal.aborted) {
        if (err.code === "auth/network-request-failed") setError("Network error. Please try again.");
        else if (err.code === "auth/too-many-requests") setError("Too many attempts. Please try again later.");
        else setError("Unable to sign in. Check your credentials or contact Solricks.");
      }
    } finally {
      finish(controller);
    }
  }

  async function handleEnroll(phone) {
    const controller = begin(phone ? "setup-phone" : "setup");
    if (!controller) return;
    try {
      if (!auth.currentUser) throw new Error("Sign in with email and password first.");
      await enrollStudioPasskey(apiBase, auth.currentUser, phone, controller.signal);
      if (mounted.current && !controller.signal.aborted) setSetupComplete(true);
    } catch (err) {
      if (mounted.current && !controller.signal.aborted) setError(passkeyErrorMessage(err));
    } finally {
      finish(controller);
    }
  }

  const disabled = authLoading || Boolean(busy);

  return (
    <section className="login-section site-view is-active" id="login" data-page="login">
      <div className="login-bg" aria-hidden="true" />
      <div className="login-shell">
        <div className="login-card studio-passkey-card">
          <button className="login-close-button" type="button" onClick={onClose} aria-label="Close login">×</button>
          <span className="login-kicker">SOLRICKS STUDIO</span>
          <h1>{mode === "setup" ? (setupComplete ? "Passkey ready." : "Set up passkey.") : "Sign in."}</h1>
          <p>
            {mode === "setup"
              ? (setupComplete ? "Your passkey is registered to your Studio account." : "Use your verified device to sign in next time.")
              : "Access is by invitation only."}
          </p>

          {mode === "passkey" && (
            <div className="studio-passkey-actions">
              <button className="email-login-submit studio-passkey-button" type="button" disabled={disabled}
                onClick={() => handlePasskey(false)}>
                <i className="fa-solid fa-fingerprint" aria-hidden="true" />
                <span>{busy === "passkey" ? "Waiting for passkey..." : "Sign in with passkey"}</span>
              </button>
              <button className="studio-passkey-button studio-passkey-secondary" type="button" disabled={disabled}
                onClick={() => handlePasskey(true)}>
                <i className="fa-solid fa-qrcode" aria-hidden="true" />
                <span>{busy === "phone" ? "Waiting for your phone..." : "Sign in with your phone"}</span>
              </button>
              {error && <div className="email-login-error" role="alert">{error}</div>}
              {busy === "phone" && <small className="studio-passkey-help">Choose your phone or scan the QR code in your device's sign-in prompt.</small>}
              <div className="studio-login-alternative">
                <button className="email-login-switch" type="button" disabled={disabled}
                  onClick={() => switchMode("email")}>Use email and password instead</button>
              </div>
            </div>
          )}

          {mode === "email" && (
            <form className="email-login-form" onSubmit={handleEmail}>
              <label>
                <span>Email</span>
                <input type="email" value={email} onChange={event => setEmail(event.target.value)}
                  placeholder="Email address" autoComplete="username" required disabled={disabled} />
              </label>
              <label>
                <span>Password</span>
                <input type="password" value={password} onChange={event => setPassword(event.target.value)}
                  placeholder="Password" autoComplete="current-password" required disabled={disabled} />
              </label>
              {supportsStudioPasskeys() && (
                <label className="studio-passkey-setup-choice">
                  <input type="checkbox" checked={setupRequested} disabled={disabled}
                    onChange={event => setSetupRequested(event.target.checked)} />
                  <span>Set up a passkey after sign-in</span>
                </label>
              )}
              {error && <div className="email-login-error" role="alert">{error}</div>}
              <button className="email-login-submit" type="submit" disabled={disabled}>
                {busy === "email" ? "Signing in..." : "Sign in"}
              </button>
              <div className="studio-login-alternative">
                <button className="email-login-switch" type="button" disabled={disabled}
                  onClick={() => switchMode("passkey")}>Back to passkey sign-in</button>
              </div>
            </form>
          )}

          {mode === "setup" && (
            <div className="studio-passkey-actions">
              {!setupComplete && (
                <>
                  <button className="email-login-submit studio-passkey-button" type="button" disabled={disabled}
                    onClick={() => handleEnroll(false)}>
                    <i className="fa-solid fa-fingerprint" aria-hidden="true" />
                    <span>{busy === "setup" ? "Waiting for your device..." : "Create passkey"}</span>
                  </button>
                  <button className="studio-passkey-button studio-passkey-secondary" type="button" disabled={disabled}
                    onClick={() => handleEnroll(true)}>
                    <i className="fa-solid fa-qrcode" aria-hidden="true" />
                    <span>{busy === "setup-phone" ? "Waiting for your phone..." : "Create on your phone"}</span>
                  </button>
                </>
              )}
              {error && <div className="email-login-error" role="alert">{error}</div>}
              <button className={setupComplete ? "email-login-submit" : "email-login-switch"} type="button" disabled={disabled}
                onClick={onSignedIn}>{setupComplete ? "Continue to Studio" : "Continue without passkey"}</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

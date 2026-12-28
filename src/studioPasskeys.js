import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnAbortService,
} from "@simplewebauthn/browser";
import { auth, signInWithStudioToken, signOutAccount } from "./firebase";

export function supportsStudioPasskeys() {
  return window.isSecureContext && browserSupportsWebAuthn();
}

export function cancelStudioPasskey() {
  WebAuthnAbortService.cancelCeremony();
}

async function post(apiBase, endpoint, body, { token, signal, timeout = 12_000 } = {}) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, "")}/api/studio/passkeys/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      throw new Error(result?.error || "Passkey service unavailable. Use email and password instead.");
    }
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function checkCancellation(signal) {
  if (signal?.aborted) throw new DOMException("Canceled", "AbortError");
}

export async function getStudioPasskeyCount(apiBase, user, signal) {
  const token = await user.getIdToken();
  const result = await post(apiBase, "registration/status", {}, { token, signal, timeout: 6000 });
  return result.count;
}

export async function enrollStudioPasskey(apiBase, user, phone, signal) {
  if (!supportsStudioPasskeys()) throw new Error("Passkeys are not supported in this browser.");
  const token = await user.getIdToken();
  const { ceremonyId, options } = await post(apiBase, "registration/options", { phone }, { token, signal });
  checkCancellation(signal);
  const response = await startRegistration({ optionsJSON: options });
  checkCancellation(signal);
  const result = await post(apiBase, "registration/verify", { ceremonyId, response }, { token, signal });
  if (!result.verified) throw new Error("Unable to register this passkey.");
}

export async function signInWithStudioPasskey(apiBase, phone, signal) {
  if (!supportsStudioPasskeys()) throw new Error("Passkeys are not supported in this browser.");
  const { ceremonyId, options } = await post(apiBase, "authentication/options", { phone }, { signal });
  checkCancellation(signal);
  const response = await startAuthentication({ optionsJSON: options });
  checkCancellation(signal);
  const result = await post(apiBase, "authentication/verify", { ceremonyId, response }, { signal });
  checkCancellation(signal);
  if (!result.verified || typeof result.customToken !== "string") {
    throw new Error("Unable to verify this passkey.");
  }
  const { user } = await signInWithStudioToken(result.customToken);
  // Custom-token sign-in must resolve to an existing, password-linked Studio account.
  if (!user.providerData.some(provider => provider.providerId === "password")) {
    if (auth.currentUser?.uid === user.uid) await signOutAccount();
    throw new Error("This account is not authorized to access Studio.");
  }
  return user;
}

export function passkeyErrorMessage(error) {
  if (error?.name === "NotAllowedError" || error?.name === "AbortError" ||
      error?.code === "ERROR_CEREMONY_ABORTED" ||
      error?.code === "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY") {
    return "Passkey verification was canceled or not available. Please try again or use email and password.";
  }
  if (error?.name === "TypeError" || error?.code?.startsWith("auth/")) {
    return "Unable to complete passkey sign-in. Please try again or use email and password.";
  }
  return error?.message || "Unable to complete passkey verification.";
}

import { supabase, authCallback } from "../api/supabase";
import { API_BASE } from "../api/client";

export type Account = {
  id: string;
  username: string;
  role: "buyer" | "seller" | "partner" | "admin";
  status: string;
};
export const destinations = {
  buyer: "/buyer/shop",
  seller: "/seller",
  partner: "/partner",
  admin: "/admin",
} as const;
export function authMessage(error: unknown): string {
  const raw =
    typeof error === "object" && error && "message" in error
      ? String(error.message)
      : String(error ?? "");
  if (/rate.limit|too many|over_email_send_rate_limit/i.test(raw))
    return "Too many requests. Please try again later.";
  if (/email not confirmed/i.test(raw))
    return "Please verify your email before signing in. Check your inbox and spam folder.";
  if (/invalid login credentials/i.test(raw))
    return "Incorrect email or password.";
  if (/timed out|timeout|abort/i.test(raw))
    return "The server is taking longer than expected. Try signing in to check whether setup completed.";
  if (/expired|otp_expired/i.test(raw))
    return "This link has expired. Request a new link.";
  return raw || "Something went wrong. Please try again.";
}
export function clearAccountCache() {
  try {
    sessionStorage.removeItem("hapag-verified-account");
    sessionStorage.removeItem("hapag-idle");
  } catch {
    /* storage unavailable */
  }
}
export async function endLocalSession() {
  clearAccountCache();
  await supabase.auth.signOut({ scope: "local" });
}
function detail(body: any, fallback: string): string {
  if (typeof body?.detail === "string") return body.detail;
  if (Array.isArray(body?.detail))
    return body.detail
      .map(
        (x: any) =>
          `${x.loc?.slice(1).join(".") || "Field"}: ${x.msg || "Invalid value"}`,
      )
      .join("; ");
  return fallback;
}
/** Use the backend's authoritative role/status; never grant access from signup metadata. */
export async function finishAccount(
  token: string,
  profile: unknown,
  progress: (message: string) => void = () => {},
): Promise<Account> {
  if (!API_BASE) throw new Error("Backend API URL is not configured.");
  const headers = { Authorization: `Bearer ${token}` };
  const call = async (path: string, body?: unknown) => {
    const response = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers:
        body === undefined
          ? headers
          : { ...headers, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(90000),
    });
    return { response, body: await response.json().catch(() => null) };
  };
  let result = await call("/me");
  if (
    result.response.status === 403 &&
    result.body?.detail === "profile_missing"
  ) {
    if (!profile || typeof profile !== "object" || Array.isArray(profile))
      throw new Error(
        "Your email is verified, but your account details are missing. Contact the Hapag team for help completing setup.",
      );
    progress("Finishing your account setup…");
    let failure: unknown;
    try {
      const created = await call("/me/profile", profile);
      // A successful creation response already contains the authoritative profile.
      if (created.response.ok) result = created;
      else {
        failure = new Error(
          detail(created.body, "Account setup could not be completed."),
        );
      }
    } catch (error) {
      failure = error;
    }
    if (failure) {
      progress("Checking whether account setup completed…");
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt)
          await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
        try {
          result = await call("/me");
          if (result.response.ok) break;
        } catch {
          /* recheck, do not repeat creation */
        }
      }
      if (!result.response.ok) throw failure;
    }
  }
  if (!result.response.ok)
    throw new Error(detail(result.body, "Could not load your account."));
  const a = result.body;
  if (
    !a?.id ||
    !a.username ||
    !Object.prototype.hasOwnProperty.call(destinations, a.role) ||
    typeof a.status !== "string"
  )
    throw new Error("Backend returned incomplete account information.");
  return a as Account;
}
/** Accept only the actual link session, not a pre-existing logged-in account. */
export async function linkSession(type: "signup" | "recovery") {
  if (
    authCallback.error ||
    authCallback.type !== type ||
    !authCallback.accessToken
  )
    return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.access_token !== authCallback.accessToken)
    return null;
  return data.session;
}

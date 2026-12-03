import type {
  ApiError,
  BuyerPreferences,
  PartnerOrderInput,
  ReviewInput,
} from "./contract";
import type { Listing, Order, PartnerProfile, Review } from "../data/types";
import { supabase } from "./supabase";
import {
  listingFromBackend,
  orderFromBackend,
  partnerProfileFromUser,
  type BackendListing,
  type BackendOrder,
  type BackendUser,
} from "./partner-data";

const BASE_URL = (
  import.meta.env.PUBLIC_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");
export const API_BASE = BASE_URL
  ? BASE_URL.endsWith("/api")
    ? BASE_URL
    : `${BASE_URL}/api`
  : undefined;

/** True when the client talks to a real server. */
export const isLive = Boolean(BASE_URL);

export async function tokenHeaders(
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw { status: 401, message: "Please sign in first." } satisfies ApiError;
  }
  return { ...extra, Authorization: `Bearer ${data.session.access_token}` };
}

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  if (!API_BASE) {
    throw {
      status: 0,
      message: "Backend API URL is missing.",
    } satisfies ApiError;
  }
  const headers = await tokenHeaders(
    body === undefined ? {} : { "Content-Type": "application/json" },
  );
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      signal: AbortSignal.timeout(method === "GET" ? 60_000 : 90_000),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw {
      status: 0,
      message: "Could not connect to the backend.",
    } satisfies ApiError;
  }
  if (!response.ok) {
    let message = response.statusText || `HTTP ${response.status}`;

    try {
      const body = (await response.json()) as {
        detail?: unknown;
        message?: string;
      };

      message = readDetail(body.detail) ?? body.message ?? message;
    } catch {
      // Not JSON; keep the status message.
    }

    throw { status: response.status, message } satisfies ApiError;
  }

  return response.status === 204 ? (null as T) : ((await response.json()) as T);
}

/**
 * FastAPI puts the error in `detail`: a sentence for most errors ("That username is
 * already taken."), or a list of field problems for validation errors (422).
 */
function readDetail(detail: unknown): string | undefined {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const problems = detail
      .map((item) =>
        typeof item === "string" ? item : (item as { msg?: string })?.msg,
      )
      .filter((text): text is string => Boolean(text))
      // Pydantic prefixes model-level errors with "Value error, ".
      .map((text) => text.replace(/^Value error, /, ""));
    return problems.length ? problems.join(" ") : undefined;
  }
  return undefined;
}

export const api = {
  account: {
    me: () => request<BackendUser>("GET", "/me"),
  },

  buyer: {
    preferences: () => request<BuyerPreferences>("GET", "/me/preferences"),
    savePreferences: (input: BuyerPreferences) =>
      request<BuyerPreferences>("PUT", "/me/preferences", input),
    recommendations: async (): Promise<Listing[]> =>
      (await request<BackendListing[]>("GET", "/me/recommendations")).map(
        listingFromBackend,
      ),
    review: (input: ReviewInput) =>
      request<Review>(
        "POST",
        `/orders/${encodeURIComponent(input.orderId)}/review`,
        { rating: input.rating, comment: input.comment },
      ),
  },
  partner: {
    surplus: async (): Promise<Listing[]> => {
      const listings: Listing[] = [];
      for (let offset = 0; ; offset += 100) {
        const page = await request<{ items: BackendListing[]; total: number }>(
          "GET",
          `/partners/surplus?limit=100&offset=${offset}`,
        );
        listings.push(...page.items.map(listingFromBackend));
        if (!page.items.length || listings.length >= page.total)
          return listings;
      }
    },
    orders: async (): Promise<Order[]> =>
      (await request<BackendOrder[]>("GET", "/partners/orders")).map(
        orderFromBackend,
      ),
    buy: async (listingId: string, input: PartnerOrderInput): Promise<Order> =>
      orderFromBackend(
        await request<BackendOrder>(
          "POST",
          `/partners/surplus/${encodeURIComponent(listingId)}/buy`,
          input,
        ),
      ),
    claim: async (
      listingId: string,
      input: PartnerOrderInput,
    ): Promise<Order> =>
      orderFromBackend(
        await request<BackendOrder>(
          "POST",
          `/partners/surplus/${encodeURIComponent(listingId)}/claim`,
          input,
        ),
      ),
    markDistributed: async (orderId: string): Promise<Order> =>
      orderFromBackend(
        await request<BackendOrder>(
          "POST",
          `/partners/orders/${encodeURIComponent(orderId)}/distributed`,
        ),
      ),
    profile: async (): Promise<PartnerProfile> =>
      partnerProfileFromUser(await request<BackendUser>("GET", "/me")),
    updateProfile: async (
      input: Partial<
        Omit<PartnerProfile, "verifiedAt" | "accreditationUrl">
      > & { accreditationUrl?: string | null },
    ): Promise<PartnerProfile> =>
      partnerProfileFromUser(
        await request<BackendUser>("PATCH", "/me", { partner: input }),
      ),
  },

  admin: {
    approvals: () => request<BackendUser[]>("GET", "/admin/approvals"),
    decide: (id: string, decision: "approved" | "declined") =>
      request<BackendUser>(
        "POST",
        `/admin/approvals/${encodeURIComponent(id)}`,
        { decision },
      ),
  },
  notifications: {
    markRead: (id: string) =>
      request<null>("POST", `/notifications/${encodeURIComponent(id)}/read`),
    markAllRead: () => request<null>("POST", "/notifications/read-all"),
  },
};

/** A readable message for a failed call, for notices and announcements. */
export function errorMessage(error: unknown): string {
  const apiError = error as Partial<ApiError>;
  if (apiError?.status === 0 || error instanceof TypeError) {
    return "Could not reach the Hapag server. Check that this computer is online, then try again.";
  }
  switch (apiError?.status) {
    case 401:
      return "Your session has ended. Sign in again to continue.";
    case 403:
      return apiError.message === "profile_missing"
        ? "Your account profile is missing. Sign in again to finish setup."
        : (apiError.message ??
            "Your account cannot do this. Ask an administrator if you think it should.");
    case 404:
      return "This item no longer exists. Refresh the page to see the latest list.";
    case 429:
      return "Too many requests. Please try again later.";
    case 409:
      return (
        apiError.message ??
        "Someone changed this at the same time. Refresh the page and try again."
      );
    default:
      if (apiError?.status && apiError.status >= 500) {
        return "The server encountered a problem. Refresh and check the result before retrying.";
      }
      return (
        apiError?.message ??
        "That did not work and nothing was saved. Try again."
      );
  }
}

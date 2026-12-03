/**
 * The API contract the frontend is built against.
 *
 * Every endpoint the seller and admin screens call is listed here with its
 * method, path, request body and response. docs/api-contract.md describes the
 * same endpoints for the backend team. Change both together.
 */
import type { Listing, FulfillmentType } from "../data/types";
import type { BackendListing, BackendUser, BackendOrder } from "./partner-data";
import type {
  LiveNotification,
  LiveReview,
  LiveOrder,
  Checkout,
} from "./buyer";

export interface ApiError {
  status: number;
  message: string;
}

/** Fields a seller sends to create or edit a listing. */
export interface ListingInput {
  name: string;
  description: string;
  category: Listing["category"];
  quantity: number;
  originalPrice: number;
  discountedPrice: number;
  /** ISO 8601 date-time with an offset, e.g. "2026-12-03T18:00:00+08:00". */
  expiresAt: string;
  pickupLocation: string;
  allowsPickup: boolean;
  allowsDelivery: boolean;
  deliveryFee: number | null;
}

/** What a partner sends to buy surplus or claim a donation. */
export interface PartnerOrderInput {
  quantity: number;
  fulfillmentType: FulfillmentType;
  /** Required when fulfillmentType is "delivery". */
  deliveryAddress?: string;
}

/** A buyer's Shop preferences (GET/PUT /me/preferences). */
export interface BuyerPreferences {
  favouriteCategories: Listing["category"][];
  /** Peso amounts; the backend sends decimals as strings. */
  minPrice: string | null;
  maxPrice: string | null;
  deliveryOnly: boolean;
}

export interface ReviewInput {
  orderId: string;
  rating: number;
  comment: string;
}

/** Actual wire contracts, not the old demo UI model. See backend/app/schemas for full definitions. */
export interface Endpoints {
  "GET /listings/mine": { response: BackendListing[] };
  "GET /listings": {
    response: {
      items: BackendListing[];
      total: number;
      limit: number;
      offset: number;
    };
  };
  "GET /listings/:id": { response: BackendListing };
  "POST /listings": { body: ListingInput; response: BackendListing };
  "PATCH /listings/:id": {
    body: Partial<ListingInput>;
    response: BackendListing;
  };
  "POST /listings/:id/status": {
    body: { status: "active" | "sold-out" | "withdrawn" };
    response: BackendListing;
  };
  "POST /listings/:id/image": { body: FormData; response: BackendListing };
  "DELETE /listings/:id": { response: null };
  "GET /orders/mine": { response: LiveOrder[] };
  "POST /orders/checkout": { body: Checkout; response: LiveOrder[] };
  "POST /orders/:id/ready": { response: BackendOrder };
  "POST /orders/:id/picked-up": {
    body: { code: string };
    response: BackendOrder;
  };
  "POST /orders/:id/delivery": {
    body: { status: "out-for-delivery" | "delivered" };
    response: BackendOrder;
  };
  "GET /me": { response: BackendUser };
  "POST /me/logo": { body: FormData; response: { logoUrl: string } };
  "POST /orders/:id/review": {
    body: { rating: number; comment: string };
    response: LiveReview;
  };
  "GET /me/preferences": { response: BuyerPreferences };
  "PUT /me/preferences": { body: BuyerPreferences; response: BuyerPreferences };
  "GET /me/recommendations": { response: BackendListing[] };
  "GET /partners/surplus": {
    response: {
      items: BackendListing[];
      total: number;
      limit: number;
      offset: number;
    };
  };
  "GET /partners/orders": { response: BackendOrder[] };
  "POST /partners/surplus/:id/buy": {
    body: PartnerOrderInput;
    response: BackendOrder;
  };
  "POST /partners/surplus/:id/claim": {
    body: PartnerOrderInput;
    response: BackendOrder;
  };
  "POST /partners/orders/:id/distributed": { response: BackendOrder };
  "POST /listings/:id/offer-to-partners": {
    body: { channel: "partner-offer" | "donation"; partnerPrice?: number };
    response: BackendListing;
  };
  "GET /admin/users": { response: BackendUser[] };
  "GET /admin/approvals": { response: BackendUser[] };
  "POST /admin/approvals/:id": {
    body: { decision: "approved" | "declined"; reason?: string };
    response: BackendUser;
  };
  "POST /admin/users/:id/ban": { response: BackendUser };
  "POST /admin/users/:id/unban": { response: BackendUser };
  "GET /admin/listings": {
    response: (BackendListing & { flagReason: string | null })[];
  };
  "POST /admin/listings/:id/flag": { response: BackendListing };
  "POST /admin/listings/:id/unflag": { response: BackendListing };
  "DELETE /admin/listings/:id": { response: null };
  "GET /admin/sessions": {
    response: {
      userId: string;
      username: string;
      role: string;
      lastSeenAt: string;
    }[];
  };
  "GET /notifications": { response: LiveNotification[] };
  "POST /notifications/:id/read": { response: null };
  "POST /notifications/read-all": { response: null };
}

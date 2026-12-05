/**
 * Hapag domain model.
 *
 * Mirrors the entity diagram in the wireframes: users own listings,
 * listings produce orders, and both sides of an order can see it.
 */

export type Role = 'buyer' | 'seller' | 'partner' | 'admin';

/** Roles a person can sign up for; administrators are created by the team. */
export type SignupRole = Exclude<Role, 'admin'>;

export type ListingStatus = 'active' | 'sold' | 'withdrawn' | 'expired';

export type OrderStatus = 'reserved' | 'ready' | 'picked-up' | 'delivered' | 'cancelled';

/** How an order reaches the buyer or partner. */
export type FulfillmentType = 'pickup' | 'delivery';

/** Where a delivery order is, set by the (simulated) courier. */
export type DeliveryStatus = 'pending' | 'preparing' | 'out-for-delivery' | 'delivered' | 'cancelled';

/** A buyer's purchase, a partner's surplus purchase, or a free donation claim. */
export type OrderType = 'sale' | 'partner-purchase' | 'donation';

/** Where a listing is shown: the marketplace, or the partners' Surplus Board. */
export type ListingChannel = 'marketplace' | 'partner-offer' | 'donation';

/** Whether a partner has handed its food on to the people it serves. */
export type DistributionStatus = 'pending' | 'distributed';

/** Kinds of organization that can register as a partner. */
export type OrganizationType = 'lgu' | 'government-agency' | 'charity' | 'shelter';

export type FoodCategory = 'bread' | 'pastries' | 'savory' | 'cakes' | 'fruit-cups' | 'groceries' | 'other';

/** Keys of the illustrated food artwork bundled with the app. */
export type FoodArt =
  | 'pandesal-ube'
  | 'pandesal-plain'
  | 'croissant'
  | 'empanada'
  | 'strawberry-cup'
  | 'cake-slice'
  | 'cheese-roll'
  | 'monay'
  | 'ensaymada'
  | 'mystery';

/** What a partner organization tells Hapag about itself. */
export interface PartnerProfile {
  organizationName: string;
  organizationType: OrganizationType;
  contactPerson: string;
  address: string;
  /** Link to the accreditation or registration document, if given. */
  accreditationUrl?: string;
  /** Set once an administrator has approved the organization. */
  verifiedAt?: string;
}

export interface Listing {
  id: string;
  sellerId: string;
  shopName: string;
  name: string;
  description: string;
  category: FoodCategory;
  art: FoodArt;
  imageUrl?: string | null;
  originalPrice: number;
  discountedPrice: number;
  quantity: number;
  /** Set once some of the stock has gone; used for the "0 of 7 left" label. */
  originalQuantity?: number;
  expiresAt: string;
  expiryLabel: string;
  pickupLocation: string;
  status: ListingStatus;
  /** How many units are currently held by reservations. */
  reserved?: number;
  flagged?: boolean;
  /** Fulfillment options; pickup only when omitted. */
  allowsPickup?: boolean;
  allowsDelivery?: boolean;
  /** Set when delivery is offered; 0 means free delivery. */
  deliveryFee?: number;
  /** Marketplace when omitted. */
  channel?: ListingChannel;
}

export interface Order {
  id: string;
  listingId: string;
  buyerUsername: string;
  pickupCode?: string;
  foodName: string;
  art: FoodArt;
  imageUrl?: string | null;
  shopName: string;
  quantity: number;
  total: number;
  pickupLocation: string;
  expiryLabel: string;
  expiringSoon: boolean;
  status: OrderStatus;
  /** Present once the order has been collected. */
  pickedUpAt?: string;
  /** A sale when omitted. */
  orderType?: OrderType;
  /** Pickup when omitted. */
  fulfillmentType?: FulfillmentType;
  deliveryAddress?: string;
  deliveryFee?: number;
  deliveryStatus?: DeliveryStatus;
  /** Partner orders only. */
  distributionStatus?: DistributionStatus;
}

/** Readable names for each organization type. */
export const organizationTypeLabel: Record<OrganizationType, string> = {
  lgu: 'Local government unit',
  'government-agency': 'Government agency',
  charity: 'Charity',
  shelter: 'Shelter',
};

/** Formats a peso amount the way every screen in the wireframes does. */
export function peso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** A buyer's rating of a shop after collecting an order. */
export interface Review {
  id: string;
  listingId: string;
  shopName: string;
  foodName: string;
  author: string;
  /** Whole stars, 1 to 5. */
  rating: number;
  comment: string;
  date: string;
  /** The order it was written for, so a buyer reviews each order once. */
  orderId?: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
  /** Which roles see it; omit for everyone. */
  roles?: Role[];
}

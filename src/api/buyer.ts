import { API_BASE, request, tokenHeaders } from './client';
import type { BackendListing, BackendOrder } from './partner-data';
export type LiveOrder = BackendOrder & {
    pickupCode: string;
    paymentStatus: string | null;
    createdAt: string;
    deliveredAt?: string | null;
    originalUnitPrice?: string | number;
    reviewed?: boolean;
};
export type LiveReview = {
    id: string;
    orderId: string;
    author: string;
    rating: number;
    comment: string | null;
    createdAt: string;
};
export type LiveNotification = {
    id: string;
    type: string;
    title: string;
    body: string;
    link: string | null;
    readAt: string | null;
    createdAt: string;
};
export type CartItem = {
    listingId: string;
    quantity: number;
};
export type Checkout = {
    items: CartItem[];
    fulfillmentType: 'pickup' | 'delivery';
    deliveryAddress?: string;
    paymentMethod: string;
};
const id = encodeURIComponent;
export const buyerApi = {
    async browse(filters = new URLSearchParams()): Promise<BackendListing[]> {
        const items: BackendListing[] = [];
        for (let offset = 0;; offset += 100) {
            const query = new URLSearchParams(filters);
            query.set('limit', '100');
            query.set('offset', String(offset));
            const page = await request<{
                items: BackendListing[];
                total: number;
            }>('GET', `/listings?${query}`);
            items.push(...page.items);
            if (!page.items.length || items.length >= page.total)
                return items;
        }
    },
    recommendations: () => request<BackendListing[]>('GET', '/me/recommendations'),
    listing: (listingId: string) => request<BackendListing>('GET', `/listings/${id(listingId)}`),
    saved: () => request<BackendListing[]>('GET', '/listings/saved'),
    save: (listingId: string, saved: boolean) => request<null>(saved ? 'POST' : 'DELETE', `/listings/${id(listingId)}/save`),
    reviews: (listingId: string) => request<{
        items: LiveReview[];
        sellerAverage: number | null;
        sellerReviewCount: number;
    }>('GET', `/listings/${id(listingId)}/reviews`),
    orders: () => request<LiveOrder[]>('GET', '/orders/mine'),
    checkout: (data: Checkout) => request<LiveOrder[]>('POST', '/orders/checkout', data),
    cancel: (orderId: string) => request<LiveOrder>('POST', `/orders/${id(orderId)}/cancel`),
    review: (orderId: string, rating: number, comment: string) => request<LiveReview>('POST', `/orders/${id(orderId)}/review`, { rating, comment }),
    async receipt(orderId: string): Promise<Blob> {
        const response = await fetch(`${API_BASE}/orders/${id(orderId)}/receipt`, { headers: await tokenHeaders() });
        if (!response.ok)
            throw new Error('Could not load receipt.');
        return response.blob();
    },
    notifications: () => request<LiveNotification[]>('GET', '/notifications'),
    read: (notificationId: string) => request<null>('POST', `/notifications/${id(notificationId)}/read`),
    readAll: () => request<null>('POST', '/notifications/read-all'),
};
export function watchStock(onStock: (event: {
    listingId: string;
    quantity: number;
    status: string;
}) => void): void {
    if (!API_BASE)
        return;
    const url = new URL(API_BASE, location.origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.pathname = url.pathname.replace(/\/api\/?$/, '') + '/ws/stock';
    url.search = '';
    url.hash = '';
    let socket: WebSocket | undefined;
    let stopped = false;
    let timer = 0;
    const connect = () => {
        if (stopped)
            return;
        try {
            socket = new WebSocket(url);
        }
        catch {
            return;
        }
        socket.onmessage = message => { try {
            const event = JSON.parse(message.data);
            if (event.type === 'stock' && typeof event.listingId === 'string' && Number.isFinite(event.quantity))
                onStock(event);
        }
        catch { /* invalid event */ } };
        socket.onclose = () => { if (!stopped)
            timer = window.setTimeout(connect, 3000); };
    };
    connect();
    window.addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); socket?.close(); }, { once: true });
}

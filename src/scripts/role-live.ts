import { API_BASE, request, tokenHeaders, errorMessage } from "../api/client";
import { requireRole } from "./account-ui";
import { showError, showSuccess } from "./request";
import { confirmAction } from "./confirm-action";
import type { BackendListing, BackendUser } from "../api/partner-data";
import { buyerApi, type LiveOrder, type LiveReview } from "../api/buyer";
import {
  moneyInput,
  mountMoneyControls,
  phDate,
  phTimestamp,
  phParts,
  listingPriceProblem,
  expiryTimeControl,
} from "./form-utils";

type Row = HTMLElement | string | number;
type SellerReview = LiveReview & { listingName: string };
type Sales = {
  days: number;
  orders: number;
  itemsSold: number;
  donatedItems: number;
  revenue: string;
  commission: string;
  netRevenue: string;
  discountImpact: string;
  pendingOrders: number;
  daily: { date: string; orders: number; itemsSold: number; revenue: string }[];
};
type Decision = {
  id: string;
  username: string;
  role: string;
  shopName: string | null;
  decision: string;
  createdAt: string;
  reason: string | null;
};
type Session = {
  userId: string;
  username: string;
  role: string;
  lastSeenAt: string;
};
const e = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = "",
  cls = "",
): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const money = (v: unknown) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    Number(v ?? 0),
  );
const path = (id: string) => encodeURIComponent(id);
const label = (s: string) => s.replace(/-/g, " ");
const a = (text: string, href: string) => {
  const n = e("a", text, "btn");
  n.href = href;
  return n;
};
function button(text: string, act: () => void | Promise<void>, kind = "") {
  const b = e("button", text, `btn ${kind}`);
  b.type = "button";
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    b.setAttribute("aria-busy", "true");
    try {
      await act();
    } catch (err) {
      showError(errorMessage(err));
    } finally {
      b.disabled = false;
      b.removeAttribute("aria-busy");
    }
  };
  return b;
}
function actions(...nodes: HTMLElement[]) {
  const n = e("div", "", "rl-actions");
  n.append(...nodes);
  return n;
}
function panel(...nodes: HTMLElement[]) {
  const n = e("section", "", "panel rl-card");
  n.append(...nodes);
  return n;
}
function empty(title: string, body: string, link?: HTMLElement) {
  const n = e("section", "", "panel rl-empty");
  n.append(e("h2", title, "rl-heading"), e("p", body, "muted"));
  if (link) n.append(link);
  return n;
}
function table(headers: string[], rows: Row[][]) {
  const wrap = e("div", "", "rl-table");
  const t = e("table");
  const h = e("thead"),
    hr = e("tr");
  headers.forEach((x) => hr.append(e("th", x)));
  h.append(hr);
  const b = e("tbody");
  rows.forEach((row) => {
    const tr = e("tr");
    row.forEach((x) => {
      const td = e("td");
      td.append(
        x instanceof HTMLElement ? x : document.createTextNode(String(x)),
      );
      tr.append(td);
    });
    b.append(tr);
  });
  t.append(h, b);
  wrap.append(t);
  return wrap;
}
function input(name: string, value = "", type = "text", required = true) {
  const n = e("input", "", "input");
  n.name = name;
  n.type = type;
  n.value = value;
  n.required = required;
  return n;
}
function select(name: string, opts: [string, string][], value = "") {
  const n = e("select", "", "input");
  n.name = name;
  opts.forEach(([k, v]) => {
    const o = e("option", v);
    o.value = k;
    n.append(o);
  });
  n.value = value || opts[0]![0];
  return n;
}
function field(text: string, n: HTMLElement) {
  const l = e("label", text);
  if (n instanceof HTMLInputElement && n.type === "checkbox") { l.className = "rl-toggle-field"; l.prepend(n); } else l.append(n);
  return l;
}
function check(name: string, value: boolean) {
  const n = input(name, "", "checkbox", false);
  n.className = "rl-toggle";
  n.checked = value;
  return n;
}
function area(name: string, value: string) {
  const n = e("textarea", "", "input");
  n.name = name;
  n.value = value;
  n.required = true;
  n.minLength = 5;
  n.maxLength = 2000;
  return n;
}
function photo(x: BackendListing) {
  if (!x.imageUrl || !/^https?:\/\//i.test(x.imageUrl))
    return e("div", "No product photo", "panel rl-empty muted");
  const n = e("img");
  n.src = x.imageUrl;
  n.alt = x.name;
  n.loading = "lazy";
  return n;
}
function listingCard(x: BackendListing) {
  return panel(
    photo(x),
    e("h2", x.name, "rl-heading"),
    e("p", x.shopName || "", "muted"),
    (() => {
      const p = e("p", "", "rl-price");
      p.append(
        e("del", money(x.originalPrice), "muted"),
        e("strong", money(x.discountedPrice)),
        e(
          "span",
          `${Math.round((1 - Number(x.discountedPrice) / Math.max(Number(x.originalPrice), 0.01)) * 100)}% off`,
          "pill pill-neutral",
        ),
      );
      return p;
    })(),
    e(
      "p",
      `${x.status === "active" ? `${x.quantity} left` : x.status === "sold-out" ? "Unavailable for sale" : `${x.quantity} remaining`} · ${label(x.status)} · ${label(x.channel)}`,
      "muted",
    ),
    e("p", `Expires ${phDate(x.expiresAt)}`, "small"),
    e(
      "p",
      `${x.allowsPickup ? "Pickup " : ""}${x.allowsDelivery ? "Delivery " + money(x.deliveryFee) : ""}`,
      "small",
    ),
  );
}
function grid(nodes: HTMLElement[]) {
  const n = e("div", "", "rl-grid");
  n.append(...nodes);
  return n;
}
function stat(title: string, value: string | number) {
  const n = panel(e("strong", String(value)), e("p", title, "muted"));
  n.classList.add("rl-stat");
  return n;
}
async function upload(url: string, file: File) {
  const data = new FormData();
  data.append("file", file);
  const response = await fetch(`${API_BASE}${url}`, {
    method: "POST",
    headers: await tokenHeaders(),
    body: data,
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw new Error(
      typeof err?.detail === "string" ? err.detail : "Image upload failed.",
    );
  }
  return response.json();
}
function validPhoto(file: File, max = 5) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > max * 1024 * 1024
  )
    throw new Error(`Choose a JPEG, PNG or WebP image up to ${max} MB.`);
}
const categories: [string, string][] = [
  ["bread", "Bread"],
  ["pastries", "Pastries"],
  ["savory", "Savory"],
  ["cakes", "Cakes"],
  ["fruit-cups", "Fruit cups"],
  ["groceries", "Groceries"],
  ["other", "Other"],
];
export function listingFields(x?: BackendListing, pickup = "") {
  const form = e("form", "", "panel rl-form");
  const name = input("name", x?.name ?? "");
  name.placeholder = "Enter food name";
  name.minLength = 2;
  name.maxLength = 120;
  const desc = area("description", x?.description ?? "");
  desc.placeholder = "Describe the food and portion size";
  const cat = select("category", categories, x?.category);
  const orig = moneyInput(
    input("originalPrice", x ? String(x.originalPrice) : "", "number"),
    0.01,
  );
  const sale = moneyInput(
    input("discountedPrice", x ? String(x.discountedPrice) : "", "number"),
    0,
  );
  const qty = input("quantity", x ? String(x.quantity) : "", "number");
  qty.min = x ? "0" : "1";
  qty.max = "10000";
  qty.step = "1";
  const [d, t] = x ? phParts(x.expiresAt) : ["", ""];
  const day = input("expiryDate", d, "date");
  day.min = phParts(new Date().toISOString())[0];
  const time = expiryTimeControl("expiryTime", t);
  const place = input("pickupLocation", x?.pickupLocation ?? pickup);
  place.placeholder = "Enter the shop address";
  place.maxLength = 255;
  const pick = check("allowsPickup", x?.allowsPickup ?? true);
  const delivery = check("allowsDelivery", x?.allowsDelivery ?? false);
  const fee = moneyInput(
    input(
      "deliveryFee",
      x?.deliveryFee == null ? "" : String(x.deliveryFee),
      "number",
      false,
    ),
    0,
  );
  const feeField = field("Delivery fee (₱)", fee);
  const toggle = () => {
    feeField.hidden = !delivery.checked;
    fee.required = delivery.checked;
    fee.disabled = !delivery.checked;
  };
  delivery.onchange = toggle;
  toggle();
  const photoInput = input("photo", "", "file", !x);
  photoInput.accept = "image/jpeg,image/png,image/webp";
  photoInput.className = "product-file-input";
  const photoField = e("div", "", "rl-upload");
  const imagePreview = e("div", "", "rl-upload-preview");
  if (x) imagePreview.append(photo(x));
  const photoLabel = e("label", "Product photo");
  photoInput.id = `photo-${x?.id ?? "new"}`; photoLabel.htmlFor = photoInput.id;
  const photoAction = e("label", x ? "Replace image" : "Upload photo", "btn upload-action"); photoAction.htmlFor = photoInput.id;
  const photoName = e("span", x ? "Keep the current image unless you choose a replacement." : "JPG, PNG or WebP · up to 5 MB", "muted");
  let previewUrl = "";
  photoInput.addEventListener("change", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = ""; imagePreview.replaceChildren();
    const file = photoInput.files?.[0];
    if (file) {
      try { validPhoto(file); previewUrl = URL.createObjectURL(file); const img = e("img"); img.src=previewUrl; img.alt="Selected product photo"; imagePreview.append(img); photoName.textContent=file.name; }
      catch(err) { photoInput.value=""; showError(errorMessage(err)); }
    }
    if (!previewUrl) { if (x) imagePreview.append(photo(x)); photoName.textContent=x ? "Current image will be kept." : "JPG, PNG or WebP · up to 5 MB"; }
  });
  window.addEventListener("pagehide", () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, {once:true});
  photoField.append(photoLabel, imagePreview, photoInput, photoAction, photoName);
  const priceHint = e("p", x?.channel === "donation" ? "Donation price stays at ₱0." : x?.channel === "partner-offer" ? "Partner prices must be positive and lower than the original price." : "Marketplace discount must be 15–90%.", "hint");
  const checkPrice = () => sale.setCustomValidity(sale.value && !/^\d+(?:\.\d{1,2})?$/.test(sale.value) ? "Enter up to two decimal places." : orig.value && sale.value ? listingPriceProblem(Number(orig.value), Number(sale.value), x?.channel) : "");
  orig.addEventListener("input",checkPrice); sale.addEventListener("input",checkPrice); checkPrice();
  const sections = [
    [
      field("Food name", name),
      field("Category", cat),
      field("Description (at least 5 characters)", desc),
      photoField,
    ],
    [
      field("Original price (₱)", orig),
      field("Discounted price (₱)", sale),
      priceHint,
      field("Quantity", qty),
    ],
    [
      field("Expiry date (Philippine time)", day),
      e("p", "Expiry time (Philippine time)"),
      time.wrap,
      field("Pickup location", place),
      field("Allow pickup", pick),
      field("Allow delivery", delivery),
      feeField,
    ],
  ];
  const payload = () => {
    const p = phTimestamp(day.value, time.value.value);
    if (Date.parse(p) <= Date.now())
      throw new Error("Expiry must be in the future.");
    if (
      name.value.trim().length < 2 ||
      desc.value.trim().length < 5 ||
      !place.value.trim()
    )
      throw new Error("Enter a food name, description and pickup location.");
    const problem = listingPriceProblem(Number(orig.value), Number(sale.value), x?.channel);
    if (problem) throw new Error(problem);
    if (!pick.checked && !delivery.checked)
      throw new Error("Choose at least one fulfillment option.");
    if (delivery.checked && !fee.value)
      throw new Error("Enter a delivery fee (0 for free delivery).");
    return {
      name: name.value.trim(),
      description: desc.value.trim(),
      category: cat.value,
      originalPrice: Number(orig.value),
      discountedPrice: Number(sale.value),
      quantity: Number(qty.value),
      expiresAt: p,
      pickupLocation: place.value.trim(),
      allowsPickup: pick.checked,
      allowsDelivery: delivery.checked,
      deliveryFee: delivery.checked ? Number(fee.value) : null,
    };
  };
  return { form, sections, payload, photoInput };
}
async function saveListing(
  data: ReturnType<ReturnType<typeof listingFields>["payload"]>,
  file?: File,
  id?: string,
) {
  if (file) validPhoto(file);
  const item = await request<BackendListing>(
    id ? "PATCH" : "POST",
    id ? `/listings/${path(id)}` : "/listings",
    data,
  );
  if (file) {
    try {
      return (await upload(
        `/listings/${path(item.id)}/image`,
        file,
      )) as BackendListing;
    } catch (err) {
      throw new Error(
        `Listing saved, but photo upload failed. Open Manage Listings to retry the photo: ${errorMessage(err)}`,
      );
    }
  }
  return item;
}
function addWizard(root: HTMLElement, account: BackendUser) {
  const { form, sections, payload, photoInput } = listingFields(
    undefined,
    account.sellerProfile?.businessAddress ?? "",
  );
  const markers = actions();
  const status = e("p", "", "muted");
  status.setAttribute("role", "status");
  const preview = panel(e("h2", "Product preview", "rl-heading"));
  const stepNames = ["Food", "Price", "Pickup / delivery", "Review"];
  const body = e("div", "", "rl-form");
  const review = e("div", "", "rl-card");
  let current = 0;
  let createdId: string | undefined;
  let finished = false;
  let objectUrl = "";
  const update = () => {
    const data = new FormData(form);
    preview.replaceChildren(
      e("h2", String(data.get("name") || "Your listing"), "rl-heading"),
      e("p", account.sellerProfile?.businessName ?? "", "muted"),
      e(
        "p",
        `${data.get("discountedPrice") ? money(data.get("discountedPrice")) : "Price not set"} · ${data.get("quantity") || "0"} left`,
      ),
    );
    if (objectUrl) {
      const img = e("img");
      img.src = objectUrl;
      img.alt = "Selected product photo";
      preview.prepend(img);
    }
  };
  const groups = sections.map((nodes) => {
    const n = e("div", "", "rl-form");
    n.append(...nodes);
    return n;
  });
  groups.push(review);
  body.append(...groups);
  const validateThrough = (step: number) => {
    for (let i = 0; i < step; i++) {
      groups.forEach((g, j) => (g.hidden = j !== i));
      const bad = Array.from(
        groups[i]!.querySelectorAll<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >("input,select,textarea"),
      ).find((x) => !x.closest("[hidden]") && !x.checkValidity());
      if (bad) {
        show(i);
        bad.reportValidity();
        return false;
      }
    }
    groups.forEach((g, i) => (g.hidden = i !== current));
    return true;
  };
  const show = (n: number) => {
    current = n;
    groups.forEach((g, i) => (g.hidden = i !== n));
    markers.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("btn-primary", i === n);
      b.setAttribute("aria-current", i === n ? "step" : "false");
    });
    back.hidden = n === 0 || Boolean(createdId);
    next.hidden = n === 3;
    next.textContent =
      ["Next: price", "Next: pickup / delivery", "Next: review", "Next"][n] ??
      "Next";
    publish.hidden = n !== 3;
    if (n === 3) {
      try {
        const p = payload();
        review.replaceChildren(
          e("h2", "Check and publish", "rl-heading"),
          e("p", p.name),
          e("p", `Category: ${label(p.category)}`),
          e("p", p.description),
          e(
            "p",
            `${money(p.discountedPrice)} (was ${money(p.originalPrice)}) · ${p.quantity} left`,
          ),
          e("p", `Expires ${phDate(p.expiresAt)}`),
          e("p", p.pickupLocation),
          e(
            "p",
            p.allowsDelivery
              ? `${p.allowsPickup ? "Pickup or delivery" : "Delivery only"} · Fee: ${money(p.deliveryFee)}`
              : "Pickup only",
          ),
        );
      } catch (err) {
        status.textContent = errorMessage(err);
      }
    }
  };
  const go = (n: number) => {
    if (createdId) return;
    if (n <= current || validateThrough(n)) {
      if (n === 3) payload();
      status.textContent = "";
      show(n);
    }
  };
  stepNames.forEach((s, i) =>
    markers.append(button(`${i + 1} ${s}`, () => go(i))),
  );
  const back = button("Back", () => show(current - 1));
  const next = button("Next", () => go(current + 1), "btn-primary");
  const publish = button(
    "Publish listing",
    async () => {
      if (finished || !validateThrough(3)) return;
      show(3);
      const file = photoInput.files?.[0];
      if (!file) throw new Error("Add a product photo before publishing.");
      validPhoto(file);
      status.textContent = "Publishing listing…";
      try {
        if (!createdId) {
          const item = await request<BackendListing>(
            "POST",
            "/listings",
            payload(),
          );
          createdId = item.id;
          markers
            .querySelectorAll("button")
            .forEach((b) => (b.disabled = true));
          back.hidden = true;
        }
        await upload(`/listings/${path(createdId)}/image`, file);
        finished = true;
        root.replaceChildren(
          empty(
            "Listing published",
            "Your product was saved successfully.",
            a("My Listed Items", "/seller/listed-items"),
          ),
        );
      } catch (err) {
        status.textContent = createdId
          ? "Listing was created, but the photo upload failed. Retry the photo without creating another listing."
          : `Could not confirm publishing: ${errorMessage(err)}. Check My Listed Items before retrying.`;
        if (createdId) {
          publish.textContent = "Retry photo upload";
          review.append(a("Manage listing / replace photo", "/seller/manage"));
        } else {
          publish.textContent = "Publish listing";
          const code = (err as { status?: number })?.status;
          if (code === 0 || Number(code) >= 500) {
            finished = true;
            review.append(
              a(
                "Check My Listed Items before retrying",
                "/seller/listed-items",
              ),
            );
          }
        }
        throw err;
      }
    },
    "btn-primary",
  );
  form.noValidate = true;
  form.onsubmit = (ev) => ev.preventDefault();
  form.append(markers, body, actions(back, next, publish), status);
  const layout = e("div", "", "rl-wizard-layout");
  layout.append(form, preview);
  root.append(layout);
  mountMoneyControls(form);
  photoInput.onchange = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = "";
    const f = photoInput.files?.[0];
    if (f) {
      try {
        validPhoto(f);
        objectUrl = URL.createObjectURL(f);
      } catch (err) {
        photoInput.value = "";
        showError(errorMessage(err));
      }
    }
    update();
  };
  form.addEventListener("input", update);
  show(0);
  update();
}

export async function initRoleLive() {
  const root = document.querySelector<HTMLElement>("[data-role-live]");
  if (!root) return;
  const content = root.querySelector<HTMLElement>("[data-role-content]")!;
  const status = root.querySelector<HTMLElement>("[data-role-status]")!;
  const role = root.dataset.roleLive as "seller" | "admin";
  const screen = root.dataset.screen;
  const message = (s: string) => {
    status.hidden = !s;
    status.textContent = s;
    status.classList.toggle("live-loading", s.startsWith("Loading"));
  };
  try {
    const account = await requireRole(role);
    message("");
    const refresh = async () => {
      message("Loading data…");
      try {
        await render();
        message("");
      } catch (err) {
        content.replaceChildren(
          empty(
            "Could not load data",
            errorMessage(err),
            button("Retry", refresh),
          ),
        );
        message("");
      }
    };
    const notifications = async () => {
      const items = await buyerApi.notifications();
      const unread = items.filter((x) => !x.readAt).length;
      const mark = button("Mark all as read", async () => {
        await buyerApi.readAll();
        await refresh();
      });
      mark.disabled = !unread;
      content.append(
        actions(mark),
        ...(items.length
          ? items.map((x) => {
              const body =
                x.type === "account.approved" && role === "seller"
                  ? "You can now list your surplus food."
                  : x.body;
              const p = panel(
                e("h2", x.title, "rl-heading"),
                e("p", body),
                e(
                  "p",
                  `${phDate(x.createdAt)} · ${x.readAt ? "Read" : "Unread"}`,
                  "muted",
                ),
              );
              if (
                x.link?.startsWith("/") &&
                !x.link.startsWith("//") &&
                !x.link.includes("\\")
              )
                p.append(actions(a("View", x.link)));
              if (!x.readAt)
                p.append(
                  actions(
                    button("Mark read", async () => {
                      await buyerApi.read(x.id);
                      await refresh();
                    }),
                  ),
                );
              return p;
            })
          : [
              empty(
                "No notifications yet",
                "Account and order updates will appear here.",
              ),
            ]),
      );
      document
        .querySelectorAll<HTMLElement>("[data-live-unread]")
        .forEach((n) => {
          n.hidden = !unread;
          n.textContent = String(unread);
        });
    };
    async function render() {
      content.replaceChildren();
      if (screen === "notifications") {
        await notifications();
        return;
      }
      if (role === "seller") {
        if (screen === "add-listing") {
          addWizard(content, account);
          return;
        }
        if (
          screen === "overview" ||
          screen === "listed-items" ||
          screen === "manage"
        ) {
          const items = await request<BackendListing[]>(
            "GET",
            "/listings/mine",
          );
          if (screen === "overview") {
            const orders = await request<LiveOrder[]>("GET", "/orders/mine");
            const soon = items.filter(
              (x) =>
                x.status === "active" &&
                Date.parse(x.expiresAt) > Date.now() &&
                Date.parse(x.expiresAt) <= Date.now() + 3 * 86400000,
            );
            content.append(
              e(
                "h2",
                account.sellerProfile?.businessName ?? "Your shop",
                "rl-heading",
              ),
              grid([
                stat("Expiring within 3 days", soon.length),
                stat("Total listed items", items.length),
                stat(
                  "Pending orders",
                  orders.filter((x) => ["reserved", "ready"].includes(x.status))
                    .length,
                ),
              ]),
            );
          }
          content.append(
            actions(
              a("Add listing", "/seller/add-listing"),
              button("Refresh", refresh),
            ),
          );
          if (!items.length) {
            content.append(
              empty(
                "No listings yet",
                "Create a listing to start selling surplus food.",
                a("Add listing", "/seller/add-listing"),
              ),
            );
            return;
          }
          const cards = items.map((x) => {
            const n = listingCard(x);
            if (screen === "manage") {
              const controls = actions();
              const updateStatus = (s: string) => async () => {
                if (await confirmAction(s === "sold-out" ? `Mark ${x.name} as sold out? It will no longer be visible to buyers.` : s === "withdrawn" ? `Temporarily withdraw ${x.name} from sale?` : `Make ${x.name} available again?`, s === "active" ? "Reactivate" : s === "withdrawn" ? "Withdraw" : "Mark sold", "Change listing status?")) {
                  await request("POST", `/listings/${path(x.id)}/status`, {
                    status: s,
                  });
                  await refresh();
                }
              };
              if (x.status === "active") {
                controls.append(
                  button("Edit", () => {
                    const fields = listingFields(x);
                    const editor = fields.form;
                    editor.append(
                      ...fields.sections.flat(),
                      actions(
                        button(
                          "Save changes",
                          async () => {
                            if (!editor.reportValidity()) return;
                            await saveListing(
                              fields.payload(),
                              fields.photoInput.files?.[0],
                              x.id,
                            );
                            await refresh();
                          },
                          "btn-primary",
                        ),
                        button("Cancel", refresh),
                      ),
                    );
                    editor.onsubmit = (ev) => ev.preventDefault();
                    content.replaceChildren(editor);
                    mountMoneyControls(editor);
                  }),
                  button("Mark sold", updateStatus("sold-out")),
                  button("Withdraw", updateStatus("withdrawn")),
                );
                if (x.channel === "marketplace") {
                  controls.append(
                    button("Offer to partners", () => {
                      const form = e("form", "", "panel rl-form");
                      const price = moneyInput(
                        input("partnerPrice", "", "number"),
                        0.01,
                      );
                      form.append(
                        e("h2", `Offer ${x.name} to partners`),
                        field("Partner price (₱)", price),
                        actions(
                          button(
                            "Confirm offer",
                            async () => {
                              if (
                                !form.reportValidity() ||
                                Number(price.value) >= Number(x.discountedPrice)
                              )
                                throw new Error(
                                  "Enter a partner price lower than the current price.",
                                );
                              if (
                                !(await confirmAction(
                                  "Move this listing to the Surplus Board?", "Move listing",
                                ))
                              )
                                return;
                              await request(
                                "POST",
                                `/listings/${path(x.id)}/offer-to-partners`,
                                {
                                  channel: "partner-offer",
                                  partnerPrice: Number(price.value),
                                },
                              );
                              await refresh();
                            },
                            "btn-primary",
                          ),
                          button("Cancel", refresh),
                        ),
                      );
                      form.onsubmit = (ev) => ev.preventDefault();
                      content.replaceChildren(form);
                      mountMoneyControls(form);
                    }),
                    button("Donate", async () => {
                      if (
                        await confirmAction(
                          "Move this listing to the Surplus Board as a free donation?",
                        )
                      ) {
                        await request(
                          "POST",
                          `/listings/${path(x.id)}/offer-to-partners`,
                          { channel: "donation" },
                        );
                        await refresh();
                      }
                    }),
                  );
                }
              } else if (["withdrawn", "sold-out"].includes(x.status))
                controls.append(button("Reactivate", updateStatus("active")));
              controls.append(
                button(
                  "Delete",
                  async () => {
                    if (await confirmAction(`Delete ${x.name}?`, "Delete", "Delete listing?", true)) {
                      await request("DELETE", `/listings/${path(x.id)}`);
                      await refresh();
                    }
                  },
                  "btn-danger",
                ),
              );
              n.append(controls);
            }
            return n;
          });
          const listingGrid = grid(cards);
          if (screen === "overview") {
            const only = check("expiringSoon", false);
            only.onchange = () => {
              cards.forEach((card, i) => {
                const x = items[i]!;
                card.hidden =
                  only.checked &&
                  !(
                    x.status === "active" &&
                    Date.parse(x.expiresAt) > Date.now() &&
                    Date.parse(x.expiresAt) <= Date.now() + 3 * 86400000
                  );
              });
            };
            content.append(field("Expiring within 3 days", only));
          }
          content.append(listingGrid);
          return;
        }
        if (screen === "analytics") {
          const data = await request<Sales>("GET", "/seller/sales?days=7");
          content.append(
            grid([
              stat("Food revenue", money(data.revenue)),
              stat("Items sold", data.itemsSold),
              stat("Items donated", data.donatedItems),
              stat("Saved by buyers", money(data.discountImpact)),
              stat("Commission", money(data.commission)),
              stat("Net revenue", money(data.netRevenue)),
            ]),
          );
          const chart = panel(
            e("h2", "Revenue by day · last 7 days", "rl-heading"),
          );
          const max = Math.max(1, ...data.daily.map((x) => Number(x.revenue)));
          chart.append(e("p", "Each bar compares gross food revenue with the highest-revenue day in this period. Donations do not count as revenue.", "muted"));
          [...data.daily].sort((a,b)=>b.date.localeCompare(a.date)).forEach((x) => {
            const bar = e("div", "", "rl-bar");
            const fill = e("span");
            fill.style.width = `${(Number(x.revenue) / max) * 100}%`;
            bar.append(fill);
            const entry=e("div", "", "rl-revenue-row");
            const day=e("span", new Intl.DateTimeFormat("en-PH",{month:"short",day:"numeric",weekday:"short",timeZone:"UTC"}).format(new Date(`${x.date}T00:00:00Z`)));
            const value=e("strong", money(x.revenue));
            bar.setAttribute("aria-hidden","true");
            entry.append(day,bar,value,e("span",`${x.itemsSold} ${x.itemsSold===1?"item":"items"}`,"muted")); chart.append(entry);
          });
          content.append(chart);
          // Derive additional analytics from actual completed orders, not demo sales logs.
          const [orders, listings] = await Promise.all([
            request<LiveOrder[]>("GET", "/orders/mine"),
            request<BackendListing[]>("GET", "/listings/mine"),
          ]);
          const dates = new Set(data.daily.map((d) => d.date));
          const done = orders.filter(
            (o) =>
              ["picked-up", "delivered"].includes(o.status) &&
              o.orderType !== "donation" &&
              dates.has(
                phParts(o.pickedUpAt ?? o.deliveredAt ?? o.createdAt)[0],
              ),
          );
          const byListing = new Map<
            string,
            { name: string; qty: number; revenue: number }
          >();
          const byCategory = new Map<string, number>();
          let originalTotal = 0,
            revenueTotal = 0;
          for (const o of done) {
            const current = byListing.get(o.listingId) ?? {
              name: o.foodName,
              qty: 0,
              revenue: 0,
            };
            current.qty += o.quantity;
            current.revenue += Number(o.total);
            byListing.set(o.listingId, current);
            const category =
              listings.find((l) => l.id === o.listingId)?.category ??
              "Unknown category";
            byCategory.set(
              category,
              (byCategory.get(category) ?? 0) + Number(o.total),
            );
            originalTotal += Number(o.originalUnitPrice ?? 0) * o.quantity;
            revenueTotal += Number(o.total);
          }
          if (originalTotal > 0)
            content.append(
              stat(
                "Weighted discount on sold items",
                `${Math.round(100 * (1 - revenueTotal / originalTotal))}%`,
              ),
            );
          const ranked = [...byListing.values()].sort(
            (a, b) => b.revenue - a.revenue,
          );
          content.append(
            e("h2", "Top items", "rl-heading"),
            ranked.length
              ? table(
                  ["Item", "Sold", "Revenue"],
                  ranked.map((r) => [r.name, r.qty, money(r.revenue)]),
                )
              : empty(
                  "No completed sales",
                  "Top items will appear here after sales are completed.",
                ),
          );
          if (byCategory.size)
            content.append(
              e("h2", "Revenue by category", "rl-heading"),
              table(
                ["Category", "Revenue"],
                [...byCategory.entries()]
                  .sort((a, b) => b[1] - a[1])
                  .map(([category, revenue]) => [
                    label(category),
                    money(revenue),
                  ]),
              ),
            );
          return;
        }
        if (screen === "reviews") {
          const data = await request<{
            items: SellerReview[];
            sellerAverage: number | null;
            sellerReviewCount: number;
            distribution: Record<string, number>;
          }>("GET", "/seller/reviews?limit=100");
          for (
            let offset = data.items.length;
            offset < data.sellerReviewCount;
            offset += 100
          ) {
            const page = await request<{ items: SellerReview[] }>(
              "GET",
              `/seller/reviews?limit=100&offset=${offset}`,
            );
            if (!page.items.length) break;
            data.items.push(...page.items);
          }
          content.append(
            grid([
              stat(
                "Average rating",
                data.sellerAverage?.toFixed(1) ?? "Not rated",
              ),
              stat("Reviews", data.sellerReviewCount),
            ]),
          );
          const stars = panel(e("h2", "Rating breakdown", "rl-heading"));
          for (let rating = 5; rating >= 1; rating--) {
            const count = data.distribution[String(rating)] ?? 0;
            const bar = e("div", "", "rl-bar");
            const fill = e("span");
            fill.style.width = `${data.sellerReviewCount ? (count / data.sellerReviewCount) * 100 : 0}%`;
            bar.append(fill);
            stars.append(e("p", `${rating} stars · ${count}`), bar);
          }
          content.append(stars);
          const filter = select("rating", [
            ["", "All ratings"],
            ...[5, 4, 3, 2, 1].map(
              (x) => [String(x), `${x} stars`] as [string, string],
            ),
          ]);
          const list = e("div", "", "rl-grid");
          const draw = () => {
            const items = data.items.filter(
              (x) => !filter.value || String(x.rating) === filter.value,
            );
            list.replaceChildren(
              ...(items.length
                ? items.map((x) =>
                    panel(
                      e("h2", `${x.rating}/5 · ${x.author}`),
                      e("p", x.listingName, "muted"),
                      e("p", x.comment ?? "No written review."),
                      e("p", phDate(x.createdAt), "small muted"),
                    ),
                  )
                : [
                    empty(
                      "No reviews",
                      "Reviews will appear after customers complete orders.",
                    ),
                  ]),
            );
          };
          filter.onchange = draw;
          draw();
          content.append(actions(filter), list);
          return;
        }
        if (screen === "handover") {
          const orders = await request<LiveOrder[]>("GET", "/orders/mine");
          const active = orders.filter((x) =>
            ["reserved", "ready"].includes(x.status),
          );
          const other = orders.filter((x) => !active.includes(x));
          const rows = (items: LiveOrder[]) =>
            items.map((x) => {
              const controls = actions();
              if (x.status === "reserved")
                controls.append(
                  button("Mark ready", async () => {
                    await request("POST", `/orders/${path(x.id)}/ready`);
                    await refresh();
                  }),
                );
              if (
                x.fulfillmentType === "pickup" &&
                ["reserved", "ready"].includes(x.status)
              ) {
                const code = input("code", "");
                code.setAttribute("aria-label", "Customer pickup code");
                code.placeholder = "Pickup code";
                code.maxLength = 8;
                code.minLength = 4;
                code.autocomplete = "off";
                controls.append(
                  code,
                  button("Confirm pickup", async () => {
                    if (!code.reportValidity()) return;
                    await request("POST", `/orders/${path(x.id)}/picked-up`, {
                      code: code.value.trim(),
                    });
                    await refresh();
                  }),
                );
              }
              if (
                x.fulfillmentType === "delivery" &&
                x.status === "ready" &&
                x.deliveryStatus !== "out-for-delivery"
              )
                controls.append(
                  button("Out for delivery", async () => {
                    await request("POST", `/orders/${path(x.id)}/delivery`, {
                      status: "out-for-delivery",
                    });
                    await refresh();
                  }),
                );
              if (
                x.deliveryStatus === "out-for-delivery" &&
                !["delivered", "cancelled"].includes(x.status)
              )
                controls.append(
                  button("Mark delivered", async () => {
                    await request("POST", `/orders/${path(x.id)}/delivery`, {
                      status: "delivered",
                    });
                    await refresh();
                  }),
                );
              if (["picked-up", "delivered"].includes(x.status))
                controls.append(
                  button("Receipt", async () => {
                    const blob = await buyerApi.receipt(x.id);
                    const url = URL.createObjectURL(blob);
                    const link = e("a");
                    link.href = url;
                    link.download = `receipt-${x.id}.html`;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 30000);
                  }),
                );
              return [
                `${x.foodName} · #${x.id.slice(0, 8)}`,
                x.quantity,
                money(Number(x.total) + Number(x.deliveryFee ?? 0)),
                label(x.deliveryStatus ?? x.status),
                x.fulfillmentType === "delivery"
                  ? (x.deliveryAddress ?? "Delivery")
                  : x.pickupLocation,
                controls,
              ];
            });
          const heads = [
            "Food",
            "Qty",
            "Total",
            "Status",
            "Fulfillment",
            "Actions",
          ];
          content.append(
            e("h2", "Pending handovers", "rl-heading"),
            active.length
              ? table(heads, rows(active))
              : empty("No pending orders", "New orders will appear here."),
            e("h2", "Order history", "rl-heading"),
            other.length
              ? table(heads, rows(other))
              : empty(
                  "No completed orders",
                  "Completed and cancelled orders will appear here.",
                ),
          );
          return;
        }
        if (screen === "shop-profile") {
          const user = await request<BackendUser>("GET", "/me");
          const p = user.sellerProfile;
          if (!p) throw new Error("Seller profile not found.");
          const form = e("form", "", "panel rl-form");
          const name = input("businessName", p.businessName),
            type = input("businessType", p.businessType),
            address = input("businessAddress", p.businessAddress),
            phone = input("contactPhone", p.contactPhone),
            desc = area("description", p.description ?? "");
          desc.required = false;
          desc.minLength = 0;
          const logo = input("logo", "", "file", false);
          logo.accept = "image/jpeg,image/png,image/webp";
          const logoControl = e("div", "", "rl-upload");
          const logoPreview = e("div", "", "shop-logo-preview");
          const drawLogo = (url?: string | null) => {
            logoPreview.replaceChildren();
            if (url && /^(https?:\/\/|blob:)/i.test(url)) { const img=e("img"); img.src=url; img.alt="Shop logo"; logoPreview.append(img); }
            else logoPreview.textContent = name.value.trim().slice(0,2).toUpperCase() || "HP";
          };
          drawLogo(p.logoUrl);
          logo.id="shop-logo-file"; logo.className="product-file-input";
          const logoButton=e("label",p.logoUrl ? "Replace logo" : "Upload logo","btn upload-action"); logoButton.htmlFor=logo.id;
          const logoHint=e("p","JPG, PNG or WebP · up to 2 MB","muted");
          let logoObjectUrl="";
          logo.onchange=()=>{ if(logoObjectUrl) URL.revokeObjectURL(logoObjectUrl); logoObjectUrl=""; const f=logo.files?.[0]; if(f){try{validPhoto(f,2); logoObjectUrl=URL.createObjectURL(f); logoHint.textContent=f.name;}catch(err){logo.value="";showError(errorMessage(err));}} drawLogo(logoObjectUrl || p.logoUrl); };
          window.addEventListener("pagehide",()=>{if(logoObjectUrl)URL.revokeObjectURL(logoObjectUrl);},{once:true});
          logoControl.append(e("p","Shop logo"),logoPreview,logo,logoButton,logoHint);
          form.append(
            logoControl,
            field("Shop name", name),
            field("Business type", type),
            field("Business address", address),
            field("Contact phone", phone),
            field("Description", desc),
            actions(
              button(
                "Save profile",
                async () => {
                  if (!form.reportValidity()) return;
                  const f = logo.files?.[0];
                  if (f) validPhoto(f, 2);
                  await request("PATCH", "/me", {
                    seller: {
                      businessName: name.value,
                      businessType: type.value,
                      businessAddress: address.value,
                      contactPhone: phone.value,
                      description: desc.value,
                    },
                  });
                  if (f) await upload("/me/logo", f);
                  await refresh();
                  showSuccess("Shop profile saved.");
                },
                "btn-primary",
              ),
            ),
          );
          form.onsubmit = (ev) => ev.preventDefault();
          const preview = panel(
            e("h2", "How buyers see it"),
            e("h3", p.businessName),
            e("p", p.businessAddress, "muted"),
            e("p", p.description ?? ""),
          );
          preview.classList.add("shop-profile-preview");
          const publicLogo=logoPreview.cloneNode(true) as HTMLElement;
          preview.insertBefore(publicLogo,preview.children[1]);
          const updatePreview=()=>{publicLogo.replaceChildren(...Array.from(logoPreview.childNodes).map(n=>n.cloneNode(true))); if(!publicLogo.childElementCount)publicLogo.textContent=name.value.trim().slice(0,2).toUpperCase()||"HP"; const h=preview.querySelector("h3"); if(h)h.textContent=name.value; const texts=preview.querySelectorAll("p"); if(texts[0])texts[0].textContent=address.value; if(texts[1])texts[1].textContent=desc.value;};
          [name,address,desc].forEach(n=>n.addEventListener("input",updatePreview));logo.addEventListener("change",updatePreview);
          const layout=e("div","","shop-profile-layout"); layout.append(form,preview); content.append(layout);
          return;
        }
      } else {
        if (screen === "users") {
          let users = await request<BackendUser[]>("GET", "/admin/users");
          const q = input("search", "", "search", false);
          q.placeholder = "Search username or email";
          const filter = select("filter", [
            ["", "All accounts"],
            ["buyer", "Buyers"],
            ["seller", "Sellers"],
            ["partner", "Partners"],
            ["admin", "Administrators"],
            ["banned", "Banned"],
          ]);
          const results = e("div");
          const draw = () => {
            const rows = users.filter(
              (u) =>
                (!filter.value ||
                  (filter.value === "banned"
                    ? u.status === "banned"
                    : u.role === filter.value)) &&
                `${u.username} ${u.email}`
                  .toLowerCase()
                  .includes(q.value.toLowerCase().trim()),
            );
            results.replaceChildren(
              rows.length
                ? table(
                    ["Username", "Role", "Status", "Actions"],
                    rows.map((u) => [
                      u.username,
                      u.role,
                      u.status,
                      u.role === "admin" ||
                      !["active", "banned"].includes(u.status)
                        ? "—"
                        : button(
                            u.status === "banned" ? "Unban user" : "Ban user",
                            async () => {
                              if (
                                await confirmAction(
                                  `${u.status === "banned" ? "Unban" : "Ban"} ${u.username}?`,
                                )
                              ) {
                                await request(
                                  "POST",
                                  `/admin/users/${path(u.id)}/${u.status === "banned" ? "unban" : "ban"}`,
                                );
                                await refresh();
                              }
                            },
                            "btn-danger",
                          ),
                    ]),
                  )
                : empty(
                    "No matching accounts",
                    "Try another search or filter.",
                  ),
            );
          };
          const count = e("p", `${users.length} accounts loaded`, "muted");
          const serverSearch = async () => {
            const params = new URLSearchParams();
            if (q.value.trim()) params.set("q", q.value.trim());
            if (filter.value === "banned") params.set("status", "banned");
            else if (filter.value) params.set("role", filter.value);
            users = await request<BackendUser[]>(
              "GET",
              `/admin/users?${params}`,
            );
            count.textContent = `${users.length} accounts loaded`;
            draw();
          };
          q.oninput = draw;
          filter.onchange = () =>
            void serverSearch().catch((err) => showError(errorMessage(err)));
          q.onkeydown = (ev) => {
            if (ev.key === "Enter") {
              ev.preventDefault();
              void serverSearch().catch((err) => showError(errorMessage(err)));
            }
          };
          draw();
          content.append(
            count,
            actions(
              q,
              filter,
              button("Search", serverSearch),
              button("Refresh", refresh),
            ),
            results,
          );
          return;
        }
        if (screen === "decisions") {
          const rows = await request<Decision[]>("GET", "/admin/decisions");
          content.append(
            rows.length
              ? table(
                  [
                    "Username",
                    "Role",
                    "Shop / organization",
                    "Decision",
                    "Date",
                    "Reason",
                  ],
                  rows.map((x) => [
                    x.username,
                    x.role,
                    x.shopName ?? "—",
                    x.decision,
                    phDate(x.createdAt),
                    x.reason ?? "—",
                  ]),
                )
              : empty("No decisions yet", "Approval history will appear here."),
          );
          return;
        }
        if (screen === "sessions") {
          const rows = await request<Session[]>("GET", "/admin/sessions");
          content.append(
            e(
              "p",
              "Accounts with activity in the past 30 minutes, not a live connection count.",
              "hint",
            ),
            actions(button("Refresh", refresh)),
            rows.length
              ? table(
                  ["Username", "Role", "Last seen"],
                  rows.map((x) => [x.username, x.role, phDate(x.lastSeenAt)]),
                )
              : empty(
                  "No recent sessions",
                  "Active sessions will appear here.",
                ),
          );
          return;
        }
        if (screen === "moderation") {
          const items = await request<
            (BackendListing & { flagReason: string | null })[]
          >("GET", "/admin/listings");
          const filter = select("filter", [
            ["", "All"],
            ["flagged", "Flagged"],
            ["active", "Active"],
            ["expired", "Expired"],
          ]);
          const list = e("div");
          const draw = () => {
            const subset = items.filter(
              (x) =>
                !filter.value ||
                (filter.value === "flagged"
                  ? x.flagged
                  : x.status === filter.value),
            );
            list.replaceChildren(
              subset.length
                ? grid(
                    subset.map((x) => {
                      const card = listingCard(x);
                      if (x.flagReason) card.append(e("p", x.flagReason));
                      card.append(
                        actions(
                          button(
                            x.flagged ? "Clear flag" : "Flag listing",
                            async () => {
                              await request(
                                "POST",
                                `/admin/listings/${path(x.id)}/${x.flagged ? "unflag" : "flag"}`,
                              );
                              await refresh();
                            },
                          ),
                          button(
                            "Remove listing",
                            async () => {
                              if (
                                await confirmAction(
                                  `Remove ${x.name} from the marketplace?`,
                                )
                              ) {
                                await request(
                                  "DELETE",
                                  `/admin/listings/${path(x.id)}`,
                                );
                                await refresh();
                              }
                            },
                            "btn-danger",
                          ),
                        ),
                      );
                      return card;
                    }),
                  )
                : empty(
                    "No listings match",
                    "Marketplace listings will appear here.",
                  ),
            );
          };
          filter.onchange = draw;
          draw();
          content.append(actions(filter, button("Refresh", refresh)), list);
          return;
        }
      }
    }
    await refresh();
  } catch (err) {
    message(errorMessage(err));
  }
}

import {
  buyerApi,
  watchStock,
  type CartItem,
  type LiveOrder,
} from "../api/buyer";
import { errorMessage } from "../api/client";
import { showError, showSuccess } from "./request";
import { confirmAction } from "./confirm-action";
import type { BackendListing } from "../api/partner-data";
import { requireRole } from "./account-ui";
import { peso } from "../data/types";
import {
  moneyInput,
  mountMoneyControls,
  expiryTimeControl,
  phDate,
  phTimestamp,
} from "./form-utils";
const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = "",
  cls = "",
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const link = (label: string, href: string) => {
  const a = el("a", label, "btn");
  a.href = href;
  return a;
};
const btn = (
  label: string,
  action: () => void | Promise<void>,
  primary = false,
) => {
  const button = el("button", label, `btn${primary ? " btn-primary" : ""}`);
  button.type = "button";
  button.onclick = async () => {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      await action();
    } catch (e) {
      showError(errorMessage(e));
    } finally {
      button.disabled = button.dataset.unavailable === "true";
      button.removeAttribute("aria-busy");
    }
  };
  return button;
};
const money = (value: string | number | null | undefined) =>
  peso(Number(value ?? 0));
const date = phDate;
const detailHref = (id: string) => `/buyer/detail?id=${encodeURIComponent(id)}`;
const shopHref = (id: string) => `/buyer/shop-profile?id=${encodeURIComponent(id)}`;
function shopLink(item: BackendListing) { const a=el("a",item.shopName || "View shop","shop-name-link"); a.href=shopHref(item.id); return a; }
function shopSummary(item: BackendListing) {
  const summary=el("section","","panel buyer-shop-summary");
  const logo=el("div","","shop-logo-preview");
  if(item.shopLogoUrl && /^https?:\/\//i.test(item.shopLogoUrl)){const img=el("img");img.src=item.shopLogoUrl;img.alt="Shop logo";logo.append(img);}else logo.textContent=(item.shopName || "HP").slice(0,2).toUpperCase();
  const info=el("div","","shop-summary-info");info.append(el("h2",item.shopName || "Shop"));
  if(item.shopBusinessType)info.append(el("p",item.shopBusinessType,"muted"));
  if(item.shopAddress)info.append(el("p",item.shopAddress));
  if(item.shopDescription)info.append(el("p",item.shopDescription));
  summary.append(logo,info);return summary;
}
function photo(item: BackendListing) {
  if (!item.imageUrl || !/^https?:\/\//i.test(item.imageUrl))
    return el("div", "No product photo", "panel live-empty muted");
  const image = el("img");
  image.alt = item.name;
  image.loading = "lazy";
  image.src = item.imageUrl;
  return image;
}
function emptyState(title: string, description: string, action?: HTMLElement) {
  const node = el("section", "", "panel live-empty live-empty-state");
  node.append(el("h2", title), el("p", description, "muted"));
  if (action) node.append(action);
  return node;
}
function card(item: BackendListing) {
  const node = el("article", "", "panel live-card");
  node.dataset.stockId = item.id;
  node.classList.add("product-card");
  const price = el("p", "", "live-price");
  price.append(
    el("del", money(item.originalPrice)),
    el(
      "span",
      `${money(item.discountedPrice)} · ${Math.round(100 * (1 - Number(item.discountedPrice) / Math.max(Number(item.originalPrice), 0.01)))}% off`,
    ),
  );
  node.append(
    photo(item),
    el("h2", item.name),
    shopLink(item),
    price,
    el("p", item.status === "active" && item.channel === "marketplace" && item.quantity > 0 && Date.parse(item.expiresAt) > Date.now() ? `${item.quantity} in stock` : "Currently unavailable", "small"),
    el("p", `Expires ${date(item.expiresAt)}`, "small"),
    el("p", item.pickupLocation, "small"),
    el(
      "p",
      `${item.allowsPickup ? "Pickup" : ""}${item.allowsPickup && item.allowsDelivery ? " / " : ""}${item.allowsDelivery ? `Delivery (${money(item.deliveryFee)})` : ""}`,
      "small",
    ),
  );
  node.children[4]?.setAttribute("data-stock-label", "");
  if (Number(item.originalPrice) > Number(item.discountedPrice))
    node.append(
      el(
        "p",
        `You save ${money(Number(item.originalPrice) - Number(item.discountedPrice))} each`,
        "small",
      ),
    );
  return node;
}
function input(type: string, name: string, value = "") {
  const node = el("input", "", "input");
  node.type = type;
  node.name = name;
  node.value = value;
  return node;
}
function select(name: string, choices: [string, string][]) {
  const node = el("select", "", "input");
  node.name = name;
  choices.forEach(([value, label]) => {
    const option = el("option", label);
    option.value = value;
    node.append(option);
  });
  return node;
}
function field(label: string, control: HTMLElement) {
  const node = el("label", label);
  node.append(control);
  return node;
}
export async function initBuyer(): Promise<void> {
  const root = document.querySelector<HTMLElement>("[data-live-buyer]");
  if (!root) return;
  const status = root.querySelector<HTMLElement>("[data-live-status]")!;
  const content = root.querySelector<HTMLElement>("[data-live-content]")!;
  const screen = root.dataset.liveBuyer;
  const message = (text: string) => {
    status.textContent = text;
    status.hidden = !text;
    status.classList.toggle("live-loading",text.startsWith("Loading"));
  };
  try {
    const account = await requireRole("buyer");
    const key = (name: string) => `hapag:${account.id}:${name}`;
    const load = <T>(name: string, fallback: T): T => {
      try {
        return (
          JSON.parse(localStorage.getItem(key(name)) ?? "null") ?? fallback
        );
      } catch {
        return fallback;
      }
    };
    const store = (name: string, value: unknown) =>
      localStorage.setItem(key(name), JSON.stringify(value));
    const cart = () =>
      load<CartItem[]>("cart", []).filter(
        (line) =>
          typeof line.listingId === "string" &&
          Number.isInteger(line.quantity) &&
          line.quantity > 0,
      );
    const add = (item: BackendListing, quantity: number) => {
      const lines = cart();
      const existing = lines.find((line) => line.listingId === item.id);
      const total = (existing?.quantity ?? 0) + quantity;
      if (
        !Number.isInteger(quantity) || quantity < 1 ||
        item.channel !== "marketplace" ||
        item.status !== "active" ||
        Date.parse(item.expiresAt) <= Date.now() ||
        total > item.quantity ||
        total > 100
      )
        throw new Error("Not enough available stock.");
      if (existing) existing.quantity = total;
      else {
        if (lines.length >= 20)
          throw new Error("Cart can contain up to 20 different listings.");
        lines.push({ listingId: item.id, quantity });
      }
      store("cart", lines);
      document.dispatchEvent(new Event("hapag-cart-change"));
      showSuccess(`${quantity} × ${item.name} added to cart.`);
    };
    if (
      screen === "shop" ||
      screen === "wishlist" ||
      screen === "compare" ||
      screen === "detail" || screen === "shop-profile"
    ) {
      let saved = new Set((await buyerApi.saved()).map((item) => item.id));
      const grid = el(
        "div",
        "",
        `live-grid${screen === "compare" ? " live-compare" : ""}`,
      );
      const renderItem = (item: BackendListing, comparePick = false) => {
        const node = card(item);
        const actions = el("div", "", "live-actions");
        const details = link("Details", detailHref(item.id));
        const save = btn(
          saved.has(item.id) ? "♥" : "♡",
          async () => {
            const next = !saved.has(item.id);
            await buyerApi.save(item.id, next);
            if (next) saved.add(item.id);
            else saved.delete(item.id);
            document
              .querySelectorAll<HTMLButtonElement>(
                `[data-save-id="${CSS.escape(item.id)}"]`,
              )
              .forEach((button) => {
                button.textContent = next ? "♥" : "♡";
                button.title = next ? "Remove from wishlist" : "Save to wishlist";
                button.setAttribute("aria-label", button.title);
                button.setAttribute("aria-pressed", String(next));
              });
            showSuccess(next ? "Saved to wishlist." : "Removed from wishlist.");
            if (screen === "wishlist" && !next) {
              node.remove();
              grid.dispatchEvent(new Event("change", { bubbles: true }));
            }
          },
        );
        save.dataset.saveId = item.id;
        save.setAttribute("aria-pressed", String(saved.has(item.id)));
        save.classList.add("wishlist-heart");
        save.title = saved.has(item.id) ? "Remove from wishlist" : "Save to wishlist";
        save.setAttribute("aria-label", save.title);
        details.classList.add("btn-primary");
        if (screen !== "detail") {
          actions.append(details, save);
          const image = node.firstElementChild;
          if (image) { const photoLink = link("", detailHref(item.id)); photoLink.className = "product-photo-link"; photoLink.setAttribute("aria-label", `View ${item.name}`); image.replaceWith(photoLink); photoLink.append(image); }
        } else actions.append(save);
        node.append(actions);
        if (comparePick) {
          const box = input("checkbox", "compare", item.id);
          box.className = "";
          box.addEventListener("change", () => {
            const picked = grid.querySelectorAll("input:checked");
            if (picked.length > 3) {
              box.checked = false;
              message("Choose up to three listings.");
            }
          });
          const pick=field("Select to compare", box); pick.className="compare-pick";node.append(pick);
        }
        return node;
      };
      if (screen === "shop") {
        const form = el("form", "", "live-toolbar");
        const search = input("search", "q");
        search.placeholder = "Search food…";
        search.maxLength = 100;
        const recent = el("datalist");
        recent.id = "recent-searches";
        search.setAttribute("list", recent.id);
        const updateRecent = () =>
          recent.replaceChildren(
            ...load<string[]>("searches", []).map((term) => {
              const option = el("option");
              option.value = term;
              return option;
            }),
          );
        updateRecent();
        const category = select("category", [
          ["", "All"],
          ["bread", "Bread"],
          ["pastries", "Pastries"],
          ["savory", "Savory"],
          ["cakes", "Cakes"],
          ["fruit-cups", "Fruit cups"],
          ["groceries", "Groceries"],
          ["other", "Other"],
        ]);
        const sort = select("sort", [
          ["newest", "Newest"],
          ["price-asc", "Lowest price"],
          ["price-desc", "Highest price"],
          ["discount", "Biggest discount"],
          ["expiring", "Expiring soon"],
          ["relevance", "Relevance"],
        ]);
        const min = input("number", "minPrice");
        min.placeholder = "₱0";
        min.min = "0";
        moneyInput(min);
        const max = input("number", "maxPrice");
        max.placeholder = "Any price";
        max.min = "0";
        moneyInput(max);
        const discount = input("number", "minDiscount");
        discount.placeholder = "0%";
        discount.min = "0";
        discount.max = "100";
        const expires = input("date", "expiryDate");
        const expiryControl = expiryTimeControl("expiryTime", "", false);
        const expiryTime = expiryControl.value;
        const submit = el("button", "Search", "btn btn-primary");
        submit.type = "submit";
        form.append(
          field("Search", search),
          recent,
          field("Category", category),
          field("Sort", sort),
          field("Minimum price", min),
          field("Maximum price", max),
          field("Minimum discount (%)", discount),
          field("Expires before (PH date)", expires),
          field("Expiry cutoff time (PH, optional)", expiryControl.wrap),
          submit,
        );
        const reset = el("button", "Clear filters", "btn");
        reset.type = "button";
        form.append(reset);
        const featured = el("div", "", "live-grid");
        const recommendationSection = el("section");
        recommendationSection.hidden = true;
        recommendationSection.append(el("h2", "Picked for you"), featured);
        const shelvesHeading = el("h2", "Fresh from today’s shelves");
        content.append(form, recommendationSection, shelvesHeading, grid);
        mountMoneyControls(form);
        const cartTools = el("div", "", "live-actions shop-cart-tools");
        const cartLink = link("View cart", "/buyer/cart");
        const showCart = () => { const count = cart().reduce((sum, line) => sum + line.quantity, 0); cartLink.textContent = `View cart (${count})`; };
        cartTools.append(cartLink, link("Wishlist", "/buyer/wishlist"));
        content.prepend(cartTools); showCart();
        document.addEventListener("hapag-cart-change", showCart);
        let recommendations: BackendListing[] = [];
        void buyerApi
          .recommendations()
          .then((items) => {
            recommendations = items;
            featured.replaceChildren(...items.map((item) => renderItem(item)));
            recommendationSection.hidden = !items.length || Array.from(new FormData(form)).some(([k,v])=>k!=="sort" && String(v).trim());
          })
          .catch(() => {
            recommendationSection.hidden = true;
          });
        let sequence = 0;
        let visible: BackendListing[] = [];
        const refresh = async (background = false) => {
          const n = ++sequence;
          if(!background) message("Loading listings…");
          const query = new URLSearchParams();
          new FormData(form).forEach((v, k) => {
            if (String(v).trim() && !["expiryDate", "expiryTime"].includes(k))
              query.set(k, String(v).trim());
          });
          if (expires.value)
            query.set(
              "expiresBefore",
              phTimestamp(expires.value, expiryTime.value || "23:59"),
            );
          recommendationSection.hidden = !recommendations.length || Array.from(query.keys()).some(k=>k!=="sort");
          try {
            const items = await buyerApi.browse(query);
            if (n !== sequence) return;
            visible = items;
            grid.replaceChildren(...items.map((item) => renderItem(item)));
            if (!Array.from(query.keys()).some((key) => key !== "sort")) {
              try {
                localStorage.setItem(
                  "hapag-public-shop",
                  JSON.stringify({
                    at: Date.now(),
                    items: items
                      .slice(0, 100)
                      .map(
                        ({ name, shopName, discountedPrice, expiresAt }) => ({
                          name,
                          shopName,
                          discountedPrice,
                          expiresAt,
                        }),
                      ),
                  }),
                );
              } catch {
                /* storage unavailable */
              }
            }
            message("");
            if (!items.length) {
              const empty = el("div", "", "panel live-empty");
              const filtered = Array.from(query.keys()).some(
                (key) => key !== "sort",
              );
              empty.append(
                el(
                  "h2",
                  filtered
                    ? "No matching listings"
                    : "No food available right now",
                ),
                el(
                  "p",
                  filtered
                    ? "Try a different search or clear your filters."
                    : "New listings will appear here when local sellers add available food.",
                  "muted",
                ),
              );
              empty.append(
                btn(filtered ? "Clear filters" : "Refresh listings", () => {
                  if (filtered) {
                    form.reset();
                    [min, max].forEach(x => x.setCustomValidity(""));
                    expiryControl.clear();
                  }
                  return refresh();
                }),
              );
              grid.append(empty);
            }
          } catch (e) {
            if (n === sequence) message(errorMessage(e));
          }
        };
        reset.onclick = () => {
          form.reset();
          [min, max].forEach(x => x.setCustomValidity(""));
          expiryControl.clear();
          void refresh();
        };
        form.addEventListener("input", () => {
          max.setCustomValidity(
            max.value && !/^\d+(?:\.\d{1,2})?$/.test(max.value)
              ? "Enter up to two decimal places."
              : min.value && max.value && Number(min.value) > Number(max.value)
                ? "Maximum must be at least the minimum."
                : "",
          );
          expiryControl.validate(Boolean(expires.value));
        });
        form.onsubmit = (e) => {
          e.preventDefault();
          expiryControl.validate(Boolean(expires.value));
          if (!form.reportValidity()) return;
          if (min.value && max.value && Number(min.value) > Number(max.value)) {
            message("Minimum price cannot exceed maximum price.");
            return;
          }
          const term = search.value.trim();
          if (term) {
            store(
              "searches",
              [
                term,
                ...load<string[]>("searches", []).filter(
                  (x) => x.toLowerCase() !== term.toLowerCase(),
                ),
              ].slice(0, 10),
            );
            updateRecent();
          }
          void refresh();
        };
        let stockRefresh = 0;
        watchStock((event) => {
          [...visible, ...recommendations]
            .filter((item) => item.id === event.listingId)
            .forEach((item) => {
              item.quantity = event.quantity;
              item.status = event.status;
            });
          [grid, featured].forEach((section) => {
            const node = section.querySelector<HTMLElement>(
              `[data-stock-id="${CSS.escape(event.listingId)}"]`,
            );
            const label = node?.querySelector("[data-stock-label]");
            if (label) label.textContent = `${event.quantity} in stock`;
            if (node && (event.quantity <= 0 || event.status !== "active")) { node.remove(); if (section === featured && !featured.children.length) recommendationSection.hidden = true; }
          });
          window.clearTimeout(stockRefresh);
          stockRefresh = window.setTimeout(() => { void refresh(true); }, 500);
        });
        window.addEventListener("pagehide",()=>window.clearTimeout(stockRefresh),{once:true});
        await refresh();
        return;
      }
      if (screen === "wishlist") {
        const compare = btn(
          "Compare selected",
          () => {
            const ids = Array.from(
              grid.querySelectorAll<HTMLInputElement>("input:checked"),
            ).map((x) => x.value);
            if (ids.length < 2) throw new Error("Choose two or three items.");
            store("compare", ids);
            location.assign("/buyer/compare");
          },
          true,
        );
        compare.disabled = true;
        const updateCompare = () => {
          const n = grid.querySelectorAll("input:checked").length;
          compare.disabled = n < 2 || n > 3;
          if (!grid.querySelector("[data-stock-id]"))
            grid.replaceChildren(
              emptyState(
                "Nothing saved yet",
                "Save food from the Shop to compare listings.",
                link("Browse shop", "/buyer/shop"),
              ),
            );
        };
        grid.addEventListener("change", updateCompare);
        const tools = el("div", "", "live-actions");
        tools.append(compare);
        content.append(tools, grid);
        const items = await buyerApi.saved();
        grid.replaceChildren(...items.map((x) => renderItem(x, true)));
        message("");
        updateCompare();
        return;
      }
      if (screen === "compare") {
        const ids = load<string[]>("compare", []).slice(0, 3);
        const items = (await buyerApi.saved()).filter((x) =>
          ids.includes(x.id),
        );
        content.append(link("← Back to wishlist", "/buyer/wishlist"));
        if (items.length < 2) {content.append(emptyState("Choose two or three listings", "Select available items in your Wishlist to compare them.", link("Open wishlist", "/buyer/wishlist"))); message(""); return;}
        const wrap=el("div","","comparison-wrap"); const table=el("table","","comparison-table");
        const header=el("thead"); const top=el("tr"); const first=el("th","Product");first.scope="col";top.append(first);
        for(const item of items){const th=el("th");th.scope="col";th.append(photo(item),el("h2",item.name),shopLink(item),link("View details",detailHref(item.id)));top.append(th);} header.append(top); table.append(header);
        const body=el("tbody"); const rows: [string,(item:BackendListing)=>string][]=[
          ["Original price",x=>money(x.originalPrice)], ["Sale price",x=>money(x.discountedPrice)],
          ["Discount",x=>`${Math.round(100*(1-Number(x.discountedPrice)/Math.max(Number(x.originalPrice),.01)))}%`],
          ["Savings each",x=>money(Number(x.originalPrice)-Number(x.discountedPrice))], ["Stock",x=>String(x.quantity)],
          ["Availability",x=>x.status==="active" && x.channel==="marketplace" && x.quantity>0 && Date.parse(x.expiresAt)>Date.now()?"Available":"Unavailable"],
          ["Expiry",x=>date(x.expiresAt)], ["Fulfillment",x=>[x.allowsPickup?"Pickup":"",x.allowsDelivery?`Delivery (${money(x.deliveryFee)})`:""].filter(Boolean).join(" / ")], ["Pickup location",x=>x.pickupLocation], ["Description",x=>x.description]];
        for(const [label,value] of rows){const tr=el("tr");const th=el("th",label);th.scope="row";tr.append(th,...items.map(item=>el("td",value(item))));body.append(tr);}table.append(body);wrap.append(table);content.append(wrap);message("");
        return;
      }
      const id = new URLSearchParams(location.search).get("id");
      if (!id) throw new Error("Choose a listing from the Shop.");
      const item = await buyerApi.listing(id);
      if(screen === "shop-profile") {
        content.append(link("← Back to shop", "/buyer/shop"), shopSummary(item), el("h2","Available food from this shop"),grid);
        const listings=(await buyerApi.browse(new URLSearchParams({sellerId:item.sellerId}))).filter(x=>x.sellerId===item.sellerId);
        grid.replaceChildren(...listings.map(x=>renderItem(x))); if(!listings.length)grid.append(emptyState("No available food", "Check back when this shop posts new listings.")); message("");return;
      }
      const node = renderItem(item);
      node.classList.add("product-detail");
      const image = node.firstElementChild!;
      const info = el("div", "", "detail-info");
      Array.from(node.children).slice(1).forEach(child => info.append(child));
      node.append(info);
      const quantity = input("number", "quantity", "1");
      quantity.min = "1"; quantity.step = "1"; quantity.required = true;
      const total = el("p", "", "detail-total");
      const feedback = el("p", "", "detail-feedback"); feedback.setAttribute("role", "status");
      const remaining = () => Math.max(0, Math.min(100, item.quantity) - (cart().find(x => x.listingId === item.id)?.quantity ?? 0));
      const buy = btn("Add to cart", () => {
        if (!quantity.reportValidity()) return;
        const count = Number(quantity.value);
        add(item, count);
        feedback.textContent = `${count} added to your cart. You can keep shopping or view your cart.`;
        updateQuantity();
      }, true);
      const updateQuantity = () => {
        quantity.max = String(remaining());
        quantity.disabled = remaining() === 0 || item.status !== "active" || item.channel !== "marketplace" || Date.parse(item.expiresAt) <= Date.now();
        buy.dataset.unavailable = String(quantity.disabled);
        buy.disabled = quantity.disabled;
        if (!quantity.disabled && Number(quantity.value) > remaining()) quantity.value = String(remaining());
        total.textContent = `Total: ${money(Number(item.discountedPrice) * (Number(quantity.value) || 0))}`;
      };
      quantity.addEventListener("input", updateQuantity);
      info.append(el("p", item.description, "detail-description"), field("Quantity", quantity), total, el("p", "", "detail-limit"), buy, feedback, link("View cart", "/buyer/cart"));
      node.querySelector(".detail-limit")!.textContent = "Maximum 100 units per listing per order, subject to stock.";
      image.classList.add("detail-photo");
      const back = link("← Back to shop", "/buyer/shop"); back.classList.add("compact-link");
      content.append(back, node, shopSummary(item)); updateQuantity();
      message("");
      watchStock((event) => {
        if (event.listingId !== item.id) return;
        item.quantity = event.quantity;
        item.status = event.status;
        updateQuantity();
        const label = node.querySelector("[data-stock-label]");
        if (label) label.textContent = `${event.quantity} in stock`;
        if (quantity.disabled) feedback.textContent="This listing is unavailable or your cart already contains the maximum quantity.";
      });
      const reviews = await buyerApi.reviews(id).catch(() => null);
      if (!reviews) { content.append(el("p", "Could not load reviews. Refresh to retry.", "muted")); return; }
      content.append(
        el(
          "h2",
          `Reviews · ${reviews.sellerAverage ?? "Not rated"} (${reviews.sellerReviewCount})`,
        ),
      );
      reviews.items.forEach((review) =>
        content.append(
          el(
            "p",
            `${review.author} · ${review.rating}/5 — ${review.comment ?? ""}`,
            "panel live-card",
          ),
        ),
      );
      message("");
      return;
    }
    if (screen === "cart" || screen === "checkout") {
      const lines = cart();
      if (!lines.length) {
        message("");
        content.append(
          emptyState(
            "Your cart is empty",
            "Add food from the Shop before checking out.",
            link("Browse shop", "/buyer/shop"),
          ),
        );
        return;
      }
      const results = await Promise.allSettled(
        lines.map((line) => buyerApi.listing(line.listingId)),
      );
      const items = lines.map((line, i) => ({
        line,
        item: results[i]?.status === "fulfilled" ? results[i].value : undefined,
      }));
      if (screen === "cart") {
        const total = el("h2");
        const savings = el("p");
        const checkout = link("Continue to checkout", "/buyer/checkout");
        const refresh = () => {
          const qty = (id: string) =>
            cart().find((y) => y.listingId === id)?.quantity ?? 0;
          total.textContent = `Subtotal: ${money(items.reduce((sum, x) => sum + Number(x.item?.discountedPrice ?? 0) * qty(x.line.listingId), 0))}`;
          savings.textContent = `You save ${money(items.reduce((sum, x) => sum + (Number(x.item?.originalPrice ?? 0) - Number(x.item?.discountedPrice ?? 0)) * qty(x.line.listingId), 0))}. Delivery fees are calculated at checkout.`;
        };
        const cartGrid = el("div", "", "live-grid cart-grid");
        items.forEach(({ line, item }) => {
          const row = el("article", "", "panel live-card cart-card");
          if (item) row.append(photo(item));
          row.append(el("h2", item?.name ?? "Unavailable listing"));
          if (item) {
            const lineTotal = el("strong", money(Number(item.discountedPrice) * line.quantity));
            const qty = input("number", "quantity", String(line.quantity));
            qty.min = "1";
            qty.step = "1";
            qty.max = String(Math.min(100, item.quantity));
            qty.required = true;
            qty.onchange = () => {
              if (!qty.reportValidity()) return;
              store(
                "cart",
                cart().map((x) =>
                  x.listingId === line.listingId
                    ? { ...x, quantity: Number(qty.value) }
                    : x,
                ),
              );
              lineTotal.textContent = money(Number(item.discountedPrice) * Number(qty.value));
              refresh();
            };
            row.append(
              el(
                "p",
                `${money(item.discountedPrice)} each · ${item.quantity} left`,
              ),
              el(
                "p",
                item.allowsDelivery
                  ? `Delivery available · ${money(item.deliveryFee)} per order`
                  : "Pickup only",
                "small",
              ),
              field("Quantity", qty),
              lineTotal,
            );
          }
          row.append(
            btn("Remove", async () => {
              if (!(await confirmAction(`Would you like to remove ${item?.name ?? "this item"} from your cart?`, "Remove", "Remove item?", true))) return;
              store(
                "cart",
                cart().filter((x) => x.listingId !== line.listingId),
              );
              row.remove();
              showSuccess("Item removed from your cart.");
              document.dispatchEvent(new Event("hapag-cart-change"));
              if (!cart().length) {
                content.replaceChildren(
                  emptyState(
                    "Your cart is empty",
                    "Add food from the Shop before checking out.",
                    link("Browse shop", "/buyer/shop"),
                  ),
                );
              } else refresh();
            }),
          );
          cartGrid.append(row);
        });
        content.append(cartGrid);
        const foot = el("div", "", "live-actions");
        foot.append(checkout);
        content.append(total, savings, foot);
        refresh();
        message("");
        return;
      }
      if (
        items.some(
          ({ line, item }) =>
            !item ||
            item.channel !== "marketplace" ||
            item.status !== "active" ||
            Date.parse(item.expiresAt) <= Date.now() ||
            line.quantity > item.quantity,
        )
      ) {
        message(
          "Some items are no longer available at the selected quantity. Update your cart.",
        );
        content.append(link("← Back to cart", "/buyer/cart"));
        return;
      }
      const pickup = items.every((x) => x.item?.allowsPickup);
      const delivery = items.every((x) => x.item?.allowsDelivery);
      if (!pickup && !delivery) {
        message(
          "These items have no common fulfillment option. Separate your cart into different orders.",
        );
        content.append(link("← Back to cart", "/buyer/cart"));
        return;
      }
      const form = el("form", "", "panel live-card live-form");
      const fulfillment = select("fulfillment", [
        ...(pickup ? [["pickup", "Pickup"] as [string, string]] : []),
        ...(delivery ? [["delivery", "Delivery"] as [string, string]] : []),
      ]);
      const address = input("text", "address");
      address.minLength = 5;
      address.maxLength = 255;
      address.autocomplete = "street-address";
      const addressField = field("Delivery address", address);
      const payment = select("payment", []);
      const summary = el("p");
      const total = items.reduce(
        (sum, x) => sum + Number(x.item!.discountedPrice) * x.line.quantity,
        0,
      );
      const fee = items.reduce(
        (sum, x) => sum + Number(x.item!.deliveryFee ?? 0),
        0,
      );
      const update = () => {
        const isDelivery = fulfillment.value === "delivery";
        addressField.hidden = !isDelivery;
        address.required = isDelivery;
        address.disabled = !isDelivery;
        payment.replaceChildren(
          ...select("payment", [
            [
              isDelivery ? "cash-on-delivery" : "pay-on-pickup",
              isDelivery ? "Cash on delivery" : "Pay on pickup",
            ],
            ["gcash-simulated", "GCash (simulation)"],
            ["card-simulated", "Card (simulation)"],
          ]).children,
        );
        summary.textContent = `Food: ${money(total)} · Delivery: ${money(isDelivery ? fee : 0)} · Total: ${money(total + (isDelivery ? fee : 0))}`;
      };
      fulfillment.onchange = update;
      address.addEventListener("input", () =>
        address.setCustomValidity(
          fulfillment.value === "delivery" && address.value.trim().length < 5
            ? "Enter a complete delivery address."
            : "",
        ),
      );
      const submit = el("button", "Place order", "btn btn-primary");
      submit.type = "submit";
      form.append(
        field("Fulfillment", fulfillment),
        addressField,
        field("Payment method", payment),
        summary,
        el(
          "p",
          "Simulated payment only. No real card or wallet details are collected.",
          "hint",
        ),
        submit,
      );
      content.append(link("← Back to cart", "/buyer/cart"), form);
      update();
      message("");
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (
          fulfillment.value === "delivery" &&
          address.value.trim().length < 5
        ) {
          message("Enter a complete delivery address.");
          address.focus();
          return;
        }
        if (submit.disabled) return;
        submit.disabled = true;
        submit.setAttribute("aria-busy", "true");
        try {
          await buyerApi.checkout({
            items: lines,
            fulfillmentType:
              fulfillment.value === "delivery" ? "delivery" : "pickup",
            deliveryAddress:
              fulfillment.value === "delivery"
                ? address.value.trim()
                : undefined,
            paymentMethod: payment.value,
          });
          try {
            store("cart", []);
          } catch {
            /* order already placed; avoid retrying */
          }
          location.assign("/buyer/pending");
        } catch (error) {
          message(errorMessage(error));
          submit.removeAttribute("aria-busy");
          const code = (error as { status?: number })?.status;
          if (code === 0 || Number(code) >= 500) {
            content.append(
              emptyState(
                "Check your order status",
                "The request may have completed. Check pending orders before placing another order.",
                link("View pending orders", "/buyer/pending"),
              ),
            );
          } else submit.disabled = false;
        }
      };
      return;
    }
    if (screen === "pending" || screen === "history") {
      const terminal = (order: LiveOrder) =>
        ["picked-up", "delivered", "cancelled"].includes(order.status);
      const refresh = async () => {
        const orders = (await buyerApi.orders()).filter((x) =>
          screen === "history" ? terminal(x) : !terminal(x),
        );
        content.replaceChildren();
        message("");
        if (!orders.length)
          content.append(
            emptyState(
              screen === "pending"
                ? "No pending orders"
                : "No completed orders yet",
              screen === "pending"
                ? "Your active reservations and deliveries will appear here."
                : "Your completed orders, receipts and reviews will appear here.",
              link("Browse shop", "/buyer/shop"),
            ),
          );
        orders.forEach((order) => {
          const row = el("article", "", "panel live-card");
          row.classList.add("order-card");
          if (order.imageUrl && /^https?:\/\//i.test(order.imageUrl)) { const img = el("img"); img.src = order.imageUrl; img.alt = order.foodName; img.loading = "lazy"; row.append(img); }
          row.append(
            el("h2", order.foodName),
            el(
              "p",
              `${order.shopName} · ${order.quantity} ${order.quantity === 1 ? "item" : "items"} · ${money(Number(order.total) + Number(order.deliveryFee ?? 0))}`,
            ),
            el(
              "p",
              `Status: ${(order.deliveryStatus ?? order.status).replace(/-/g, " ")} · Payment: ${(order.paymentStatus ?? "Not recorded").replace(/-/g, " ")}`,
            ),
            el(
              "p",
              order.fulfillmentType === "delivery"
                ? `Delivery to ${order.deliveryAddress ?? ""}`
                : `Pickup at ${order.pickupLocation} · Code: ${order.pickupCode}`,
            ),
          );
          const actions = el("div", "", "live-actions");
          actions.append(
            btn("Receipt", async () => {
              const blob = await buyerApi.receipt(order.id);
              const url = URL.createObjectURL(blob);
              const a = el("a");
              a.href = url;
              a.download = `receipt-${order.id}.html`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
            }),
          );
          if (order.status === "reserved")
            actions.append(
              btn("Cancel order", async () => {
                if (!(await confirmAction("Cancel this reservation?", "Cancel order", "Cancel reservation?", true))) return;
                await buyerApi.cancel(order.id);
                await refresh();
              }),
            );
          if (
            (order.status === "picked-up" || order.status === "delivered") &&
            order.reviewed === true
          ) {
            row.append(el("p", "Review submitted."));
          } else if (
            order.status === "picked-up" ||
            order.status === "delivered"
          ) {
            const form = el("form", "", "live-form");
            const rating = input("hidden", "rating", "");
            const stars = el("fieldset", "", "rating-stars");
            stars.append(el("legend", "Rate your purchase"));
            const starRow = el("div", "", "star-row");
            for (let n = 1; n <= 5; n++) {
              const star = el("input"); star.type = "radio"; star.name = `stars-${order.id}`; star.value = String(n); star.required = true;
              const title = `${n} ${n === 1 ? "star" : "stars"}`;
              const starLabel = el("label", "", "star-option");
              star.setAttribute("aria-label", title); starLabel.title = title;
              const shape = el("span", "★"); shape.setAttribute("aria-hidden", "true");
              starLabel.append(star, shape); starRow.append(starLabel);
              star.addEventListener("change", () => { rating.value = String(n); Array.from(starRow.children).forEach((x, i) => x.classList.toggle("selected", i < n)); });
            }
            stars.append(starRow, rating);
            const comment = el("textarea", "", "input");
            comment.maxLength = 1000;
            const submit = el("button", "Submit review", "btn");
            submit.type = "submit";
            form.append(
              stars,
              field("Comment (optional)", comment),
              submit,
            );
            form.onsubmit = async (e) => {
              e.preventDefault();
              submit.disabled = true;
              try {
                await buyerApi.review(
                  order.id,
                  Number(rating.value),
                  comment.value,
                );
                order.reviewed = true;
                showSuccess("Review submitted.");
                form.replaceChildren(el("p", "Review submitted."));
              } catch (error) {
                if ((error as { status?: number })?.status === 409 && /already reviewed/i.test(errorMessage(error))) {
                  form.replaceChildren(el("p", "Review already submitted."));
                } else { showError(errorMessage(error)); submit.disabled = false; }
              }
            };
            row.append(form);
          }
          row.append(actions);
          content.append(row);
        });
      };
      await refresh();
      if (screen === "pending") {
        window.setInterval(() => {
          if (document.visibilityState === "visible")
            void refresh().catch((e) => message(errorMessage(e)));
        }, 30000);
      }
      return;
    }
    if (screen === "notifications") {
      await renderNotifications(content, message);
      return;
    }
    message("");
  } catch (error) {
    message(errorMessage(error));
  }
}
export async function renderNotifications(
  content: HTMLElement,
  message: (text: string) => void,
): Promise<void> {
  const refresh = async () => {
    const items = await buyerApi.notifications();
    const unread = items.filter((x) => !x.readAt).length;
    document
      .querySelectorAll<HTMLElement>("[data-live-unread]")
      .forEach((node) => {
        node.hidden = !unread;
        node.textContent = String(unread);
        node.setAttribute("aria-label", `${unread} unread`);
      });
    const mark = btn("Mark all as read", async () => {
      await buyerApi.readAll();
      await refresh();
    });
    mark.disabled = !unread;
    const toolbar = el("div", "", "live-actions");
    toolbar.append(mark);
    content.replaceChildren(toolbar);
    message("");
    if (!items.length)
      content.append(
        emptyState(
          "No notifications yet",
          "New account and order updates will appear here.",
        ),
      );
    items.forEach((item) => {
      const row = el("article", "", "panel live-card notification-card");
      const controls = el("div", "", "live-actions notification-actions");
      row.append(
        el("h2", item.title),
        el(
          "p",
          item.type === "account.approved" &&
            document.querySelector("[data-required-role=partner]")
            ? "You can now buy or claim surplus food on the Surplus Board."
            : item.body,
        ),
        el(
          "p",
          `${date(item.createdAt)} · ${item.readAt ? "Read" : "Unread"}`,
          "muted",
        ),
      );
      if (
        item.link?.startsWith("/") &&
        !item.link.startsWith("//") &&
        !item.link.includes("\\")
      )
        controls.append(link("View", item.link));
      if (!item.readAt)
        controls.append(
          btn("Mark read", async () => {
            await buyerApi.read(item.id);
            await refresh();
          }),
        );
      if(controls.childElementCount) row.append(controls);
      content.append(row);
    });
  };
  await refresh();
}

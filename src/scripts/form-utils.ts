/** Hapag operates in Philippine time, regardless of the browser's time zone. */
export function phTimestamp(day: string, time: string): string {
  const value = `${day}T${time}:00+08:00`;
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+08:00$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    phParts(value).join("T") !== `${day}T${time}`
  )
    throw new Error("Choose a valid date and time (Philippine time).");
  return value;
}
export function phDate(value: string): string {
  const d = new Date(value);
  return Number.isFinite(d.valueOf())
    ? d.toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Unknown";
}
export function phParts(value: string): [string, string] {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (key: string) => parts.find((p) => p.type === key)?.value ?? "";
  return [
    `${get("year")}-${get("month")}-${get("day")}`,
    `${get("hour")}:${get("minute")}`,
  ];
}
/** Native whole-peso arrows plus centavos entered manually: validate decimals separately. */
export function moneyInput(n: HTMLInputElement, min = 0): HTMLInputElement {
  n.type = "number";
  n.min = String(min);
  n.step = "any";
  n.inputMode = "decimal";
  n.dataset.pesoStep = "";
  n.addEventListener("input", () => {
    n.setCustomValidity(
      n.value && !/^\d+(?:\.\d{1,2})?$/.test(n.value)
        ? "Enter a peso amount with up to two decimal places."
        : "",
    );
  });
  n.addEventListener("keydown", (ev) => {
    if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
    ev.preventDefault();
    n.value = String(
      Math.max(
        min,
        Math.round(
          (Number(n.value || 0) + (ev.key === "ArrowUp" ? 1 : -1)) * 100,
        ) / 100,
      ),
    );
    n.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return n;
}

/** Install visible whole-peso controls once the input is mounted. */
export function mountMoneyControls(root: ParentNode = document): void {
  root
    .querySelectorAll<HTMLInputElement>("input[data-peso-step]")
    .forEach((n) => {
      if (n.parentElement?.classList.contains("money-control")) return;
      const wrap = document.createElement("span");
      wrap.className = "money-control";
      n.before(wrap);
      wrap.append(n);
      for (const [amount, symbol, description] of [
        [-1, "−", "Decrease by one peso"],
        [1, "+", "Increase by one peso"],
      ] as const) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-sm";
        b.textContent = symbol;
        b.setAttribute("aria-label", description);
        b.onclick = () => {
          n.value = String(
            Math.max(
              Number(n.min || 0),
              Math.round((Number(n.value || 0) + amount) * 100) / 100,
            ),
          );
          n.dispatchEvent(new Event("input", { bubbles: true }));
        };
        wrap.append(b);
      }
    });
}

/** Marketplace rules in the project requirements (15–90%); surplus has its own rules. */
export function listingPriceProblem(original: number, sale: number, channel = "marketplace"): string {
  const a = Math.round(original * 100), b = Math.round(sale * 100);
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a <= 0 || b < 0 || b >= a)
    return "Discounted price must be lower than the original price and cannot be negative.";
  if (channel === "donation") return b === 0 ? "" : "Donations must remain free.";
  if (channel === "partner-offer") return b > 0 ? "" : "Enter a positive partner price or choose Donate.";
  if (b * 100 > a * 85) return "Discount must be at least 15% off.";
  if (b * 100 < a * 10) return "Discount can't be more than 90% off.";
  return "";
}
/** Native date plus an explicit 12-hour time input; submitted as HH:mm in Philippine time. */
export function expiryTimeControl(name: string, initial = "", required = true) {
  const wrap = document.createElement("div"); wrap.className = "expiry-time-control";
  const hidden = document.createElement("input"); hidden.type = "hidden"; hidden.name = name;
  const make = (label: string, values: [string,string][]) => {
    const node = document.createElement("select"); node.className = "input"; node.required = required; node.setAttribute("aria-label",label);
    for (const [value,text] of values) { const o = document.createElement("option"); o.value=value; o.textContent=text; node.append(o); }
    return node;
  };
  const hour = make("Hour", [["","Hour"],...Array.from({length:12},(_,i):[string,string]=>[String(i+1),String(i+1)])]);
  const minute = make("Minute", [["","Min"],...Array.from({length:60},(_,i):[string,string]=>[String(i).padStart(2,"0"),String(i).padStart(2,"0")])]);
  const period = make("AM or PM", [["","AM/PM"],["AM","AM"],["PM","PM"]]);
  if (/^\d{2}:\d{2}$/.test(initial)) { const h = Number(initial.slice(0,2)); hour.value=String(h%12||12); minute.value=initial.slice(3); period.value=h>=12?"PM":"AM"; }
  const sync = () => { hidden.value = hour.value && minute.value && period.value ? `${String(Number(hour.value)%12+(period.value==="PM"?12:0)).padStart(2,"0")}:${minute.value}` : ""; };
  [hour,minute,period].forEach(n=>{n.addEventListener("input",sync);n.addEventListener("change",sync);}); sync();
  const partial = () => [hour,minute,period].some(n=>Boolean(n.value)) && !hidden.value;
  const clear = () => { [hour,minute,period].forEach(n=>{n.value="";n.setCustomValidity("");}); sync(); };
  const validate = (hasDate = true) => { hour.setCustomValidity(partial() ? "Choose an hour, minute and AM or PM." : hidden.value && !hasDate ? "Choose a date first." : ""); };
  wrap.append(hour,minute,period,hidden); return {wrap, value:hidden, clear, validate};
}

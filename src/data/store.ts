/** Static help content, not marketplace or account data. */
import type { FaqEntry } from "./types";
export const faq: FaqEntry[] = [
  {
    question: "How does reserving work?",
    answer:
      "Add food to your cart and check out to reserve it. The shop holds it for you. When the shop marks it ready, collect it in person before its expiry time and show your pickup code at the counter.",
    roles: ["buyer"],
  },
  {
    question: "Do I pay online?",
    answer:
      "Choose pay on pickup, cash on delivery where offered, or a simulated online payment. Hapag does not collect real card or wallet details in this prototype.",
    roles: ["buyer"],
  },
  {
    question: "What if I cannot collect in time?",
    answer:
      "Cancel an eligible reservation from My Pending Orders if you cannot collect it. Expired food cannot be sold. Please only reserve what you can pick up, so the food reaches someone who can.",
    roles: ["buyer"],
  },
  {
    question: "How do I save or compare items?",
    answer:
      "Use Save on a listing to add it to your Wishlist. From the Wishlist, choose up to three items and select Compare to see their prices, discounts and pickup details side by side.",
    roles: ["buyer"],
  },
  {
    question: "What food can I list?",
    answer:
      "Surplus food that is still safe to eat and not yet expired. The discounted price must be lower than the original price, and every listing needs a photo, a pickup place and an expiry time.",
    roles: ["seller"],
  },
  {
    question: "When should I mark an order ready?",
    answer:
      "As soon as it is packed and waiting at the counter. The buyer sees it turn ready in My Pending Orders and gets a notification.",
    roles: ["seller"],
  },
  {
    question: "How are my analytics worked out?",
    answer:
      "From the orders buyers have collected. Revenue is what buyers paid; food rescued counts the items sold; savings is the difference from the full price.",
    roles: ["seller"],
  },
  {
    question: "Why was an account or listing flagged?",
    answer:
      "Listings without a description, pickup place or expiry, and accounts that post misleading offers, are flagged for review. Flag a listing to keep it visible to you while you decide; remove it to take it out of the Shop.",
    roles: ["admin"],
  },
  {
    question: "What is the Surplus Board?",
    answer:
      "Food that did not sell on the marketplace in time. Shops offer it to partner organizations at a further discount, or give it away as a donation. Buy or claim what you can use before it expires.",
    roles: ["partner"],
  },
  {
    question: "Can the food be delivered to us?",
    answer:
      "When the shop offers delivery, choose Delivery and enter your address. The delivery fee is shown before you confirm. Otherwise, collect the food from the shop yourself.",
    roles: ["partner"],
  },
  {
    question: "Why do I mark food as distributed?",
    answer:
      "So the shop and Hapag know the food reached the people you serve. It also counts toward the food rescued in our reports.",
    roles: ["partner"],
  },
  {
    question: "I forgot my password.",
    answer:
      "Select Forgot password on the sign-in page and follow the recovery link in your email.",
  },
  {
    question: "The app says it cannot reach the server.",
    answer:
      "Check that you are online, then refresh the page. If it keeps happening, tell an administrator.",
  },
];

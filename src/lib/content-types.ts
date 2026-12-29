/** Every simple content table the owner can edit. One description drives the list, the form and the validation. */
export type FieldKind = "text" | "textarea" | "number" | "money" | "check" | "image" | "select" | "slug" | "link" | "date" | "code";
export type ContentField = { name: string; label: string; kind: FieldKind; required?: boolean; max?: number; hint?: string; options?: [string, string][] };
export type ContentType = { table: string; label: string; singular: string; note: string; title: string; detail?: string; order: string[]; view?: string; fields: ContentField[] };

const sort: ContentField = { name: "sort", label: "Position", kind: "number", hint: "Lower numbers come first." };
const active: ContentField = { name: "active", label: "Show on the site", kind: "check" };

export const contentTypes: Record<string, ContentType> = {
  collections: {
    table: "collections", label: "Collections", singular: "collection", title: "name", detail: "note", order: ["sort", "name"], view: "/collections/",
    note: "The photo stories on the home page and the collections page. The home page shows the first three that are featured.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 120 }, { name: "slug", label: "Web address", kind: "slug", required: true },
      { name: "note", label: "Short line", kind: "text", max: 120 }, { name: "description", label: "Description", kind: "textarea", max: 2000 },
      { name: "image", label: "Main photograph", kind: "image" }, { name: "image_alt", label: "Describe the main photograph", kind: "text", max: 200, hint: "Read aloud to people who cannot see it." },
      { name: "secondary_image", label: "Second photograph", kind: "image" }, { name: "secondary_alt", label: "Describe the second photograph", kind: "text", max: 200 },
      { name: "featured", label: "Feature on the home page", kind: "check" }, sort, active,
    ],
  },
  categories: {
    table: "categories", label: "Categories", singular: "category", title: "name", detail: "description", order: ["sort", "name"], view: "/shop/",
    note: "How customers browse the shop. Each piece belongs to one category.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 80 }, { name: "slug", label: "Web address", kind: "slug", required: true },
      { name: "description", label: "Description", kind: "textarea", max: 1000 }, { name: "image", label: "Photograph", kind: "image" }, sort, active,
    ],
  },
  banners: {
    table: "banners", label: "Banners and lookbook", singular: "banner", title: "title", detail: "placement", order: ["placement", "sort"],
    note: "The opening photograph, the wide feature on the home page, promotions, and every photograph in the lookbook. The first five lookbook photographs also appear on the home page.",
    fields: [
      { name: "placement", label: "Where it appears", kind: "select", required: true, options: [["hero", "Home page, opening photograph"], ["feature", "Home page, wide feature"], ["promo", "Home page, promotion"], ["lookbook", "Lookbook photograph"]] },
      { name: "title", label: "Title or caption", kind: "textarea", max: 160, hint: "Start a new line where the headline should break." },
      { name: "body", label: "Text", kind: "textarea", max: 400 }, { name: "image", label: "Photograph", kind: "image" },
      { name: "image_alt", label: "Describe the photograph", kind: "text", max: 200 },
      { name: "link_label", label: "Button text", kind: "text", max: 40 }, { name: "link_url", label: "Button link", kind: "link", hint: "For example /collections" }, sort, active,
    ],
  },
  testimonials: {
    table: "testimonials", label: "Customer notes", singular: "customer note", title: "author", detail: "quote", order: ["sort"],
    note: "Shown on the home page and the reviews page. Only publish words a real customer gave you.",
    fields: [
      { name: "author", label: "Customer name", kind: "text", required: true, max: 120 }, { name: "quote", label: "What they said", kind: "textarea", required: true, max: 800 },
      { name: "source", label: "Where it came from", kind: "text", max: 60, hint: "For example: Google review" },
      { name: "rating", label: "Rating", kind: "select", options: [["", "No rating"], ["5", "5"], ["4", "4"], ["3", "3"], ["2", "2"], ["1", "1"]] }, sort, active,
    ],
  },
  faqs: {
    table: "faqs", label: "Questions", singular: "question", title: "question", detail: "answer", order: ["sort"], note: "The questions page.",
    fields: [{ name: "question", label: "Question", kind: "text", required: true, max: 200 }, { name: "answer", label: "Answer", kind: "textarea", required: true, max: 3000 }, sort, active],
  },
  navigation: {
    table: "nav_links", label: "Menu links", singular: "menu link", title: "label", detail: "url", order: ["placement", "sort"],
    note: "Links at the top and bottom of every page. Shop, account and bag links are added automatically once a piece is published.",
    fields: [
      { name: "placement", label: "Where it appears", kind: "select", required: true, options: [["header", "Top menu"], ["footer", "Footer"]] },
      { name: "label", label: "Text", kind: "text", required: true, max: 40 }, { name: "url", label: "Link", kind: "link", required: true }, sort, active,
    ],
  },
  discounts: {
    table: "discount_codes", label: "Discount codes", singular: "discount code", title: "code", detail: "note", order: ["created_at"],
    note: "Customers type a code at checkout. Give either a percentage or an amount. Cancelled orders do not count towards the limits.",
    fields: [
      { name: "code", label: "Code", kind: "code", required: true, hint: "3 to 24 letters and numbers, for example WELCOME10." },
      { name: "note", label: "What it is for", kind: "text", max: 200, hint: "Only staff see this." },
      { name: "percent", label: "Percentage off", kind: "number", hint: "1 to 90. Leave empty if you give an amount." },
      { name: "amount_paise", label: "Amount off, in rupees", kind: "money", hint: "Leave empty if you give a percentage." },
      { name: "min_subtotal_paise", label: "Only for orders over, in rupees", kind: "money" },
      { name: "max_uses", label: "How many orders may use it", kind: "number", hint: "Leave empty for no limit." },
      { name: "starts_on", label: "First day", kind: "date" }, { name: "ends_on", label: "Last day", kind: "date" },
      { name: "once_per_customer", label: "Each customer may use it once", kind: "check" }, { ...active, label: "Customers can use it now" },
    ],
  },
  delivery: {
    table: "shipping_methods", label: "Delivery methods", singular: "delivery method", title: "name", detail: "description", order: ["sort"],
    note: "Customers can only check out when at least one method is switched on.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 80 }, { name: "description", label: "Description", kind: "text", max: 200 },
      { name: "fee_paise", label: "Fee in rupees", kind: "money", required: true, hint: "Enter 0 for free." }, { name: "free_over_paise", label: "Free for orders over, in rupees", kind: "money", hint: "Leave empty to always charge the fee." },
      { name: "min_days", label: "Fastest, in days", kind: "number" }, { name: "max_days", label: "Slowest, in days", kind: "number" },
      { name: "is_pickup", label: "The customer collects from the boutique", kind: "check" }, sort, { ...active, label: "Offer at checkout" },
    ],
  },
};

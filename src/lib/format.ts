export const statusLabel: Record<string, string> = {
  awaiting_payment: "Awaiting payment", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped",
  delivered: "Delivered", cancelled: "Cancelled", unpaid: "Unpaid", paid: "Paid", failed: "Payment failed",
  partially_refunded: "Partly refunded", refunded: "Refunded", online: "Online", cod: "Cash on delivery",
  draft: "Draft", published: "Published", archived: "Archived", pending: "Pending", approved: "Approved", rejected: "Rejected",
  returned: "Came back", open: "Open", in_progress: "In progress", closed: "Closed", requested: "Requested", processed: "Completed",
};
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const moment = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const formatDay = (value: Date | string) => day.format(new Date(value));
export const formatMoment = (value: Date | string) => moment.format(new Date(value));
export const slugify = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
export const INDIAN_STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

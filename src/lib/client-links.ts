import type { Address } from "./orders";
/** Opens the address in the phone's map. Nothing is sent to Google until someone taps it. */
export const mapsUrl = (a: Address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a.line1, a.line2, a.city, a.pincode, a.state, "India"].filter(Boolean).join(", "))}`;

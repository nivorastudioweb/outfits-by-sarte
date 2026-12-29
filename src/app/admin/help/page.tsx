import Link from "next/link";
import { PageHead } from "@/components/admin/ui";
import { allows, requireStaff, type StaffRole } from "@/lib/auth";
export const metadata = { title: "How to" };
const guides: { title: string; min?: StaffRole; url: string; open: string; steps: string[] }[] = [
  { title: "Handle a new order", url: "/admin/delivery", open: "Open Delivery", steps: ["Open Delivery. New orders are under “To pack”.", "Print the packing slip, gather the pieces and press “Mark as packed”.", "Under “Ready to go”, press “Send out” and choose a delivery person or type the courier. The customer is told.", "When it arrives, press “Mark as delivered”. For cash on delivery, this also records the money."] },
  { title: "Deal with a parcel that came back", url: "/admin/delivery?view=way", open: "Open parcels on the way", steps: ["Find the parcel under “On the way”.", "Open “The parcel came back” and write what happened.", "Leave the box ticked if the pieces can be sold again. They go back into stock.", "If the customer had paid online, the order then asks you to agree a refund."] },
  { title: "Take an order from WhatsApp or the phone", url: "/admin/orders/new", open: "Take an order", steps: ["Choose the pieces and quantities.", "Fill in the customer and how they receive it.", "Place the order. It joins the others under “To pack”."] },
  { title: "Add a new piece", min: "manager", url: "/admin/products/new", open: "Add a piece", steps: ["Give it a name, a price and at least one photograph.", "Type the sizes and colours with commas between them, then press “Add these options”.", "Enter how many you have of each.", "Set the status to Published and save. It is on the site at once."] },
  { title: "Change a price or run a sale", min: "manager", url: "/admin/products", open: "Open products", steps: ["Open the piece and change the price.", "For a sale, fill in the sale price. The old price is shown crossed out.", "Save. Orders already placed keep their old price."] },
  { title: "Update stock", min: "manager", url: "/admin/inventory", open: "Open stock", steps: ["Search for the piece or its SKU.", "Type how many are free to sell and press “Set”.", "Pieces in open orders are already taken off."] },
  { title: "Give customers a discount code", min: "manager", url: "/admin/content/discounts/new", open: "Add a code", steps: ["Choose a short code and either a percentage or an amount.", "Add limits if you want them: dates, a smallest order, or one use each.", "Tick “Customers can use it now” and save."] },
  { title: "Change the home page photographs or words", min: "manager", url: "/admin/content/banners", open: "Open banners", steps: ["The opening photograph, the wide feature and the lookbook are all here.", "Open one, upload a new photograph or change the text, and save.", "Use “View the site” in the menu to check it."] },
  { title: "Refund a customer", min: "manager", url: "/admin/orders", open: "Open orders", steps: ["Open the order and choose “Refund this payment”.", "Enter the amount and a reason, then confirm.", "Razorpay sends the money back. Cash orders are settled with the customer directly."] },
  { title: "Give someone their own sign-in", min: "owner", url: "/admin/staff", open: "Open staff", steps: ["Ask them to create an account on the site.", "Enter their email under Staff and choose a role.", "A delivery person only sees the parcels you give them, on a page made for their phone."] },
];
export default async function Help() {
  const viewer = await requireStaff();
  return <><PageHead title="How to" note="The everyday jobs, step by step." /><div className="grid max-w-3xl gap-3">{guides.filter((g) => allows(viewer.role, g.min ?? "support")).map((g) => (
    <details key={g.title} name="guide" className="fold border border-line bg-white"><summary className="flex min-h-14 list-none items-center justify-between gap-4 px-5 py-3 font-medium">{g.title}</summary><div className="px-5 pb-6"><ol className="grid list-decimal gap-2 pl-5">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol><Link prefetch={false} href={g.url} className="btn btn-sm mt-5">{g.open}</Link></div></details>))}</div></>;
}

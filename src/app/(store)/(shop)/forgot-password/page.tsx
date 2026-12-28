import { ForgotForm } from "@/components/forms";
import { Narrow } from "@/components/narrow";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Forgot password", description: "Request a link to choose a new password.", path: "/forgot-password", index: false });
export default function Forgot() { return <Narrow title="Choose a new password" intro="Enter your email and we will send you a link."><ForgotForm /></Narrow>; }

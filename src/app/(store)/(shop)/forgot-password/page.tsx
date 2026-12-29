import { ForgotForm } from "@/components/forms";
import { Narrow, PracticeNote } from "@/components/narrow";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Forgot password", description: "Request a code to choose a new password.", path: "/forgot-password", index: false });
export default function Forgot() { return <Narrow title="Choose a new password" intro="Enter your email and we will send you a code."><PracticeNote /><ForgotForm /></Narrow>; }

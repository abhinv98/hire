import type { Metadata } from "next";
import { Customer } from "@/components/app/customer";

export const metadata: Metadata = { title: "hire: the app", description: "Say what needs doing. hire rings local workers, tells you who is free and what they charge, and records the deal." };

export default function Page() {
  return <Customer />;
}

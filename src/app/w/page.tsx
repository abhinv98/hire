import type { Metadata } from "next";
import { Worker } from "@/components/app/worker";

export const metadata: Metadata = { title: "hire: a job for you", description: "Hear the job and say yes or no." };

export default function Page() {
  return <Worker />;
}

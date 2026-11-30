import type { Metadata } from "next";
import { WorkerProfile } from "@/components/app/profile";

export const metadata: Metadata = { title: "hire: a worker's record", description: "What happened on his jobs, as facts. No stars." };

export default function Page() {
  return <WorkerProfile />;
}

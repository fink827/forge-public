import type { Metadata } from "next";
import SystemsWorkspace from "@/components/systems/SystemsWorkspace";

export const metadata: Metadata = { title: "FORGE Systems: several parts as one machine" };

export default function Page() {
  return <SystemsWorkspace />;
}

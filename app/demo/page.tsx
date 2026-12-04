import type { Metadata } from "next";
import { StageDemo } from "@/components/demo/StageDemo";

export const metadata: Metadata = {
  title: "Stage demo | Polychronis",
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  return <StageDemo />;
}

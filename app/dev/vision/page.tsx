"use client";

import dynamic from "next/dynamic";

const VisionDemo = dynamic(() => import("./vision-demo"), { ssr: false });

export default function VisionPage() {
  return <VisionDemo />;
}

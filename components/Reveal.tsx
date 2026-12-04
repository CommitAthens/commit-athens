"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Marks the page as scripted and reveals every .rv (and fills every .bar) as it scrolls into view. */
export function Reveal() {
  const path = usePathname();
  useEffect(() => {
    document.documentElement.classList.add("js");
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.15 },
    );
    const t = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>(".rv:not(.in), .bar:not(.in)").forEach((el, k) => {
        if (el.classList.contains("rv")) el.style.transitionDelay = `${(k % 4) * 90}ms`;
        io.observe(el);
      });
    }, 30);
    return () => {
      window.clearTimeout(t);
      io.disconnect();
    };
  }, [path]);
  return null;
}

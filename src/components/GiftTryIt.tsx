"use client";

import { useState } from "react";
import { GiftField } from "./GiftField";

/**
 * Temporary: lets players try the gift matcher on the Phase 2 placeholder until
 * giving gifts is built. Toggle with GIFT_TRY_IT_ENABLED; delete once Give uses GiftField.
 */
export function GiftTryIt() {
  const [value, setValue] = useState("");
  return (
    <section className="card">
      <h2>Try a gift</h2>
      <p className="muted small">Soon you&apos;ll type a gift for each player here and it turns into an emoji.</p>
      <GiftField label="Gift" value={value} onChange={setValue} />
    </section>
  );
}

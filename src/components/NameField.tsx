"use client";

import { NAME_MAX } from "@/lib/config";
import { graphemeLength } from "@/lib/text";

export function NameField({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const len = graphemeLength(value.trim());
  return (
    <label className="field">
      <span>
        Your name <em className={len > NAME_MAX ? "over" : ""}>{len}/{NAME_MAX}</em>
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="nickname"
        placeholder="e.g. Sam"
        autoFocus={autoFocus}
        required
      />
    </label>
  );
}

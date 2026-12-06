import type { ReactNode } from "react";
import { CREAM } from "./theme";

export function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="phone-shell"
      style={{ backgroundColor: CREAM }}
      className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col"
    >
      {children}
    </div>
  );
}

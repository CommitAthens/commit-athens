"use client";

import type { ReactNode } from "react";
import type { Action, State } from "@/lib/state";
import { dispatchAction, useBusState } from "@/lib/client/store";

// The app state now lives in the shared tool bus (lib/client/store), so the screens,
// the header and the voice agent's client tools all see the same state.
export function AppStateProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useAppState(): { state: State; dispatch: (action: Action) => void } {
  const state = useBusState();
  return { state, dispatch: dispatchAction };
}

"use client";

import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react";
import { initialState, reduce, type Action, type State } from "@/lib/state";

const AppStateContext = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, initialState);

  return (
    <AppStateContext.Provider value={{ state, dispatch }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState requires an AppStateProvider");
  }
  return context;
}

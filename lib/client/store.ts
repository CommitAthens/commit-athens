"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { itemById } from "@/data";
import type { Action, State } from "@/lib/state";
import { createToolBus } from "@/lib/state/bus";
import type { ToolEvent } from "@/lib/state/tools";

export type ToolBus = ReturnType<typeof createToolBus>;

let bus: ToolBus | null = null;

/** The one app-wide store. Screens, the header and the voice agent's client tools all use it. */
export function getBus(): ToolBus {
  bus ??= createToolBus(itemById);
  return bus;
}

const subscribe = (onChange: () => void) => getBus().subscribe(() => onChange());
const snapshot = () => getBus().getState();

/** Current app state; re-renders on every change. */
export function useBusState(): State {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Apply a plain state action, e.g. `{ type: "setPersona", persona }`. */
export function dispatchAction(action: Action): void {
  getBus().dispatch(action);
}

/** Run a voice-agent tool by name; returns the reply string the agent hears. */
export function dispatchTool(name: string, args: unknown): string {
  return getBus().dispatchTool(name, args);
}

/** Listen for tool events (openCamera, showMatch, playVerdict) while the component is mounted. */
export function useToolEvents(handler: (event: ToolEvent) => void): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(
    () =>
      getBus().subscribe((_state, event) => {
        if (event) ref.current(event);
      }),
    [],
  );
}

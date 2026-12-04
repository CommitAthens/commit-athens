import type { Item } from "@/types";
import { initialState, reduce, type Action, type State } from "./index";
import { handleTool, type ToolEvent } from "./tools";

type Subscriber = (state: State, event: ToolEvent | null) => void;

export function createToolBus(lookup: (id: string) => Item | undefined) {
  let state: State = { ...initialState, booked: [], cart: [] };
  const subscribers = new Set<Subscriber>();

  return {
    getState(): State {
      return state;
    },
    dispatchTool(name: string, args: unknown): string {
      const result = handleTool(state, name, args, lookup);
      const changed = result.state !== state;
      state = result.state;
      if (changed || result.event) {
        for (const subscriber of [...subscribers]) {
          subscriber(result.state, result.event);
        }
      }
      return result.reply;
    },
    /** Apply a plain state action (UI changes that are not voice-agent tools, e.g. setPersona). */
    dispatch(action: Action): void {
      const next = reduce(state, action);
      if (next === state) return;
      state = next;
      for (const subscriber of [...subscribers]) {
        subscriber(state, null);
      }
    },
    subscribe(subscriber: Subscriber): () => void {
      subscribers.add(subscriber);
      return () => {
        subscribers.delete(subscriber);
      };
    },
  };
}

import { stripAudioTags } from "@/lib/ai/audio";
import type { Item } from "@/types";
import { reduce, type State } from "./index";

export type ToolName =
  | "setCeremony"
  | "scanFace"
  | "showMatch"
  | "playVerdict"
  | "bookItem"
  | "setRespectMode";

export type ToolEvent =
  | { kind: "openCamera" }
  | { kind: "showMatch"; item: Item }
  | { kind: "playVerdict"; text: string };

type ToolResult = { state: State; event: ToolEvent | null; reply: string };

export function handleTool(
  state: State,
  name: string,
  args: unknown,
  lookup: (id: string) => Item | undefined,
): ToolResult {
  const error = (message: string): ToolResult => ({
    state,
    event: null,
    reply: `Error: ${message}`,
  });

  try {
    if (typeof args !== "object" || args === null || Array.isArray(args)) {
      return error("Expected an arguments object");
    }

    const input = args as Record<string, unknown>;
    switch (name) {
      case "setCeremony": {
        const { ceremony } = input;
        if (ceremony !== "hatch" && ceremony !== "match" && ceremony !== "dispatch") {
          return error("Expected hatch, match, or dispatch");
        }
        return {
          state: reduce(state, { type: "setCeremony", ceremony }),
          event: null,
          reply: `Opened ${ceremony}`,
        };
      }
      case "scanFace":
        if (Object.keys(input).length > 0) {
          return error("scanFace takes no arguments");
        }
        return {
          state: reduce(state, { type: "setCamera", open: true }),
          event: { kind: "openCamera" },
          reply: "Opened the camera",
        };
      case "showMatch":
      case "bookItem": {
        const { itemId } = input;
        if (typeof itemId !== "string" || !itemId.trim()) {
          return error("Expected an item id");
        }
        const item = lookup(itemId);
        if (!item) {
          return error(`Unknown item ${itemId}`);
        }
        if (name === "showMatch") {
          return {
            state: reduce(state, { type: "setMatch", id: itemId }),
            event: { kind: "showMatch", item },
            reply: `Showing ${item.name}`,
          };
        }
        return {
          state: reduce(state, { type: "book", id: itemId }),
          event: null,
          reply: state.booked.includes(itemId) ? `Already booked ${item.name}` : `Booked ${item.name}`,
        };
      }
      case "playVerdict": {
        const { text } = input;
        if (typeof text !== "string" || !text.trim()) {
          return error("Expected verdict text");
        }
        return {
          state,
          event: {
            kind: "playVerdict",
            text: state.respectMode
              ? stripAudioTags(text) || "Your recommendation is ready to review."
              : text,
          },
          reply: "Playing the verdict",
        };
      }
      case "setRespectMode": {
        const { on } = input;
        if (typeof on !== "boolean") {
          return error("Expected a boolean for Respect Mode");
        }
        return {
          state: reduce(state, { type: "setRespect", on }),
          event: null,
          reply: on ? "Respect Mode is on" : "Respect Mode is off",
        };
      }
      default:
        return error("Unknown tool");
    }
  } catch {
    return error("Could not handle the tool request");
  }
}

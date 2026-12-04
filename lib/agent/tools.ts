import type { ToolName } from "@/lib/state/tools";

type Parameter = { type: "string" | "boolean"; description: string; enum?: readonly string[] };

// The mapped keys require coverage, and each name must match its unique key.
export type ClientToolCoverage = {
  [Name in ToolName]: {
    name: Name;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, Parameter>;
      required: readonly string[];
    };
  };
};

export const clientTools = {
  setCeremony: {
    name: "setCeremony",
    description: "Open the ceremony section when the user chooses a baptism, wedding or funeral.",
    parameters: {
      type: "object",
      properties: {
        ceremony: {
          type: "string",
          description: "Use hatch for baptisms, match for weddings or dispatch for funerals.",
          enum: ["hatch", "match", "dispatch"],
        },
      },
      required: ["ceremony"],
    },
  },
  scanFace: {
    name: "scanFace",
    description: "Open the camera only after the user says they are ready for a face scan.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  showMatch: {
    name: "showMatch",
    description: "Display a recommendation once you have its exact catalog item ID.",
    parameters: {
      type: "object",
      properties: { itemId: { type: "string", description: "Exact ID of the recommended catalog item." } },
      required: ["itemId"],
    },
  },
  playVerdict: {
    name: "playVerdict",
    description: "Play the spoken verdict after a recommendation is ready. Follow the active Respect Mode setting.",
    parameters: {
      type: "object",
      properties: { text: { type: "string", description: "Non-empty verdict text to speak." } },
      required: ["text"],
    },
  },
  bookItem: {
    name: "bookItem",
    description: "Book the selected catalog item only after the user confirms their choice.",
    parameters: {
      type: "object",
      properties: { itemId: { type: "string", description: "Exact ID of the confirmed catalog item." } },
      required: ["itemId"],
    },
  },
  setRespectMode: {
    name: "setRespectMode",
    description: "Change Respect Mode when the user asks to turn it on or off. Follow the confirmed result.",
    parameters: {
      type: "object",
      properties: { on: { type: "boolean", description: "True to enable Respect Mode, false to disable it." } },
      required: ["on"],
    },
  },
} satisfies ClientToolCoverage;

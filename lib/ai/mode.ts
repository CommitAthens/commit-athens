export type AIMode = "live" | "cached" | "stub";

export function getMode(): AIMode {
  const mode = process.env.AI_MODE;
  return mode === "live" || mode === "cached" ? mode : "stub";
}

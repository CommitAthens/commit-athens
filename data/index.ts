import type { Ceremony, Item } from "../types";
import { coffins, soils } from "./dispatch";
import { venues } from "./match";

export const allItems: Item[] = [...coffins, ...soils, ...venues];

export function itemsBy(category: Ceremony, kind?: string): Item[] {
  return allItems.filter(
    (item) => item.category === category && (kind === undefined || item.kind === kind),
  );
}

export function itemById(id: string): Item | undefined {
  return allItems.find((item) => item.id === id);
}

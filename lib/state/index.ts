import type { Ceremony, Item, Persona } from "@/types";

export type State = {
  ceremony: Ceremony | null;
  respectMode: boolean;
  persona: Persona | null;
  cart: Item[];
};

export type Action =
  | { type: "setCeremony"; ceremony: Ceremony | null }
  | { type: "toggleRespect" }
  | { type: "setPersona"; persona: Persona | null }
  | { type: "addToCart"; item: Item }
  | { type: "clearCart" };

export const initialState: State = {
  ceremony: null,
  respectMode: false,
  persona: null,
  cart: [],
};

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "setCeremony":
      return { ...state, ceremony: action.ceremony };
    case "toggleRespect":
      return { ...state, respectMode: !state.respectMode };
    case "setPersona":
      return { ...state, persona: action.persona };
    case "addToCart":
      if (state.cart.some(({ id }) => id === action.item.id)) {
        return state;
      }
      return { ...state, cart: [...state.cart, action.item] };
    case "clearCart":
      return { ...state, cart: [] };
    default:
      return state;
  }
}

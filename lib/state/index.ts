import type { Ceremony, Item, Persona } from "@/types";

export type State = {
  ceremony: Ceremony | null;
  respectMode: boolean;
  persona: Persona | null;
  cart: Item[];
  matchId: string | null;
  booked: string[];
  cameraOpen: boolean;
};

export type Action =
  | { type: "setCeremony"; ceremony: Ceremony | null }
  | { type: "toggleRespect" }
  | { type: "setRespect"; on: boolean }
  | { type: "setMatch"; id: string | null }
  | { type: "book"; id: string }
  | { type: "setCamera"; open: boolean }
  | { type: "setPersona"; persona: Persona | null }
  | { type: "addToCart"; item: Item }
  | { type: "clearCart" };

export const initialState: State = {
  ceremony: null,
  respectMode: false,
  persona: null,
  cart: [],
  matchId: null,
  booked: [],
  cameraOpen: false,
};

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "setCeremony":
      return { ...state, ceremony: action.ceremony };
    case "toggleRespect":
      return { ...state, respectMode: !state.respectMode };
    case "setRespect":
      return { ...state, respectMode: action.on };
    case "setMatch":
      return { ...state, matchId: action.id };
    case "book":
      if (state.booked.includes(action.id)) {
        return state;
      }
      return { ...state, booked: [...state.booked, action.id] };
    case "setCamera":
      return { ...state, cameraOpen: action.open };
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

// The one place the app talks to the backend.
// Today it is a mock; swap this export for a real client when the API exists.
export { mockApi as api } from './mock'

import type { CartItem, Kind, Order, Product } from '../types'

export type Api = {
  getKinds(): Promise<Kind[]>
  getProducts(kindId: string): Promise<Product[]>
  placeOrder(input: { kindId: string; items: CartItem[]; address: string }): Promise<Order>
}

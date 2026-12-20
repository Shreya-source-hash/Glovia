import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Product } from '../types'

export type CartLine = { product: Product; quantity: number }

type CartContextValue = {
  items: CartLine[]
  itemCount: number
  total: number
  add: (product: Product) => void
  setQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([])

  const value = useMemo<CartContextValue>(() => ({
    items,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    total: items.reduce((total, item) => total + Number(item.product.price) * item.quantity, 0),
    add: product => setItems(current => {
      const existing = current.find(item => item.product.id === product.id)
      return existing
        ? current.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { product, quantity: 1 }]
    }),
    setQuantity: (productId, quantity) => setItems(current => quantity < 1
      ? current.filter(item => item.product.id !== productId)
      : current.map(item => item.product.id === productId ? { ...item, quantity } : item)),
    remove: productId => setItems(current => current.filter(item => item.product.id !== productId)),
    clear: () => setItems([]),
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used inside CartProvider')
  return context
}

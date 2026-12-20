import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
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
const cartStorageKey = 'glovia-cart-v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseCartLine(value: unknown): CartLine | null {
  if (!isRecord(value) || !isRecord(value.product)) return null
  const product = value.product
  const price = product.price
  if (
    typeof product.id !== 'string' ||
    typeof product.name !== 'string' ||
    (typeof price !== 'number' && typeof price !== 'string') ||
    !Number.isFinite(Number(price)) ||
    Number(price) < 0 ||
    typeof value.quantity !== 'number' ||
    !Number.isInteger(value.quantity) ||
    value.quantity < 1
  ) return null

  const categories = isRecord(product.categories) && typeof product.categories.name === 'string'
    ? { name: product.categories.name }
    : null

  return {
    product: {
      id: product.id,
      name: product.name,
      price: Number(price),
      description: typeof product.description === 'string' ? product.description : '',
      category_id: typeof product.category_id === 'string' ? product.category_id : null,
      image_path: typeof product.image_path === 'string' ? product.image_path : null,
      is_available: typeof product.is_available === 'boolean' ? product.is_available : true,
      created_at: typeof product.created_at === 'string' ? product.created_at : '',
      categories,
    },
    quantity: value.quantity,
  }
}

function restoreCart(): CartLine[] {
  if (typeof window === 'undefined') return []
  try {
    const stored = window.localStorage.getItem(cartStorageKey)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed)
      ? parsed.map(parseCartLine).filter((item): item is CartLine => item !== null)
      : []
  } catch (error) {
    console.error('Unable to restore the shopping bag from local storage.', error)
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(restoreCart)

  useEffect(() => {
    try {
      window.localStorage.setItem(cartStorageKey, JSON.stringify(items))
    } catch (error) {
      console.error('Unable to save the shopping bag to local storage.', error)
    }
  }, [items])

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

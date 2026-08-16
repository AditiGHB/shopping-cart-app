import type { Product } from '@/types'

export type LocalCartItem = {
  product: Product
  quantity: number
}

const KEY = 'shopnext_cart'

export function getCart(): LocalCartItem[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function saveCart(cart: LocalCartItem[]) {
  localStorage.setItem(KEY, JSON.stringify(cart))
}

export function addToCart(product: Product, quantity = 1) {
  const cart = getCart()
  const existing = cart.find(i => i.product.id === product.id)
  if (existing) {
    existing.quantity += quantity
  } else {
    cart.push({ product, quantity })
  }
  saveCart(cart)
}

export function updateCartItem(productId: string, quantity: number) {
  const cart = getCart()
  const item = cart.find(i => i.product.id === productId)
  if (item) item.quantity = quantity
  saveCart(cart.filter(i => i.quantity > 0))
}

export function removeFromCart(productId: string) {
  saveCart(getCart().filter(i => i.product.id !== productId))
}

export function clearCart() {
  localStorage.removeItem(KEY)
}

export function getCartCount(): number {
  return getCart().reduce((sum, i) => sum + i.quantity, 0)
}

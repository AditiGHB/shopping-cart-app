'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { getCart, updateCartItem, removeFromCart, type LocalCartItem } from '@/lib/cart'
import { ShoppingBag, Trash2, Minus, Plus, ArrowLeft } from 'lucide-react'

export default function CartPage() {
  const [cartItems, setCartItems] = useState<LocalCartItem[]>([])
  const [checkingOut, setCheckingOut] = useState(false)

  const refresh = () => setCartItems(getCart())

  useEffect(() => {
    refresh()
    window.addEventListener('cart-updated', refresh)
    return () => window.removeEventListener('cart-updated', refresh)
  }, [])

  const updateQty = (productId: string, qty: number) => {
    if (qty < 1) { removeFromCart(productId) } else { updateCartItem(productId, qty) }
    refresh()
    window.dispatchEvent(new Event('cart-updated'))
  }

  const remove = (productId: string) => {
    removeFromCart(productId)
    refresh()
    window.dispatchEvent(new Event('cart-updated'))
  }

  const checkout = async () => {
    setCheckingOut(true)
    const res = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cartItems }) })
    const { url, error } = await res.json()
    if (url) window.location.href = url
    else { alert(error ?? 'Checkout failed. Make sure Stripe is configured.'); setCheckingOut(false) }
  }

  const total = cartItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0)

  if (cartItems.length === 0) return (
    <div className="text-center py-24">
      <ShoppingBag size={48} className="mx-auto text-gray-300 mb-4" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">Your cart is empty</h2>
      <p className="text-gray-400 mb-6">Add some products to get started.</p>
      <Link href="/" className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors">
        Browse Products
      </Link>
    </div>
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Shopping Cart</h1>
        <Link href="/" className="flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600 transition-colors">
          <ArrowLeft size={16} /> Continue Shopping
        </Link>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {cartItems.map(item => (
            <div key={item.product.id} className="bg-white rounded-2xl border border-gray-100 p-4 flex gap-4">
              <div className="relative w-20 h-20 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0">
                {item.product.image_url && (
                  <Image src={item.product.image_url} alt={item.product.name} fill className="object-cover" sizes="80px" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <Link href={`/products/${item.product.id}`} className="font-semibold text-gray-900 hover:text-indigo-600 line-clamp-1">
                  {item.product.name}
                </Link>
                <p className="text-sm text-gray-500 mt-0.5">${item.product.price.toFixed(2)} each</p>

                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQty(item.product.id, item.quantity - 1)} className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 hover:border-indigo-400 transition-colors">
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                    <button onClick={() => updateQty(item.product.id, item.quantity + 1)} disabled={item.quantity >= item.product.stock} className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 hover:border-indigo-400 disabled:opacity-40 transition-colors">
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold text-gray-900">${(item.product.price * item.quantity).toFixed(2)}</span>
                    <button onClick={() => remove(item.product.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-6 h-fit">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h2>

          <div className="space-y-2 mb-4">
            {cartItems.map(item => (
              <div key={item.product.id} className="flex justify-between text-sm text-gray-600">
                <span className="truncate">{item.product.name} × {item.quantity}</span>
                <span className="ml-2 flex-shrink-0">${(item.product.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 pt-4 mb-6">
            <div className="flex justify-between font-bold text-gray-900">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>

          <button
            onClick={checkout}
            disabled={checkingOut}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-xl transition-colors"
          >
            {checkingOut ? 'Redirecting...' : 'Checkout with Stripe'}
          </button>
          <p className="text-xs text-gray-400 text-center mt-3">Secure payment powered by Stripe</p>
        </div>
      </div>
    </div>
  )
}

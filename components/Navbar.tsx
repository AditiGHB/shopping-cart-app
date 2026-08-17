'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getCartCount } from '@/lib/cart'
import type { User } from '@supabase/supabase-js'
import { ShoppingCart, User as UserIcon, LogOut, Package, Gamepad2 } from 'lucide-react'

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null)
  const [cartCount, setCartCount] = useState(0)
  const supabase = createClient()

  const refreshCount = () => setCartCount(getCartCount())

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    refreshCount()
    window.addEventListener('cart-updated', refreshCount)
    return () => window.removeEventListener('cart-updated', refreshCount)
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <Link href="/" className="text-xl font-bold text-indigo-600">Aditi&apos;s ShopNext</Link>
        <Link href="/game" className="flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600 ml-4">
          <Gamepad2 size={16} /> Game
        </Link>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link href="/orders" className="flex items-center gap-1 text-sm text-gray-600 hover:text-indigo-600">
                <Package size={18} />
                <span className="hidden sm:inline">Orders</span>
              </Link>
              <Link href="/cart" className="relative flex items-center gap-1 text-sm text-gray-600 hover:text-indigo-600">
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-indigo-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </Link>
              <span className="text-sm text-gray-500 hidden sm:inline">{user.email}</span>
              <button onClick={signOut} className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-500">
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="text-sm text-gray-600 hover:text-indigo-600 flex items-center gap-1">
                <UserIcon size={18} />
                Sign in
              </Link>
              <Link href="/cart" className="relative flex items-center gap-1 text-sm text-gray-600 hover:text-indigo-600">
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-indigo-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

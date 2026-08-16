'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { addToCart } from '@/lib/cart'
import type { Product } from '@/types'
import { ShoppingCart, Check } from 'lucide-react'

export default function ProductCard({ product }: { product: Product }) {
  const [added, setAdded] = useState(false)

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    addToCart(product, 1)
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
    window.dispatchEvent(new Event('cart-updated'))
  }

  return (
    <Link href={`/products/${product.id}`} className="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <div className="relative aspect-square bg-gray-100">
        {product.image_url && (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        )}
        {product.category && (
          <span className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm text-xs text-gray-600 px-2 py-1 rounded-full">
            {product.category}
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col gap-2 flex-1">
        <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
          {product.name}
        </h3>
        <p className="text-sm text-gray-500 line-clamp-2 flex-1">{product.description}</p>

        <div className="flex items-center justify-between mt-2">
          <span className="text-lg font-bold text-gray-900">${product.price.toFixed(2)}</span>
          <button
            onClick={handleAdd}
            disabled={product.stock === 0}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white text-sm px-3 py-1.5 rounded-xl transition-colors"
          >
            {added ? <Check size={16} /> : <ShoppingCart size={16} />}
            {added ? 'Added!' : product.stock === 0 ? 'Out of stock' : 'Add'}
          </button>
        </div>
      </div>
    </Link>
  )
}

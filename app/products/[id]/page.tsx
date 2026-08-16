'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Image from 'next/image'
import type { Product } from '@/types'
import productsData from '@/data/products.json'
import { addToCart } from '@/lib/cart'
import { ShoppingCart, Check, ArrowLeft } from 'lucide-react'

export default function ProductPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [product, setProduct] = useState<Product | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    const found = (productsData as Product[]).find(p => p.id === id)
    setProduct(found ?? null)
  }, [id])

  const handleAdd = () => {
    if (!product) return
    addToCart(product, quantity)
    setAdded(true)
    window.dispatchEvent(new Event('cart-updated'))
    setTimeout(() => setAdded(false), 2000)
  }

  if (!product) return (
    <div className="flex items-center justify-center min-h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
    </div>
  )

  return (
    <div>
      <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-500 hover:text-indigo-600 mb-6">
        <ArrowLeft size={18} /> Back
      </button>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="grid md:grid-cols-2 gap-0">
          <div className="relative aspect-square bg-gray-100">
            {product.image_url && (
              <Image src={product.image_url} alt={product.name} fill className="object-cover" sizes="50vw" />
            )}
          </div>

          <div className="p-8 flex flex-col gap-4">
            {product.category && (
              <span className="text-sm text-indigo-600 font-medium">{product.category}</span>
            )}
            <h1 className="text-3xl font-bold text-gray-900">{product.name}</h1>
            <p className="text-gray-600 leading-relaxed">{product.description}</p>
            <p className="text-3xl font-bold text-gray-900">${product.price.toFixed(2)}</p>

            <p className={`text-sm font-medium ${product.stock > 0 ? 'text-green-600' : 'text-red-500'}`}>
              {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
            </p>

            {product.stock > 0 && (
              <div className="flex items-center gap-3">
                <label className="text-sm text-gray-600">Qty:</label>
                <select
                  value={quantity}
                  onChange={e => setQuantity(Number(e.target.value))}
                  className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm"
                >
                  {Array.from({ length: Math.min(product.stock, 10) }, (_, i) => i + 1).map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={handleAdd}
              disabled={product.stock === 0}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white font-medium px-6 py-3 rounded-xl transition-colors mt-2"
            >
              {added ? <Check size={20} /> : <ShoppingCart size={20} />}
              {added ? 'Added to cart!' : product.stock === 0 ? 'Out of stock' : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

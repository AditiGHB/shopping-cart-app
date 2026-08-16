import ProductCard from '@/components/ProductCard'
import type { Product } from '@/types'
import productsData from '@/data/products.json'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>
}) {
  const { category, q } = await searchParams

  let products = productsData as Product[]

  if (category) products = products.filter(p => p.category === category)
  if (q) products = products.filter(p => p.name.toLowerCase().includes(q.toLowerCase()))

  const uniqueCategories = [...new Set((productsData as Product[]).map(p => p.category).filter(Boolean))]

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">All Products</h1>
        <p className="text-gray-500">{products.length} items available</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        <a
          href="/"
          className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
            !category ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-400'
          }`}
        >
          All
        </a>
        {uniqueCategories.map(cat => (
          <a
            key={cat}
            href={`/?category=${cat}`}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              category === cat ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-400'
            }`}
          >
            {cat}
          </a>
        ))}
      </div>

      {products.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="text-center text-gray-400 py-24">No products found.</p>
      )}
    </div>
  )
}

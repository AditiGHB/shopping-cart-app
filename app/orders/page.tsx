import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Order } from '@/types'
import { Package, CheckCircle, Clock, XCircle } from 'lucide-react'
import Image from 'next/image'

const statusIcon = {
  paid: <CheckCircle size={16} className="text-green-500" />,
  pending: <Clock size={16} className="text-yellow-500" />,
  cancelled: <XCircle size={16} className="text-red-400" />,
}

export default async function OrdersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=/orders')

  const { data: orders } = await supabase
    .from('orders')
    .select('*, order_items(*, product:products(*))')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (!orders || orders.length === 0) return (
    <div className="text-center py-24">
      <Package size={48} className="mx-auto text-gray-300 mb-4" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">No orders yet</h2>
      <p className="text-gray-400">Your order history will appear here.</p>
    </div>
  )

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Your Orders</h1>

      <div className="space-y-4">
        {(orders as Order[]).map(order => (
          <div key={order.id} className="bg-white rounded-2xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  {statusIcon[order.status]}
                  <span className="font-semibold text-gray-900 capitalize">{order.status}</span>
                </div>
                <p className="text-sm text-gray-400 mt-0.5">
                  {new Date(order.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              </div>
              <span className="text-lg font-bold text-gray-900">${order.total.toFixed(2)}</span>
            </div>

            <div className="flex flex-wrap gap-3">
              {order.order_items?.map(item => (
                <div key={item.id} className="flex items-center gap-2">
                  <div className="relative w-12 h-12 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                    {item.product?.image_url && (
                      <Image src={item.product.image_url} alt={item.product.name} fill className="object-cover" sizes="48px" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 line-clamp-1">{item.product?.name}</p>
                    <p className="text-xs text-gray-400">×{item.quantity} · ${item.price_at_purchase.toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

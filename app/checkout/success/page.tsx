import Link from 'next/link'
import { CheckCircle } from 'lucide-react'

export default function CheckoutSuccessPage() {
  return (
    <div className="text-center py-24">
      <CheckCircle size={64} className="mx-auto text-green-500 mb-6" />
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Order Confirmed!</h1>
      <p className="text-gray-500 mb-8 max-w-md mx-auto">
        Thanks for your purchase. A confirmation email will be sent to you shortly.
      </p>
      <div className="flex gap-3 justify-center">
        <Link href="/orders" className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors">
          View Orders
        </Link>
        <Link href="/" className="border border-gray-200 text-gray-600 px-6 py-2.5 rounded-xl hover:border-indigo-400 transition-colors">
          Continue Shopping
        </Link>
      </div>
    </div>
  )
}

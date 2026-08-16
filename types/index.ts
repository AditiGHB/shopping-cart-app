export type Product = {
  id: string
  name: string
  description: string | null
  price: number
  image_url: string | null
  stock: number
  category: string | null
  created_at: string
}

export type CartItem = {
  id: string
  user_id: string
  product_id: string
  quantity: number
  created_at: string
  product: Product
}

export type Order = {
  id: string
  user_id: string
  stripe_session_id: string | null
  status: 'pending' | 'paid' | 'cancelled'
  total: number
  created_at: string
  order_items: OrderItem[]
}

export type OrderItem = {
  id: string
  order_id: string
  product_id: string
  quantity: number
  price_at_purchase: number
  product: Product
}

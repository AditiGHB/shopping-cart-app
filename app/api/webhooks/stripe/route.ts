import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { createClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

// Uses service role key to bypass RLS for writing orders
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const userId = session.metadata?.user_id
    if (!userId) return NextResponse.json({ ok: true })

    const { data: cartItems } = await supabaseAdmin
      .from('cart_items')
      .select('*, product:products(*)')
      .eq('user_id', userId)

    if (!cartItems || cartItems.length === 0) return NextResponse.json({ ok: true })

    const total = cartItems.reduce((sum: number, item: { product: { price: number }, quantity: number }) => sum + item.product.price * item.quantity, 0)

    const { data: order } = await supabaseAdmin.from('orders').insert({
      user_id: userId,
      stripe_session_id: session.id,
      status: 'paid',
      total,
    }).select().single()

    if (order) {
      await supabaseAdmin.from('order_items').insert(
        cartItems.map((item: { product_id: string, quantity: number, product: { price: number } }) => ({
          order_id: order.id,
          product_id: item.product_id,
          quantity: item.quantity,
          price_at_purchase: item.product.price,
        }))
      )

      await supabaseAdmin.from('cart_items').delete().eq('user_id', userId)
    }
  }

  return NextResponse.json({ ok: true })
}

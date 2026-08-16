import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import type { LocalCartItem } from '@/lib/cart'

export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: 'Stripe is not configured yet.' }, { status: 503 })
  }

  const { items }: { items: LocalCartItem[] } = await req.json()

  if (!items || items.length === 0)
    return NextResponse.json({ error: 'Cart is empty' }, { status: 400 })

  const lineItems = items.map(item => ({
    price_data: {
      currency: 'usd',
      product_data: {
        name: item.product.name,
        description: item.product.description ?? undefined,
        images: item.product.image_url ? [item.product.image_url] : [],
      },
      unit_amount: Math.round(item.product.price * 100),
    },
    quantity: item.quantity,
  }))

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001'

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: lineItems,
    mode: 'payment',
    success_url: `${siteUrl}/checkout/success`,
    cancel_url: `${siteUrl}/cart`,
  })

  return NextResponse.json({ url: session.url })
}

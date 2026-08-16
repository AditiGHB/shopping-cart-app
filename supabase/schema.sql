-- Run this in your Supabase SQL editor (app.supabase.com → SQL Editor)

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price decimal(10,2) not null,
  image_url text,
  stock integer not null default 0,
  category text,
  created_at timestamptz default now()
);

create table cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  product_id uuid references products(id) on delete cascade not null,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz default now(),
  unique(user_id, product_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  stripe_session_id text unique,
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  total decimal(10,2) not null,
  created_at timestamptz default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade not null,
  product_id uuid references products(id) not null,
  quantity integer not null,
  price_at_purchase decimal(10,2) not null
);

-- Row Level Security
alter table cart_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "Users manage own cart" on cart_items
  for all using (auth.uid() = user_id);

create policy "Users view own orders" on orders
  for select using (auth.uid() = user_id);

create policy "Service role manages orders" on orders
  for all using (true);

create policy "Users view own order items" on order_items
  for select using (
    exists (select 1 from orders where orders.id = order_items.order_id and orders.user_id = auth.uid())
  );

create policy "Service role manages order items" on order_items
  for all using (true);

-- Products are public
alter table products enable row level security;
create policy "Anyone can view products" on products for select using (true);

-- Sample seed data
insert into products (name, description, price, image_url, stock, category) values
  ('Wireless Headphones', 'Premium noise-cancelling over-ear headphones with 30hr battery.', 79.99, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', 50, 'Electronics'),
  ('Mechanical Keyboard', 'Compact TKL mechanical keyboard with blue switches and RGB backlight.', 129.99, 'https://images.unsplash.com/photo-1595044426077-d36d9236d54a?w=400', 30, 'Electronics'),
  ('Leather Wallet', 'Slim genuine leather bifold wallet with RFID blocking.', 39.99, 'https://images.unsplash.com/photo-1517254456976-e7e9dbf1a616?w=400', 100, 'Accessories'),
  ('Running Shoes', 'Lightweight breathable running shoes with cushioned sole.', 89.99, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', 25, 'Footwear'),
  ('Stainless Water Bottle', 'Insulated 32oz bottle keeps drinks cold 24hr, hot 12hr.', 34.99, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400', 75, 'Home'),
  ('Desk Lamp', 'LED desk lamp with adjustable brightness, USB charging port.', 49.99, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400', 40, 'Home'),
  ('Sunglasses', 'Polarized UV400 protection sunglasses with metal frame.', 59.99, 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400', 60, 'Accessories'),
  ('Backpack', '30L waterproof hiking backpack with laptop compartment.', 69.99, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400', 45, 'Accessories');

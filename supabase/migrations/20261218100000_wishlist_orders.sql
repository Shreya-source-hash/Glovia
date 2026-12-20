grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;
grant select, update on public.profiles to authenticated;

insert into public.categories (name, slug)
values
  ('Pearl Jewellery', 'pearl-jewellery'),
  ('Kundan Jewellery', 'kundan-jewellery'),
  ('Resin Jewellery', 'resin-jewellery'),
  ('Everyday Jewellery', 'everyday-jewellery')
on conflict do nothing;

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed')),
  payment_method text not null default 'upi' check (payment_method = 'upi'),
  payment_reference text,
  total numeric(10, 2) not null default 0 check (total >= 0),
  shipping_name text not null,
  phone text not null,
  shipping_address text not null,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price numeric(10, 2) not null check (unit_price > 0),
  quantity integer not null check (quantity > 0)
);

create index wishlist_items_user_id_idx on public.wishlist_items (user_id);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);

alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

grant select, insert, delete on public.wishlist_items to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

create policy "Users manage their own wishlist"
  on public.wishlist_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.products
      where products.id = wishlist_items.product_id and products.is_available
    )
  );

create policy "Users and admins read orders"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id or (select public.is_admin()));

create policy "Admins update orders"
  on public.orders for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Users and admins read order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders
      where orders.id = order_items.order_id
        and (orders.user_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

create or replace function public.create_store_order(
  p_items jsonb,
  p_shipping_name text,
  p_phone text,
  p_shipping_address text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_total numeric(10, 2) := 0;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product record;
begin
  if v_user_id is null then
    raise exception 'Sign in before placing an order.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if length(trim(coalesce(p_shipping_name, ''))) < 2
    or length(trim(coalesce(p_phone, ''))) < 6
    or length(trim(coalesce(p_shipping_address, ''))) < 8 then
    raise exception 'Enter a name, phone number, and complete shipping address.';
  end if;

  insert into public.orders (user_id, total, shipping_name, phone, shipping_address)
  values (v_user_id, 0, trim(p_shipping_name), trim(p_phone), trim(p_shipping_address))
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity < 1 then
      raise exception 'Product quantities must be positive whole numbers.';
    end if;

    select p.id, p.name, p.price, p.is_available, inventory.quantity as stock
      into v_product
      from public.products p
      join public.product_inventory inventory on inventory.product_id = p.id
      where p.id = v_product_id
      for update of inventory;

    if not found or not v_product.is_available then
      raise exception 'A product in your cart is no longer available.';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'There is not enough stock for %.', v_product.name;
    end if;

    update public.product_inventory
      set quantity = quantity - v_quantity
      where product_id = v_product.id;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_quantity);

    v_total := v_total + (v_product.price * v_quantity);
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

create or replace function public.submit_upi_reference(p_order_id uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update this order.';
  end if;
  if length(trim(coalesce(p_reference, ''))) < 6 then
    raise exception 'Enter the UPI transaction reference from your payment app.';
  end if;

  update public.orders
    set payment_reference = trim(p_reference)
    where id = p_order_id
      and user_id = auth.uid()
      and payment_status = 'pending'
      and status = 'pending_payment';

  if not found then
    raise exception 'This order cannot accept a payment reference.';
  end if;
end;
$$;

create or replace function public.restore_stock_when_order_cancelled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.product_inventory inventory
      set quantity = inventory.quantity + item.quantity
      from public.order_items item
      where item.order_id = new.id
        and item.product_id = inventory.product_id;
  end if;
  return new;
end;
$$;

create trigger restore_stock_after_order_cancellation
  after update of status on public.orders
  for each row execute function public.restore_stock_when_order_cancelled();

revoke all on function public.create_store_order(jsonb, text, text, text) from public, anon;
revoke all on function public.submit_upi_reference(uuid, text) from public, anon;
grant execute on function public.create_store_order(jsonb, text, text, text) to authenticated;
grant execute on function public.submit_upi_reference(uuid, text) to authenticated;

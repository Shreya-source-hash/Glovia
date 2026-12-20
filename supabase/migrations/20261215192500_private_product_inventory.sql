create table public.product_inventory (
  product_id uuid primary key references public.products (id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0)
);

insert into public.product_inventory (product_id)
select id from public.products
on conflict (product_id) do nothing;

create or replace function public.initialize_product_inventory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.product_inventory (product_id)
  values (new.id)
  on conflict (product_id) do nothing;
  return new;
end;
$$;

create trigger initialize_inventory_after_product_insert
  after insert on public.products
  for each row execute procedure public.initialize_product_inventory();

alter table public.product_inventory enable row level security;

revoke all on table public.product_inventory from anon;
grant select, insert, update, delete on table public.product_inventory to authenticated;

create policy "Admins can manage product inventory"
  on public.product_inventory for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
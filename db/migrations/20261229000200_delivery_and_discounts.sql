-- Delivery, discount codes and staff notes.

alter table public.orders
  add column packed_at timestamptz,
  add column shipped_at timestamptz,
  add column delivered_at timestamptz,
  add column returned_at timestamptz,
  add column assigned_to uuid references neon_auth."user" (id) on delete set null,
  add column discount_code text not null default '',
  add column discount_paise integer not null default 0 check (discount_paise >= 0 and discount_paise <= subtotal_paise);
create index orders_assigned_idx on public.orders (assigned_to) where assigned_to is not null;
create index orders_discount_idx on public.orders (discount_code) where discount_code <> '';
update public.orders o set
  shipped_at = (select max(created_at) from public.order_events e where e.order_id = o.id and e.kind = 'shipped'),
  delivered_at = (select max(created_at) from public.order_events e where e.order_id = o.id and e.kind = 'delivered')
  where status in ('shipped', 'delivered');

-- Discount codes ---------------------------------------------------------------

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,24}$'),
  note text not null default '' check (char_length(note) <= 200),
  percent integer check (percent between 1 and 90),
  amount_paise integer check (amount_paise > 0),
  min_subtotal_paise integer check (min_subtotal_paise > 0),
  max_uses integer check (max_uses > 0),
  once_per_customer boolean not null default false,
  starts_on date,
  ends_on date,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint percent_or_amount check (num_nonnulls(percent, amount_paise) = 1),
  constraint ends_after_start check (ends_on >= starts_on)
);
alter table public.discount_codes enable row level security;
revoke all on public.discount_codes from anon, authenticated;
-- Codes are secrets of a kind, so shoppers can never list them. The server checks one at a time.
grant select, insert, update, delete on public.discount_codes to authenticated;
create policy "staff read codes" on public.discount_codes for select to authenticated using ((select private.is_staff('support')));
create policy "managers insert" on public.discount_codes for insert to authenticated with check ((select private.is_staff('manager')));
create policy "managers update" on public.discount_codes for update to authenticated
  using ((select private.is_staff('manager'))) with check ((select private.is_staff('manager')));
create policy "managers delete" on public.discount_codes for delete to authenticated using ((select private.is_staff('manager')));

-- What a code takes off, in paise. Raises when it cannot be used. An order never drops below one rupee.
create function private.discount_for(p_code text, p_subtotal bigint, p_email text)
returns integer language plpgsql stable security definer set search_path = ''
as $$
declare d public.discount_codes; v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  select * into d from public.discount_codes where code = upper(trim(p_code)) and active;
  if not found or v_today < d.starts_on or v_today > d.ends_on then raise exception 'CODE_INVALID'; end if;
  if p_subtotal < d.min_subtotal_paise then raise exception 'CODE_MINIMUM:%', d.min_subtotal_paise; end if;
  if d.max_uses is not null and (select count(*) from public.orders where discount_code = d.code and status <> 'cancelled') >= d.max_uses then
    raise exception 'CODE_USED_UP';
  end if;
  if d.once_per_customer and coalesce(p_email, '') <> '' and exists
    (select 1 from public.orders where discount_code = d.code and status <> 'cancelled' and lower(email) = lower(p_email)) then
    raise exception 'CODE_ALREADY_USED';
  end if;
  return greatest(0, least(coalesce(d.amount_paise::bigint, round(p_subtotal::numeric * d.percent / 100)::bigint), p_subtotal - 100))::integer;
end $$;

create or replace function private.set_order_status(p_order uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.orders;
begin
  if not private.is_staff('support') then raise exception 'FORBIDDEN'; end if;
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v.status = p_status then return; end if;
  if not (
    (v.status = 'awaiting_payment' and p_status = 'cancelled') or
    (v.status = 'confirmed' and p_status in ('processing', 'shipped', 'cancelled')) or
    (v.status = 'processing' and p_status in ('shipped', 'cancelled')) or
    (v.status = 'shipped' and p_status = 'delivered')
  ) then raise exception 'BAD_TRANSITION'; end if;
  update public.orders set status = p_status, expires_at = null,
    shipped_at = case when p_status = 'shipped' then now() else shipped_at end,
    delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
    -- Cash is collected at the door, so delivery is when a COD order becomes paid.
    payment_status = case when p_status = 'delivered' and v.payment_method = 'cod' then 'paid' else payment_status end,
    paid_at = case when p_status = 'delivered' and v.payment_method = 'cod' then now() else paid_at end
    where id = p_order;
  if p_status = 'cancelled' then perform private.release_stock(p_order); end if;
  perform private.log_order_event(p_order, p_status::text, case p_status
    when 'processing' then 'Your order is being prepared.'
    when 'shipped' then case when v.is_pickup then 'Your order is ready to collect.' else 'Your order is on its way.' end
    when 'delivered' then case when v.is_pickup then 'Your order was collected.' else 'Your order was delivered.' end
    else 'The boutique cancelled this order.' end);
end $$;

-- Moving parcels ---------------------------------------------------------------------

create function private.set_packed(p_order uuid, p_packed boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.orders;
begin
  if not private.is_staff('support') then raise exception 'FORBIDDEN'; end if;
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v.status not in ('confirmed', 'processing') then raise exception 'BAD_TRANSITION'; end if;
  if (v.packed_at is not null) = p_packed then return; end if;
  if p_packed and v.status = 'confirmed' then perform private.set_order_status(p_order, 'processing'); end if;
  update public.orders set packed_at = case when p_packed then now() end where id = p_order;
  perform private.log_order_event(p_order, 'packed', case when p_packed then 'Packed and ready to go.' else 'Unpacked again.' end, p_packed);
end $$;

-- Only someone who works here can be handed a parcel.
create function private.assign_delivery(p_order uuid, p_person uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_staff('support') then raise exception 'FORBIDDEN'; end if;
  if p_person is not null and not exists (select 1 from public.staff where user_id = p_person) then raise exception 'NOT_STAFF'; end if;
  update public.orders set assigned_to = p_person where id = p_order and assigned_to is distinct from p_person
    and status in ('confirmed', 'processing', 'shipped') and not is_pickup;
end $$;

create function private.is_my_parcel(p_order uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.orders where id = p_order and assigned_to = (select private.uid())) and private.is_staff('delivery') $$;

-- Someone tried and could not hand it over. The order stays on the way.
create function private.delivery_attempt(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_status public.order_status;
begin
  if not (private.is_staff('support') or private.is_my_parcel(p_order)) then raise exception 'FORBIDDEN'; end if;
  select status into v_status from public.orders where id = p_order for update;
  if v_status is distinct from 'shipped' then raise exception 'BAD_TRANSITION'; end if;
  perform private.log_order_event(p_order, 'attempt', 'We tried to deliver your order and could not. ' || left(trim(p_reason), 200));
end $$;

-- A delivery person hands over a parcel that is theirs. Support and above use set_order_status.
create function private.deliver_mine(p_order uuid, p_receiver text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.orders;
begin
  if not private.is_my_parcel(p_order) then raise exception 'FORBIDDEN'; end if;
  select * into v from public.orders where id = p_order for update;
  if v.status = 'delivered' then return; end if;
  if v.status <> 'shipped' then raise exception 'BAD_TRANSITION'; end if;
  update public.orders set status = 'delivered', delivered_at = now(),
    payment_status = case when payment_method = 'cod' then 'paid' else payment_status end,
    paid_at = case when payment_method = 'cod' then now() else paid_at end where id = p_order;
  perform private.log_order_event(p_order, 'delivered', 'Your order was delivered.');
  if trim(p_receiver) <> '' then perform private.log_order_event(p_order, 'note', 'Received by ' || left(trim(p_receiver), 120) || '.', false); end if;
end $$;

-- A parcel that was refused or could not be delivered. It closes the order, and restocks when the pieces are fit to sell.
create function private.return_order(p_order uuid, p_restock boolean, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.orders;
begin
  if not private.is_staff('support') then raise exception 'FORBIDDEN'; end if;
  select * into v from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v.status <> 'shipped' then raise exception 'BAD_TRANSITION'; end if;
  update public.orders set status = 'cancelled', returned_at = now(),
    needs_attention = case when v.payment_status in ('paid', 'partially_refunded') then 'The parcel came back after payment. Agree what happens next with the customer, then refund if needed.' else '' end
    where id = p_order;
  if p_restock then perform private.release_stock(p_order); else update public.orders set stock_held = false where id = p_order; end if;
  perform private.log_order_event(p_order, 'returned', case when v.is_pickup then 'Your order was not collected, so it was closed.' else 'Your parcel came back to the boutique, so this order was closed.' end);
  perform private.log_order_event(p_order, 'note', left(trim(p_reason), 200) || case when p_restock then ' Back in stock.' else ' Not put back in stock.' end, false);
end $$;

create function private.add_order_note(p_order uuid, p_note text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_staff('support') then raise exception 'FORBIDDEN'; end if;
  if char_length(trim(p_note)) not between 1 and 1000 then raise exception 'EMPTY_NOTE'; end if;
  if not exists (select 1 from public.orders where id = p_order) then raise exception 'ORDER_NOT_FOUND'; end if;
  perform private.log_order_event(p_order, 'note', trim(p_note), false);
end $$;

-- Everything a delivery person may know, and no more: no email, prices, history or other people's parcels.
create function private.my_deliveries()
returns table (id uuid, number text, status public.order_status, customer_name text, phone text, address jsonb, note text, pieces bigint,
  collect_paise integer, estimated_delivery date, delivered_at timestamptz, attempts bigint, last_attempt text)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.number, o.status, coalesce(o.shipping_address ->> 'full_name', o.customer_name), coalesce(o.shipping_address ->> 'phone', o.phone), o.shipping_address, o.customer_note,
    (select sum(i.quantity) from public.order_items i where i.order_id = o.id),
    case when o.payment_method = 'cod' then o.total_paise else 0 end, o.estimated_delivery, o.delivered_at,
    (select count(*) from public.order_events e where e.order_id = o.id and e.kind = 'attempt'),
    (select e.message from public.order_events e where e.order_id = o.id and e.kind = 'attempt' order by e.id desc limit 1)
  from public.orders o
  where o.assigned_to = (select private.uid()) and private.is_staff('delivery')
    and (o.status = 'shipped' or (o.status = 'delivered' and o.delivered_at > now() - interval '1 day'))
  order by o.status, o.estimated_delivery nulls last, o.shipped_at
$$;

revoke all on all functions in schema private from public, anon;
revoke execute on function private.discount_for(text, bigint, text) from authenticated;
grant execute on function private.uid() to anon;
grant execute on function private.set_packed(uuid, boolean), private.assign_delivery(uuid, uuid), private.is_my_parcel(uuid), private.delivery_attempt(uuid, text),
  private.deliver_mine(uuid, text), private.return_order(uuid, boolean, text), private.add_order_note(uuid, text), private.my_deliveries() to authenticated;

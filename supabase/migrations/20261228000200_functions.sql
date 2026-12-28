-- Trusted functions live in `private`, which the Supabase API does not expose.

create function private.is_staff(min_role public.staff_role default 'support')
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and role >= min_role) $$;

create function private.touch_updated_at() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.products for each row execute function private.touch_updated_at();
create trigger touch before update on public.orders for each row execute function private.touch_updated_at();
create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch before update on public.payments for each row execute function private.touch_updated_at();
create trigger touch before update on public.pages for each row execute function private.touch_updated_at();
create trigger touch before update on public.settings for each row execute function private.touch_updated_at();

create function private.set_published_at() returns trigger language plpgsql set search_path = ''
as $$ begin
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
create trigger set_published_at before insert or update on public.products
  for each row execute function private.set_published_at();

-- Every new sign-up gets a profile. The role is never read from user metadata.
create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.sync_user_email() returns trigger language plpgsql security definer set search_path = ''
as $$ begin update public.profiles set email = coalesce(new.email, '') where id = new.id; return new; end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.sync_user_email();

-- Never lose the last owner, or nobody could manage the store.
create function private.keep_one_owner() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    perform 1 from public.staff where role = 'owner' for update;
    if (select count(*) from public.staff where role = 'owner') <= 1 then
      raise exception 'LAST_OWNER';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_owner before update or delete on public.staff
  for each row execute function private.keep_one_owner();

-- True when the call is allowed, false when the limit for this window is spent.
create function private.rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into private.rate_limits as r (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  if random() < 0.01 then delete from private.rate_limits where window_start < now() - interval '1 day'; end if;
  return v_hits <= p_limit;
end $$;

create function private.log_order_event(p_order uuid, p_kind text, p_message text, p_visible boolean default true)
returns void language sql security definer set search_path = ''
as $$
  insert into public.order_events (order_id, kind, message, customer_visible, actor_id)
  values (p_order, p_kind, p_message, p_visible, (select auth.uid()))
$$;

-- Stock ------------------------------------------------------------------------

create function private.release_stock(p_order uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- The flag flips once, so stock can never be returned twice.
  update public.orders set stock_held = false where id = p_order and stock_held;
  if not found then return; end if;
  update public.product_variants v set stock = v.stock + i.quantity
  from (select variant_id, sum(quantity)::int as quantity from public.order_items
        where order_id = p_order and variant_id is not null group by variant_id) i
  where v.id = i.variant_id;
end $$;

create function private.release_expired_orders() returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_count integer := 0;
begin
  for v_id in
    select id from public.orders
    where status = 'awaiting_payment' and expires_at < now()
    order by expires_at limit 100 for update skip locked
  loop
    update public.orders set status = 'cancelled' where id = v_id;
    perform private.release_stock(v_id);
    perform private.log_order_event(v_id, 'expired', 'Payment was not completed in time, so the order was closed.');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Placing an order ----------------------------------------------------------------
-- One transaction: lock stock, price from the catalogue, take stock, write the order.
-- The browser never supplies a price. Repeating the same key returns the same order.
create function private.place_order(
  p_cart uuid, p_user uuid, p_key uuid, p_email text, p_phone text, p_name text,
  p_address jsonb, p_method uuid, p_payment public.payment_method, p_note text, p_expected_total integer
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_order uuid; v_ship public.shipping_methods; v_line record;
  v_subtotal bigint := 0; v_fee integer; v_tax integer := 0; v_total bigint;
  v_tax_settings jsonb; v_rate integer; v_inclusive boolean; v_checkout jsonb; v_lines integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select id into v_order from public.orders where idempotency_key = p_key;
  if found then return v_order; end if;

  perform private.release_expired_orders();

  select value into v_checkout from public.settings where key = 'checkout';
  if p_payment = 'cod' and not coalesce((v_checkout ->> 'cod_enabled')::boolean, false) then
    raise exception 'COD_DISABLED';
  end if;

  select * into v_ship from public.shipping_methods where id = p_method and active;
  if not found then raise exception 'SHIPPING_UNAVAILABLE'; end if;
  if not v_ship.is_pickup and p_address is null then raise exception 'ADDRESS_REQUIRED'; end if;

  -- Locking the bag stops two tabs from ordering it at once. Locking variants in
  -- id order stops two shoppers from deadlocking or overselling.
  perform 1 from public.carts where id = p_cart for update;
  perform 1 from public.product_variants
    where id in (select variant_id from public.cart_items where cart_id = p_cart)
    order by id for update;

  for v_line in
    select ci.quantity, v.stock, v.active, p.status, p.name,
           coalesce(v.price_paise, p.sale_price_paise, p.price_paise) as unit
    from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id
    join public.products p on p.id = v.product_id
    where ci.cart_id = p_cart
  loop
    if v_line.status <> 'published' or not v_line.active then raise exception 'ITEM_UNAVAILABLE:%', v_line.name; end if;
    if v_line.stock < v_line.quantity then raise exception 'OUT_OF_STOCK:%', v_line.name; end if;
    v_subtotal := v_subtotal + v_line.unit::bigint * v_line.quantity;
    v_lines := v_lines + 1;
  end loop;
  if v_lines = 0 then raise exception 'EMPTY_BAG'; end if;

  v_fee := case when v_ship.free_over_paise is not null and v_subtotal >= v_ship.free_over_paise then 0 else v_ship.fee_paise end;

  select value into v_tax_settings from public.settings where key = 'tax';
  v_rate := coalesce((v_tax_settings ->> 'rate_bps')::integer, 0);
  v_inclusive := coalesce((v_tax_settings ->> 'inclusive')::boolean, true);
  if v_rate > 0 then
    v_tax := case when v_inclusive then round(v_subtotal::numeric * v_rate / (10000 + v_rate))
                  else round(v_subtotal::numeric * v_rate / 10000) end;
  end if;
  v_total := v_subtotal + v_fee + case when v_inclusive then 0 else v_tax end;
  if v_total > 2000000000 then raise exception 'TOTAL_TOO_LARGE'; end if;
  -- If anything changed since the shopper saw the total, ask them to look again.
  if v_total <> p_expected_total then raise exception 'TOTAL_CHANGED'; end if;

  insert into public.orders (user_id, idempotency_key, email, phone, customer_name, status, payment_method,
    subtotal_paise, shipping_paise, tax_paise, tax_inclusive, total_paise, shipping_method, is_pickup,
    shipping_address, customer_note, expires_at)
  values (p_user, p_key, lower(p_email), p_phone, p_name,
    case when p_payment = 'cod' then 'confirmed' else 'awaiting_payment' end::public.order_status, p_payment,
    v_subtotal, v_fee, v_tax, v_inclusive, v_total, v_ship.name, v_ship.is_pickup,
    case when v_ship.is_pickup then null else p_address end, coalesce(p_note, ''),
    case when p_payment = 'cod' then null else now() + interval '30 minutes' end)
  returning id into v_order;

  insert into public.order_items (order_id, product_id, variant_id, name, sku, size, color, image, unit_price_paise, quantity)
  select v_order, p.id, v.id, p.name, v.sku, v.size, v.color,
    (select i.url from public.product_images i where i.product_id = p.id
      order by (i.color = v.color and v.color <> '') desc, i.sort limit 1),
    coalesce(v.price_paise, p.sale_price_paise, p.price_paise), ci.quantity
  from public.cart_items ci
  join public.product_variants v on v.id = ci.variant_id
  join public.products p on p.id = v.product_id
  where ci.cart_id = p_cart;

  update public.product_variants v set stock = v.stock - ci.quantity
  from public.cart_items ci where ci.cart_id = p_cart and ci.variant_id = v.id;

  perform private.log_order_event(v_order, 'placed',
    case when p_payment = 'cod' then 'Order placed. Payment is due on delivery.' else 'Order placed. Waiting for payment.' end);
  -- An online order keeps the bag until payment succeeds, so a failed payment loses nothing.
  if p_payment = 'cod' then delete from public.cart_items where cart_id = p_cart; end if;
  return v_order;
end $$;

-- Recording a payment. Called only after the provider's signature was checked on the server.
create function private.record_payment(p_provider text, p_provider_order text, p_provider_payment text, p_amount integer)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_pay public.payments; v_order public.orders; v_short boolean; v_flag text := '';
begin
  select * into v_pay from public.payments where provider = p_provider and provider_order_id = p_provider_order for update;
  if not found then raise exception 'PAYMENT_UNKNOWN'; end if;
  if v_pay.status = 'paid' then return v_pay.order_id; end if;
  if v_pay.amount_paise <> p_amount then raise exception 'AMOUNT_MISMATCH'; end if;

  select * into v_order from public.orders where id = v_pay.order_id for update;
  update public.payments set status = 'paid', provider_payment_id = p_provider_payment, failure_reason = '' where id = v_pay.id;

  if v_order.payment_status not in ('unpaid', 'failed') then
    update public.orders set needs_attention = 'A second payment arrived for this order. Refund the extra payment.' where id = v_order.id;
    perform private.log_order_event(v_order.id, 'duplicate_payment', 'A second payment arrived for this order.', false);
    return v_order.id;
  end if;

  -- Someone cancelled on purpose, then the payment landed. Keep it cancelled and tell staff.
  if v_order.status = 'cancelled' and not exists
    (select 1 from public.order_events where order_id = v_order.id and kind = 'expired') then
    update public.orders set payment_status = 'paid', paid_at = now(),
      needs_attention = 'Paid after the order was cancelled. Issue the refund.' where id = v_order.id;
    perform private.log_order_event(v_order.id, 'paid_after_cancel', 'Payment arrived after this order was cancelled. The boutique will refund it.');
    return v_order.id;
  end if;

  -- Money can arrive after the hold ran out. Take the stock again if it is still there.
  if not v_order.stock_held then
    perform 1 from public.product_variants where id in (select variant_id from public.order_items where order_id = v_order.id) order by id for update;
    select exists (select 1 from public.order_items i left join public.product_variants v on v.id = i.variant_id
      where i.order_id = v_order.id and (v.id is null or v.stock < i.quantity)) into v_short;
    if v_short then
      v_flag := 'Paid after the stock hold ended, and a piece has since sold. Contact the customer or refund.';
    else
      update public.product_variants v set stock = v.stock - i.quantity from public.order_items i
        where i.order_id = v_order.id and i.variant_id = v.id;
      update public.orders set stock_held = true where id = v_order.id;
    end if;
  end if;

  update public.orders set payment_status = 'paid', status = 'confirmed', paid_at = now(), expires_at = null, needs_attention = v_flag
    where id = v_order.id;
  perform private.log_order_event(v_order.id, 'paid', 'Payment received. Your order is confirmed.');
  if v_order.user_id is not null then
    delete from public.cart_items ci using public.carts c, public.order_items i
    where c.user_id = v_order.user_id and ci.cart_id = c.id and i.order_id = v_order.id and ci.variant_id = i.variant_id;
  end if;
  return v_order.id;
end $$;

create function private.record_payment_failure(p_provider text, p_provider_order text, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_order uuid;
begin
  update public.payments set status = 'failed', failure_reason = left(p_reason, 300)
    where provider = p_provider and provider_order_id = p_provider_order and status <> 'paid' returning order_id into v_order;
  if v_order is null then return; end if;
  update public.orders set payment_status = 'failed' where id = v_order and payment_status = 'unpaid';
  perform private.log_order_event(v_order, 'payment_failed', 'A payment attempt did not go through.');
end $$;

-- Refunds: reserve the amount first, call the provider, then settle.
create function private.request_refund(p_order uuid, p_amount integer, p_reason text, p_actor uuid)
returns table (refund_id uuid, provider_payment_id text) language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders; v_pay public.payments; v_done integer; v_id uuid;
begin
  if not private.is_staff('manager') then raise exception 'FORBIDDEN'; end if;
  select * into v_order from public.orders where id = p_order for update;
  select * into v_pay from public.payments p where p.order_id = p_order and p.status = 'paid' order by p.updated_at limit 1 for update;
  if v_pay.id is null then raise exception 'NOT_PAID_ONLINE'; end if;
  select coalesce(sum(amount_paise), 0) into v_done from public.refunds where payment_id = v_pay.id and status <> 'failed';
  if p_amount <= 0 or v_done + p_amount > v_pay.amount_paise then raise exception 'REFUND_TOO_LARGE'; end if;
  insert into public.refunds (payment_id, amount_paise, reason, created_by) values (v_pay.id, p_amount, left(p_reason, 300), p_actor) returning id into v_id;
  return query select v_id, v_pay.provider_payment_id;
end $$;

create function private.settle_refund(p_refund uuid, p_provider_refund text, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_order uuid; v_total integer; v_done integer; v_old text; v_amount integer;
begin
  select p.order_id, r.status, r.amount_paise into v_order, v_old, v_amount from public.refunds r
    join public.payments p on p.id = r.payment_id
    where r.id = p_refund or (p_refund is null and r.provider_refund_id = p_provider_refund) for update of r;
  if v_order is null then return; end if;
  if v_old = 'processed' or v_old = p_status then return; end if;
  update public.refunds set status = p_status, provider_refund_id = coalesce(p_provider_refund, provider_refund_id)
    where id = p_refund or (p_refund is null and provider_refund_id = p_provider_refund);
  select coalesce(sum(r.amount_paise), 0) into v_done from public.refunds r join public.payments p on p.id = r.payment_id
    where p.order_id = v_order and r.status = 'processed';
  select total_paise into v_total from public.orders where id = v_order for update;
  update public.orders set refunded_paise = least(v_done, v_total),
    payment_status = case when v_done >= v_total then 'refunded' when v_done > 0 then 'partially_refunded' else payment_status end::public.payment_status
    where id = v_order;
  perform private.log_order_event(v_order, 'refund',
    'Refund of ₹' || to_char(v_amount / 100.0, 'FM999999990.00') || ' ' ||
    case p_status when 'processed' then 'completed.' when 'failed' then 'failed.' else 'started.' end, p_status <> 'failed');
end $$;

-- Staff moving an order along. Only sensible steps are allowed.
create function private.set_order_status(p_order uuid, p_status public.order_status)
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

-- A customer may cancel until the boutique starts preparing the order.
create function private.cancel_own_order(p_order uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.orders;
begin
  select * into v from public.orders where id = p_order and user_id = (select auth.uid()) for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v.status not in ('awaiting_payment', 'confirmed') then raise exception 'CANNOT_CANCEL'; end if;
  update public.orders set status = 'cancelled', expires_at = null,
    needs_attention = case when v.payment_status = 'paid' then 'Customer cancelled a paid order. Issue the refund.' else '' end where id = p_order;
  perform private.release_stock(p_order);
  perform private.log_order_event(p_order, 'cancelled', 'You cancelled this order.');
end $$;

-- Drops an order nobody has paid for. The caller proves themselves with the order's private token.
create function private.cancel_unpaid_order(p_token uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from public.orders where access_token = p_token and status = 'awaiting_payment' for update;
  if v_id is null then return false; end if;
  update public.orders set status = 'cancelled', expires_at = null where id = v_id;
  perform private.release_stock(v_id);
  perform private.log_order_event(v_id, 'cancelled', 'You cancelled this order before paying.');
  return true;
end $$;

-- place_order as before, now with an optional code, and usable by staff. The free delivery threshold looks at the price before the discount.
drop function if exists private.place_order(uuid, uuid, uuid, text, text, text, jsonb, uuid, public.payment_method, text, integer);
drop function if exists private.place_order(uuid, uuid, uuid, text, text, text, jsonb, uuid, public.payment_method, text, integer, text);
create function private.place_order(
  p_cart uuid, p_user uuid, p_key uuid, p_email text, p_phone text, p_name text,
  p_address jsonb, p_method uuid, p_payment public.payment_method, p_note text, p_expected_total integer, p_code text default '', p_by_staff boolean default false
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_order uuid; v_ship public.shipping_methods; v_line record;
  v_subtotal bigint := 0; v_fee integer; v_tax integer := 0; v_total bigint;
  v_tax_settings jsonb; v_rate integer; v_inclusive boolean; v_checkout jsonb; v_lines integer := 0;
  v_code text := upper(trim(coalesce(p_code, ''))); v_discount integer := 0; v_goods bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select id into v_order from public.orders where idempotency_key = p_key;
  if found then return v_order; end if;

  perform private.release_expired_orders();

  select value into v_checkout from public.settings where key = 'checkout';
  -- Staff may take an order by phone or WhatsApp that is paid for on handover, even while shoppers cannot.
  if p_payment = 'cod' and not p_by_staff and not coalesce((v_checkout ->> 'cod_enabled')::boolean, false) then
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

  if v_code <> '' then
    -- Locking the code stops two shoppers from both taking its last use.
    perform 1 from public.discount_codes where code = v_code for update;
    v_discount := private.discount_for(v_code, v_subtotal, lower(p_email));
  end if;
  v_goods := v_subtotal - v_discount;

  v_fee := case when v_ship.free_over_paise is not null and v_subtotal >= v_ship.free_over_paise then 0 else v_ship.fee_paise end;

  select value into v_tax_settings from public.settings where key = 'tax';
  v_rate := coalesce((v_tax_settings ->> 'rate_bps')::integer, 0);
  v_inclusive := coalesce((v_tax_settings ->> 'inclusive')::boolean, true);
  if v_rate > 0 then
    v_tax := case when v_inclusive then round(v_goods::numeric * v_rate / (10000 + v_rate))
                  else round(v_goods::numeric * v_rate / 10000) end;
  end if;
  v_total := v_goods + v_fee + case when v_inclusive then 0 else v_tax end;
  if v_total > 2000000000 then raise exception 'TOTAL_TOO_LARGE'; end if;
  -- If anything changed since the shopper saw the total, ask them to look again.
  if v_total <> p_expected_total then raise exception 'TOTAL_CHANGED'; end if;

  insert into public.orders (user_id, idempotency_key, email, phone, customer_name, status, payment_method,
    subtotal_paise, shipping_paise, tax_paise, tax_inclusive, total_paise, shipping_method, is_pickup,
    shipping_address, customer_note, discount_code, discount_paise, expires_at)
  values (p_user, p_key, lower(p_email), p_phone, p_name,
    case when p_payment = 'cod' then 'confirmed' else 'awaiting_payment' end::public.order_status, p_payment,
    v_subtotal, v_fee, v_tax, v_inclusive, v_total, v_ship.name, v_ship.is_pickup,
    case when v_ship.is_pickup then null else p_address end, coalesce(p_note, ''), v_code, v_discount,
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
revoke all on function private.place_order(uuid, uuid, uuid, text, text, text, jsonb, uuid, public.payment_method, text, integer, text, boolean) from public, anon, authenticated;

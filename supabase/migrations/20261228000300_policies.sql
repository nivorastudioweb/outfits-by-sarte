-- Row-level security. Start from nothing, then grant exactly what each role needs.

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
alter table private.rate_limits enable row level security;

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
-- These check the caller themselves, so signed-in users may call them.
grant execute on function private.is_staff(public.staff_role) to authenticated;
grant execute on function private.set_order_status(uuid, public.order_status) to authenticated;
grant execute on function private.cancel_own_order(uuid) to authenticated;
grant execute on function private.request_refund(uuid, integer, text, uuid) to authenticated;
-- place_order, record_payment, settle_refund, release_* and rate_limit stay server-only.

-- Public catalogue and content: everyone reads what is live, managers edit.
do $$
declare r record;
begin
  for r in select * from (values
    ('categories', 'active'),
    ('collections', 'active'),
    ('products', 'status = ''published'''),
    ('product_images', 'exists (select 1 from public.products p where p.id = product_id and p.status = ''published'')'),
    ('product_variants', 'active and exists (select 1 from public.products p where p.id = product_id and p.status = ''published'')'),
    ('collection_products', 'true'),
    ('shipping_methods', 'active'),
    ('banners', 'active'),
    ('testimonials', 'active'),
    ('faqs', 'active'),
    ('nav_links', 'active'),
    ('pages', 'published'),
    ('settings', 'true')
  ) as v(tbl, live) loop
    execute format('grant select on public.%I to anon, authenticated', r.tbl);
    execute format('grant insert, update, delete on public.%I to authenticated', r.tbl);
    execute format('create policy "public reads live rows" on public.%I for select to anon using (%s)', r.tbl, r.live);
    execute format('create policy "signed in reads live rows" on public.%I for select to authenticated using ((%s) or (select private.is_staff(''support'')))', r.tbl, r.live);
    execute format('create policy "managers insert" on public.%I for insert to authenticated with check ((select private.is_staff(''manager'')))', r.tbl);
    execute format('create policy "managers update" on public.%I for update to authenticated using ((select private.is_staff(''manager''))) with check ((select private.is_staff(''manager'')))', r.tbl);
    execute format('create policy "managers delete" on public.%I for delete to authenticated using ((select private.is_staff(''manager'')))', r.tbl);
  end loop;
end $$;

-- Profiles
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
create policy "own profile or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff('support')));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Staff roles: owners manage them, everyone may see their own.
grant select, insert, update, delete on public.staff to authenticated;
create policy "own role or staff" on public.staff for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff('support')));
create policy "owners add staff" on public.staff for insert to authenticated with check ((select private.is_staff('owner')));
create policy "owners change staff" on public.staff for update to authenticated
  using ((select private.is_staff('owner'))) with check ((select private.is_staff('owner')));
create policy "owners remove staff" on public.staff for delete to authenticated using ((select private.is_staff('owner')));

-- Things that belong to one customer
grant select, insert, update, delete on public.addresses to authenticated;
create policy "own addresses" on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "staff read addresses" on public.addresses for select to authenticated using ((select private.is_staff('support')));

grant select, insert, delete on public.wishlist_items to authenticated;
create policy "own wishlist" on public.wishlist_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Bags are handled by the server only, because guests have them too. No grants here on purpose.

-- Orders: read your own; staff read all. Status changes go through private.set_order_status.
grant select on public.orders, public.order_items, public.order_events, public.payments, public.refunds to authenticated;
grant update (courier, tracking_number, tracking_url, estimated_delivery, needs_attention) on public.orders to authenticated;
create policy "own orders or staff" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff('support')));
create policy "staff update delivery details" on public.orders for update to authenticated
  using ((select private.is_staff('support'))) with check ((select private.is_staff('support')));
create policy "own order items or staff" on public.order_items for select to authenticated
  using ((select private.is_staff('support')) or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "own order events or staff" on public.order_events for select to authenticated
  using ((select private.is_staff('support')) or (customer_visible and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))));
create policy "staff read payments" on public.payments for select to authenticated using ((select private.is_staff('support')));
create policy "staff read refunds" on public.refunds for select to authenticated using ((select private.is_staff('support')));

-- Reviews: only someone whose order was delivered can write one, and it waits for approval.
grant select on public.reviews to anon, authenticated;
grant insert (product_id, user_id, author_name, rating, body) on public.reviews to authenticated;
grant update (status) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;
create policy "read approved reviews" on public.reviews for select to anon using (status = 'approved');
create policy "read approved or own reviews" on public.reviews for select to authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or (select private.is_staff('support')));
create policy "review what you received" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where o.user_id = (select auth.uid()) and o.status = 'delivered' and i.product_id = reviews.product_id));
create policy "staff moderate reviews" on public.reviews for update to authenticated
  using ((select private.is_staff('support'))) with check ((select private.is_staff('support')));
create policy "delete own review or manager" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff('manager')));

-- Inbox, newsletter, logs: staff only
grant select, update (status, staff_note) on public.support_requests to authenticated;
create policy "staff read requests" on public.support_requests for select to authenticated using ((select private.is_staff('support')));
create policy "staff answer requests" on public.support_requests for update to authenticated
  using ((select private.is_staff('support'))) with check ((select private.is_staff('support')));
grant select on public.newsletter_subscribers, public.email_log, public.audit_log to authenticated;
create policy "managers read subscribers" on public.newsletter_subscribers for select to authenticated using ((select private.is_staff('manager')));
create policy "staff read email log" on public.email_log for select to authenticated using ((select private.is_staff('support')));
create policy "managers read audit log" on public.audit_log for select to authenticated using ((select private.is_staff('manager')));
grant insert (actor_id, action, entity, entity_id, detail) on public.audit_log to authenticated;
create policy "staff write own audit rows" on public.audit_log for insert to authenticated
  with check (actor_id = (select auth.uid()) and (select private.is_staff('support')));

-- Images. Files are public to read, and only managers can add, replace or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp']) on conflict (id) do nothing;
create policy "managers read media" on storage.objects for select to authenticated using (bucket_id = 'media' and (select private.is_staff('manager')));
create policy "managers add media" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select private.is_staff('manager')));
create policy "managers replace media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select private.is_staff('manager'))) with check (bucket_id = 'media' and (select private.is_staff('manager')));
create policy "managers remove media" on storage.objects for delete to authenticated using (bucket_id = 'media' and (select private.is_staff('manager')));

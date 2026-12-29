-- Outfits by SARTÉ: core schema.
-- Money is stored in paise (integer). Never use floating point for money.

create schema if not exists private;
revoke all on schema private from public;

-- Two roles without a login. The server steps down to one of them before it reads or writes for a visitor
-- or a signed-in person, so row-level security applies to everything they do.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
grant anon, authenticated to current_user with set true, inherit false;
grant usage on schema public to anon, authenticated;

-- The signed-in person this transaction acts for, set by the server after it has checked the session.
create function private.uid() returns uuid language sql stable set search_path = ''
as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;

create type public.staff_role as enum ('support', 'manager', 'owner');
create type public.product_status as enum ('draft', 'published', 'archived');
create type public.order_status as enum ('awaiting_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'failed', 'partially_refunded', 'refunded');
create type public.payment_method as enum ('online', 'cod');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.request_status as enum ('open', 'in_progress', 'closed');

-- People ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

-- Kept apart from profiles so a customer can never edit their own role.
create table public.staff (
  user_id uuid primary key references neon_auth."user" (id) on delete cascade,
  role public.staff_role not null,
  created_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  line1 text not null check (char_length(line1) between 3 and 200),
  line2 text not null default '' check (char_length(line2) <= 200),
  city text not null check (char_length(city) between 2 and 100),
  state text not null check (char_length(state) between 2 and 100),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- Catalogue ------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  image text,
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  note text not null default '',
  description text not null default '',
  image text,
  image_alt text not null default '',
  secondary_image text,
  secondary_alt text not null default '',
  featured boolean not null default false,
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 160),
  summary text not null default '' check (char_length(summary) <= 300),
  description text not null default '',
  fabric_care text not null default '',
  category_id uuid references public.categories (id) on delete set null,
  price_paise integer check (price_paise > 0),
  sale_price_paise integer check (sale_price_paise > 0),
  status public.product_status not null default 'draft',
  featured boolean not null default false,
  seo_title text not null default '',
  seo_description text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sale_below_price check (sale_price_paise is null or (price_paise is not null and sale_price_paise < price_paise)),
  constraint published_needs_price check (status <> 'published' or price_paise is not null)
);
create index products_listing_idx on public.products (status, published_at desc);
create index products_category_idx on public.products (category_id) where status = 'published';
create index products_featured_idx on public.products (featured) where status = 'published';
create index products_search_idx on public.products
  using gin (to_tsvector('simple', name || ' ' || summary || ' ' || description));

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  alt text not null default '',
  color text not null default '',
  sort integer not null default 0
);
create index product_images_product_idx on public.product_images (product_id, sort);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique check (char_length(sku) between 1 and 64),
  size text not null default '' check (char_length(size) <= 40),
  color text not null default '' check (char_length(color) <= 40),
  color_hex text not null default '' check (color_hex = '' or color_hex ~ '^#[0-9a-fA-F]{6}$'),
  price_paise integer check (price_paise > 0),
  stock integer not null default 0 check (stock >= 0),
  low_stock_at integer not null default 2 check (low_stock_at >= 0),
  active boolean not null default true,
  sort integer not null default 0,
  unique (product_id, size, color)
);
create index product_variants_product_idx on public.product_variants (product_id, sort);

create table public.collection_products (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  sort integer not null default 0,
  primary key (collection_id, product_id)
);
create index collection_products_product_idx on public.collection_products (product_id);

-- Bag and wishlist -------------------------------------------------------------

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references neon_auth."user" (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.cart_items (
  cart_id uuid not null references public.carts (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 10),
  added_at timestamptz not null default now(),
  primary key (cart_id, variant_id)
);
create index cart_items_variant_idx on public.cart_items (variant_id);

create table public.wishlist_items (
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlist_items_product_idx on public.wishlist_items (product_id);

-- Delivery ---------------------------------------------------------------------

create table public.shipping_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  fee_paise integer not null default 0 check (fee_paise >= 0),
  free_over_paise integer check (free_over_paise > 0),
  min_days integer check (min_days >= 0),
  max_days integer check (max_days >= min_days),
  is_pickup boolean not null default false,
  sort integer not null default 0,
  active boolean not null default false
);

-- Orders -----------------------------------------------------------------------

create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('SRT-' || nextval('public.order_number_seq')),
  user_id uuid references neon_auth."user" (id) on delete set null,
  idempotency_key uuid not null unique,
  -- Lets a guest open their own order from the confirmation page or email.
  access_token uuid not null unique default gen_random_uuid(),
  email text not null,
  phone text not null,
  status public.order_status not null default 'awaiting_payment',
  payment_status public.payment_status not null default 'unpaid',
  payment_method public.payment_method not null,
  currency text not null default 'INR',
  subtotal_paise integer not null check (subtotal_paise >= 0),
  shipping_paise integer not null check (shipping_paise >= 0),
  tax_paise integer not null default 0 check (tax_paise >= 0),
  tax_inclusive boolean not null default true,
  total_paise integer not null check (total_paise > 0),
  refunded_paise integer not null default 0 check (refunded_paise >= 0 and refunded_paise <= total_paise),
  shipping_method text not null,
  is_pickup boolean not null default false,
  shipping_address jsonb,
  customer_name text not null,
  customer_note text not null default '' check (char_length(customer_note) <= 500),
  courier text not null default '',
  tracking_number text not null default '',
  tracking_url text not null default '' check (tracking_url = '' or tracking_url ~ '^https://'),
  estimated_delivery date,
  stock_held boolean not null default true,
  needs_attention text not null default '',
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_email_idx on public.orders (lower(email));
create index orders_expiry_idx on public.orders (expires_at) where status = 'awaiting_payment';

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  name text not null,
  sku text not null,
  size text not null default '',
  color text not null default '',
  image text,
  unit_price_paise integer not null check (unit_price_paise > 0),
  quantity integer not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null,
  message text not null,
  customer_visible boolean not null default true,
  actor_id uuid references neon_auth."user" (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);
create index order_events_actor_idx on public.order_events (actor_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  provider text not null,
  provider_order_id text not null,
  provider_payment_id text,
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'created' check (status in ('created', 'paid', 'failed')),
  failure_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id),
  unique (provider, provider_payment_id)
);
create index payments_order_idx on public.payments (order_id);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  provider_refund_id text unique,
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'requested' check (status in ('requested', 'pending', 'processed', 'failed')),
  reason text not null default '',
  created_by uuid references neon_auth."user" (id) on delete set null,
  created_at timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds (payment_id);
create index refunds_created_by_idx on public.refunds (created_by);

-- Webhook deliveries already handled, so a retry has no second effect.
create table public.webhook_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

-- Customer voice -----------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 10 and 2000),
  status public.review_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_idx on public.reviews (product_id) where status = 'approved';
create index reviews_user_idx on public.reviews (user_id);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references neon_auth."user" (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 200),
  phone text not null default '' check (char_length(phone) <= 20),
  order_number text not null default '' check (char_length(order_number) <= 40),
  message text not null check (char_length(message) between 10 and 4000),
  status public.request_status not null default 'open',
  staff_note text not null default '',
  created_at timestamptz not null default now()
);
create index support_requests_status_idx on public.support_requests (status, created_at desc);
create index support_requests_user_idx on public.support_requests (user_id);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 200),
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index newsletter_email_idx on public.newsletter_subscribers (lower(email));

-- Content the owner controls -------------------------------------------------------

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement in ('hero', 'feature', 'promo', 'lookbook')),
  title text not null default '',
  body text not null default '',
  image text,
  image_alt text not null default '',
  link_label text not null default '',
  link_url text not null default '',
  sort integer not null default 0,
  active boolean not null default true
);
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  quote text not null,
  source text not null default '',
  rating smallint check (rating between 1 and 5),
  sort integer not null default 0,
  active boolean not null default true
);
create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort integer not null default 0,
  active boolean not null default true
);
create table public.nav_links (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement in ('header', 'footer')),
  label text not null,
  url text not null check (url ~ '^(/|https://)'),
  sort integer not null default 0,
  active boolean not null default true
);
create table public.pages (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  body text not null default '',
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Operations ---------------------------------------------------------------------

create table public.email_log (
  id bigint generated always as identity primary key,
  recipient text not null,
  template text not null,
  order_id uuid references public.orders (id) on delete cascade,
  status text not null check (status in ('sent', 'failed', 'not_configured')),
  error text not null default '',
  created_at timestamptz not null default now()
);
create index email_log_order_idx on public.email_log (order_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references neon_auth."user" (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id);

create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

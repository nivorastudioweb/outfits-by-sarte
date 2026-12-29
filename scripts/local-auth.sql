-- LOCAL DEVELOPMENT ONLY. The few Neon Auth tables the store relies on, with the same names and types.
-- Never run this against a Neon project: Neon Auth creates and owns them there.
create schema neon_auth;
create table neon_auth."user" (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null unique, "emailVerified" boolean not null,
  image text, "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(), role text, banned boolean);
create table neon_auth.account (
  id uuid primary key default gen_random_uuid(), "userId" uuid not null references neon_auth."user" on delete cascade, password text);
create table neon_auth.session (
  id uuid primary key default gen_random_uuid(), token text not null unique, "userId" uuid not null references neon_auth."user" on delete cascade, "expiresAt" timestamptz not null, "ipAddress" text);
create table neon_auth.verification (
  id uuid primary key default gen_random_uuid(), identifier text not null, value text not null, "expiresAt" timestamptz not null, tries integer not null default 0);

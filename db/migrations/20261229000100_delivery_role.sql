-- A delivery person sits below support: they see only the parcels given to them, and nothing else in the admin panel.
-- On its own, because Postgres cannot use a new enum value in the transaction that adds it.
alter type public.staff_role add value if not exists 'delivery' before 'support';

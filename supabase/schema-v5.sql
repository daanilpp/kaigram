-- Qrew — migración v5: permisos para el servidor de push (service_role).
grant select, delete on public.push_subscriptions to service_role;
grant select on public.profiles to service_role;

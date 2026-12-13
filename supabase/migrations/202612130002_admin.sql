create schema maygo_private;
revoke all on schema maygo_private from public,anon,authenticated;
create table maygo_private.managers(id uuid primary key references auth.users on delete cascade, alias text);
-- Assign the verified administrator IDs in a separate private transaction.
create function maygo_private.manager() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from maygo_private.managers where id=(select auth.uid()))
$$;
revoke all on function maygo_private.manager() from public,anon;
grant usage on schema maygo_private to authenticated;
grant execute on function maygo_private.manager() to authenticated;
revoke all on maygo_private.managers from public,anon,authenticated;
create table public.products(
 id integer generated always as identity (start with 8) primary key,
 name text not null check(length(trim(name)) between 1 and 100),
 icon text not null check(icon in ('netflix','spotify','openai','canva','youtube','duolingo','grammarly','notion')),
 category integer not null check(category between 1 and 4),
 price integer not null check(price between 1 and 2000000000),
 months integer not null check(months between 1 and 120),
 active boolean not null default true
);
insert into public.products(id,name,icon,category,price,months) overriding system value values
(0,'Netflix Premium','netflix',1,79000,1),(1,'Spotify Premium','spotify',1,39000,1),(2,'ChatGPT Plus','openai',2,499000,1),(3,'Canva Pro','canva',3,159000,12),(4,'YouTube Premium','youtube',1,69000,1),(5,'Duolingo Super','duolingo',4,299000,12),(6,'Grammarly Pro','grammarly',4,199000,1),(7,'Notion Plus','notion',2,249000,1);
alter table public.products enable row level security;
revoke all on public.products from public,anon,authenticated;
grant select on public.products to anon,authenticated;
grant insert(name,icon,category,price,months,active),update(name,icon,category,price,months,active) on public.products to authenticated;
create policy listing on public.products for select to anon using(active);
create policy member_listing on public.products for select to authenticated using(active or (select maygo_private.manager()));
create policy create_product on public.products for insert to authenticated with check ((select maygo_private.manager()));
create policy update_product on public.products for update to authenticated using ((select maygo_private.manager())) with check ((select maygo_private.manager()));
alter table public.orders add column status text not null default 'pending' check(status in ('pending','reviewed','cancelled'));
revoke insert on public.orders from authenticated;
grant insert(user_id,items) on public.orders to authenticated;
create index maygo_order_time on public.orders(created_at desc,id);
create view maygo_private.people as
 select u.id,coalesce(nullif(trim(p.name),''),nullif(left(u.raw_user_meta_data->>'name',50),''),'Thành viên') as name,coalesce(m.alias,u.email) as email, u.created_at,u.email_confirmed_at is not null as confirmed,m.id is not null as admin
 from auth.users u left join public.profiles p on p.user_id=u.id left join maygo_private.managers m on m.id=u.id where u.deleted_at is null;
revoke all on maygo_private.people from public,anon,authenticated;
create function public.maygo_overview() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 return jsonb_build_object('users',(select count(*) from maygo_private.people),'products',(select count(*) from public.products),'active',(select count(*) from public.products where active),'orders',(select count(*) from public.orders),'pending',(select count(*) from public.orders where status='pending'),'recent',(select coalesce(jsonb_agg(t),'[]') from (select o.id,o.created_at,o.status,p.name from public.orders o join maygo_private.people p on o.user_id=p.id order by o.created_at desc,o.id limit 5)t));
end; $$;
revoke all on function public.maygo_overview() from public,anon,authenticated;
grant execute on function public.maygo_overview() to authenticated;
create function public.maygo_users(p_search text,p_offset integer) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 return (with matched as (select * from maygo_private.people where strpos(lower(concat_ws(' ',name,email,id)),lower(trim(coalesce(p_search,''))))>0)
select jsonb_build_object('total',(select count(*) from matched),'rows',(select coalesce(jsonb_agg(t),'[]') from (select m.*,(select count(*) from public.orders o where o.user_id=m.id) as orders from matched m order by created_at desc,id limit 20 offset greatest(0,p_offset))t)));
end; $$;
revoke all on function public.maygo_users(p_search text,p_offset integer) from public,anon,authenticated;
grant execute on function public.maygo_users(p_search text,p_offset integer) to authenticated;
create function public.maygo_orders(p_search text,p_status text,p_offset integer) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 return (with matched as (select o.id,o.user_id,p.name,o.status,o.created_at from public.orders o join maygo_private.people p on p.id=o.user_id where (p_status='' or o.status=p_status) and strpos(lower(concat_ws(' ',o.id,p.name,p.email,o.user_id,o.items->>'summary')),lower(trim(coalesce(p_search,''))))>0)
select jsonb_build_object('total',(select count(*) from matched),'rows',(select coalesce(jsonb_agg(t),'[]') from (select m.*,o.items from matched m join public.orders o on o.id=m.id order by m.created_at desc,m.id limit 20 offset greatest(0,p_offset))t)));
end; $$;
revoke all on function public.maygo_orders(p_search text,p_status text,p_offset integer) from public,anon,authenticated;
grant execute on function public.maygo_orders(p_search text,p_status text,p_offset integer) to authenticated;
create function public.maygo_order_status(p_id uuid,p_status text,p_previous text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 update public.orders set status=p_status where id=p_id and status=p_previous;
if not found then raise exception 'Order changed'; end if; return true;
end; $$;
revoke all on function public.maygo_order_status(p_id uuid,p_status text,p_previous text) from public,anon,authenticated;
grant execute on function public.maygo_order_status(p_id uuid,p_status text,p_previous text) to authenticated;
create function public.maygo_user_name(p_id uuid,p_name text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 if not exists(select from maygo_private.people where id=p_id and not admin) then raise exception 'Invalid customer'; end if;
insert into public.profiles(user_id,name) values(p_id,trim(p_name)) on conflict(user_id) do update set name=excluded.name;
return true;
end; $$;
revoke all on function public.maygo_user_name(p_id uuid,p_name text) from public,anon,authenticated;
grant execute on function public.maygo_user_name(p_id uuid,p_name text) to authenticated;


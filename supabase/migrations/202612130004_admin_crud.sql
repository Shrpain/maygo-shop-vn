-- Existing administrator allowlist remains the sole rule for CRUD.
create function public.maygo_admin_customer(p_id uuid, p_require_no_orders boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 return exists(select from maygo_private.people p where p.id=p_id and not p.admin)
  and (not coalesce(p_require_no_orders,false) or not exists(select from public.orders where user_id=p_id));
end;
$$;
revoke all on function public.maygo_admin_customer(uuid,boolean) from public,anon,authenticated;
grant execute on function public.maygo_admin_customer(uuid,boolean) to authenticated;

create function public.maygo_admin_product_delete(p_id integer) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 -- Existing carts store product IDs as JSON object keys. Order snapshots stay unchanged.
 update public.carts set items=items-p_id::text where jsonb_exists(items,p_id::text);
 delete from public.products where id=p_id;
 if not found then raise exception 'Product not found' using errcode='P0002'; end if;
 return true;
end;
$$;
revoke all on function public.maygo_admin_product_delete(integer) from public,anon,authenticated;
grant execute on function public.maygo_admin_product_delete(integer) to authenticated;

create function public.maygo_admin_order_write(p_id uuid, p_customer uuid, p_status text, p_summary text, p_previous text, p_previous_summary text)
returns uuid language plpgsql security definer set search_path='' as $$
declare out_id uuid;
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('pending','reviewed','cancelled') or nullif(trim(p_summary),'') is null or octet_length(trim(p_summary))>4000 then
   raise exception 'Invalid order' using errcode='22023';
 end if;
 if p_id is null then
   if not public.maygo_admin_customer(p_customer) then raise exception 'Invalid customer' using errcode='22023'; end if;
   insert into public.orders(user_id,status,items) values(p_customer,p_status,jsonb_build_object('summary',trim(p_summary))) returning id into out_id;
 else
   update public.orders set status=p_status,items=jsonb_set(items,'{summary}',to_jsonb(trim(p_summary)),true)
   where id=p_id and status=p_previous and coalesce(items->>'summary','')=p_previous_summary returning id into out_id;
   if out_id is null then raise exception 'Order changed' using errcode='40001'; end if;
 end if;
 return out_id;
end;
$$;
revoke all on function public.maygo_admin_order_write(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.maygo_admin_order_write(uuid,uuid,text,text,text,text) to authenticated;

create function public.maygo_admin_order_delete(p_id uuid, p_previous text, p_previous_summary text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 delete from public.orders where id=p_id and status=p_previous and coalesce(items->>'summary','')=p_previous_summary;
 if not found then raise exception 'Order changed' using errcode='40001'; end if;
 return true;
end;
$$;
revoke all on function public.maygo_admin_order_delete(uuid,text,text) from public,anon,authenticated;
grant execute on function public.maygo_admin_order_delete(uuid,text,text) to authenticated;

alter table public.products add column source_sku text unique, add column stock integer check(stock>=0);
alter table public.products drop constraint products_icon_check;
alter table public.products add constraint products_icon_check check(icon in ('netflix','spotify','openai','canva','youtube','duolingo','grammarly','notion','muse'));
alter table maygo_private.supplier_config add column sync_hash text,add column next_sync timestamptz,add column synced_at timestamptz;
create table maygo_private.source_prices(sku text primary key,amount integer not null, title text not null);
revoke all on maygo_private.source_prices from public,anon,authenticated;
create function public.maygo_sync(p_rows jsonb default null,p_revision integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg maygo_private.supplier_config; n int;
begin
 select * into cfg from maygo_private.supplier_config where singleton;
 if cfg.sync_hash is null or cfg.sync_hash is distinct from encode(sha256(convert_to(current_setting('request.headers',true)::json->>'x-maygo-sync','UTF8')),'hex') then
 raise exception 'Forbidden' using errcode='42501'; end if;
 if p_rows is null then
 update maygo_private.supplier_config set next_sync=now()+interval '2 minutes'
 where singleton and sealed is not null and (next_sync is null or next_sync<=now()) returning * into cfg;
 if not found then return '{"skip":true}'::jsonb; end if;
 return jsonb_build_object('sealed',cfg.sealed,'revision',cfg.revision);
 end if;
 perform 1 from maygo_private.supplier_config where singleton and revision=p_revision and sealed is not null for update;
 if not found then raise exception 'Configuration changed'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>5000 then raise exception 'Invalid catalog'; end if;
 update public.products p set stock=0 where source_sku is not null and not exists(select from jsonb_array_elements(p_rows) j where j->>'sku'=p.source_sku);
 insert into public.products as dest(source_sku,name,price,stock,icon,category,months,active)
 select sku,title,amount,qty,'muse',2,1,true from jsonb_to_recordset(p_rows) as x(sku text,title text,amount integer,qty integer)
 on conflict(source_sku) do update set stock=excluded.stock,
 price=case when dest.price=(select amount from maygo_private.source_prices where sku=dest.source_sku) then excluded.price else dest.price end,
 name=case when dest.name=(select title from maygo_private.source_prices where sku=dest.source_sku) then excluded.name else dest.name end;
 get diagnostics n=row_count;
 insert into maygo_private.source_prices select sku,amount,title from jsonb_to_recordset(p_rows) as x(sku text,title text,amount integer)
 on conflict(sku) do update set amount=excluded.amount,title=excluded.title;
 update maygo_private.supplier_config set next_sync=now()+interval '15 minutes',synced_at=now() where singleton;
 return jsonb_build_object('synced',n);
end; $$;
revoke all on function public.maygo_sync(jsonb,integer) from public;
grant execute on function public.maygo_sync(jsonb,integer) to anon;
create function maygo_private.reset_catalog() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.next_sync=null;
 if new.sealed is null then update public.products set stock=0 where source_sku is not null; end if;
 return new;
end; $$;
create trigger maygo_reset before update of sealed on maygo_private.supplier_config for each row execute function maygo_private.reset_catalog();

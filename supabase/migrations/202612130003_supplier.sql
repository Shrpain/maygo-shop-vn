create table maygo_private.supplier_config(
 singleton boolean primary key default true check(singleton),
 sealed text check (length(sealed) between 64 and 512),
 revision integer not null default 0,
 updated_at timestamptz,
 updated_by uuid
);
revoke all on maygo_private.supplier_config from public,anon,authenticated;
insert into maygo_private.supplier_config(singleton) values(true);
create function public.maygo_supplier_config(p_expected integer default null,p_sealed text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not maygo_private.manager() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_expected is not null then
  update maygo_private.supplier_config set sealed=p_sealed,revision=revision+1,updated_at=now(),updated_by=auth.uid() where singleton and revision=p_expected;
  if not found then raise exception 'Configuration changed' using errcode='PT409'; end if;
 end if;
 return (select jsonb_build_object('sealed',sealed,'revision',revision,'updated_at',updated_at) from maygo_private.supplier_config where singleton);
end; $$;
revoke all on function public.maygo_supplier_config(integer,text) from public,anon,authenticated;
grant execute on function public.maygo_supplier_config(integer,text) to authenticated;

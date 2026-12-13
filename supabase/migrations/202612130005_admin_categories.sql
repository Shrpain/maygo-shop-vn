create table public.categories(
 id integer generated always as identity (start with 5) primary key check(id>0),
 name text not null check(length(trim(name)) between 1 and 80),
 sort_order smallint not null default 50 check(sort_order between 0 and 999)
);
create unique index maygo_category_name_lower on public.categories(lower(trim(name)));
insert into public.categories(id,name,sort_order) overriding system value values
 (1,'Giải trí',10),(2,'Công việc',20),(3,'Thiết kế',30),(4,'Học tập',40);
alter table public.categories enable row level security;
revoke all on public.categories from public,anon,authenticated;
grant select on public.categories to anon,authenticated;
grant insert(name,sort_order),update(name,sort_order),delete on public.categories to authenticated;
create policy categories_listing on public.categories for select to anon,authenticated using(true);
create policy categories_insert_admin on public.categories for insert to authenticated with check ((select maygo_private.manager()));
create policy categories_update_admin on public.categories for update to authenticated using ((select maygo_private.manager())) with check ((select maygo_private.manager()));
create policy categories_delete_admin on public.categories for delete to authenticated using ((select maygo_private.manager()));
alter table public.products add constraint maygo_products_category_fk foreign key (category) references public.categories(id) on delete restrict;
alter table public.products drop constraint products_category_check;
create index maygo_products_category_fk_idx on public.products(category);

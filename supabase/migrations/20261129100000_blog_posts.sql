-- Apex Home Services -- admin-editable blog posts
--
-- The blog ships with built-in articles in the codebase. This table lets admins
-- edit those and add new ones without a deploy:
--
--   * a row whose slug matches a built-in article OVERRIDES it (delete the row to
--     restore the built-in version);
--   * a row with a new slug is a custom post.
--
-- `data` holds the article in the same JSON shape the site renders (title,
-- excerpt, SEO fields, tags, featured image, content blocks, FAQs, related
-- links). The application validates it with the publication rules before saving
-- and again before serving; the constraints below are the database's own last
-- line of defense and do not depend on the application.
--
-- Writes only happen through the two SECURITY DEFINER functions, which re-check
-- that the acting user is an active admin, so a leaked low-privilege key cannot
-- edit the blog. Reads are for the server role only (public pages are rendered
-- by the server); anon and authenticated have no access.
--
-- Additive; nothing existing is touched. Not applied to any hosted database by
-- this change. The code falls back to the built-in articles when this table is
-- missing or unreachable, so deploying code before this migration degrades to
-- "not editable", not to a broken blog.

begin;

create table if not exists public.blog_posts (
  slug text primary key,
  status text not null,
  published_at date,
  category text not null,
  data jsonb not null,
  updated_by uuid references public.admin_users(user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint blog_posts_slug_shape check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  constraint blog_posts_status_allowed check (status in ('draft', 'published')),
  constraint blog_posts_category_length check (char_length(category) between 1 and 60),
  constraint blog_posts_published_has_date check (status = 'draft' or published_at is not null),
  constraint blog_posts_data_shape check (
    jsonb_typeof(data) = 'object'
    and jsonb_typeof(data -> 'content') = 'array'
    and octet_length(data::text) <= 400000
  )
);

comment on table public.blog_posts is
  'Admin edits of built-in blog articles (same slug) and custom posts (new slug). data = article JSON; validated by the application before saving and serving.';

create index if not exists blog_posts_status_published_idx on public.blog_posts (status, published_at desc);

alter table public.blog_posts enable row level security;
revoke all on public.blog_posts from public, anon, authenticated;
grant usage on schema public to service_role;
grant select on public.blog_posts to service_role;

-- Create or update one post. p_create_only makes a name clash an error instead
-- of an overwrite (used by "New post").
create or replace function public.admin_save_blog_post(
  p_admin_user_id uuid,
  p_slug text,
  p_status text,
  p_published_at date,
  p_category text,
  p_data jsonb,
  p_create_only boolean default false
)
returns public.blog_posts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_active boolean;
  v_row public.blog_posts;
begin
  select is_active into v_admin_active from public.admin_users where user_id = p_admin_user_id;
  if v_admin_active is not true then
    raise exception 'not an active admin: %', p_admin_user_id using errcode = '42501';
  end if;

  if p_create_only and exists (select 1 from public.blog_posts where slug = p_slug) then
    raise exception 'blog post already exists: %', p_slug using errcode = '23505';
  end if;

  insert into public.blog_posts (slug, status, published_at, category, data, updated_by)
  values (p_slug, p_status, p_published_at, p_category, p_data, p_admin_user_id)
  on conflict (slug) do update
    set status = excluded.status,
        published_at = excluded.published_at,
        category = excluded.category,
        data = excluded.data,
        updated_by = excluded.updated_by,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Delete a post (for a built-in article this restores the built-in version).
create or replace function public.admin_delete_blog_post(p_admin_user_id uuid, p_slug text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_active boolean;
  v_deleted integer;
begin
  select is_active into v_admin_active from public.admin_users where user_id = p_admin_user_id;
  if v_admin_active is not true then
    raise exception 'not an active admin: %', p_admin_user_id using errcode = '42501';
  end if;

  delete from public.blog_posts where slug = p_slug;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.admin_save_blog_post(uuid, text, text, date, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.admin_delete_blog_post(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_save_blog_post(uuid, text, text, date, text, jsonb, boolean) to service_role;
grant execute on function public.admin_delete_blog_post(uuid, text) to service_role;

commit;

create table public.personal_documents (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 created_at timestamptz not null default now(), file_path text not null, file_name text not null,
 mime_type text not null, file_hash text not null,
 sender text not null default '', summary text not null default '', amount numeric(12,2), currency text not null default 'EUR',
 due_date date, reference text not null default '', iban text not null default '',
 status text not null default 'review' check(status in ('review','payable','paid','archive')),
 reviewed_at timestamptz, paid_at timestamptz,
 constraint personal_amount check(amount is null or amount>=0),
 constraint personal_review check(status='review' or reviewed_at is not null),
 constraint personal_payable check(status not in ('payable','paid') or amount>0),
 constraint personal_currency check(currency ~ '^[A-Z]{3}$'),
 constraint personal_path check(split_part(file_path,'/',1)=user_id::text),
 unique(user_id,file_hash)
);
alter table public.personal_documents enable row level security;
grant select,insert,update on public.personal_documents to authenticated;
revoke all on public.personal_documents from anon;
create policy personal_select on public.personal_documents for select to authenticated using((select auth.uid())=user_id);
create policy personal_insert on public.personal_documents for insert to authenticated with check((select auth.uid())=user_id);
create policy personal_update on public.personal_documents for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create index personal_owner on public.personal_documents(user_id,created_at desc);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('personal-documents','personal-documents',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy personal_files_read on storage.objects for select to authenticated using(bucket_id='personal-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy personal_files_insert on storage.objects for insert to authenticated with check(bucket_id='personal-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);

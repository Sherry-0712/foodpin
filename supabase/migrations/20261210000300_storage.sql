-- ═══════════════════════════════════════════════════════════════════
-- FoodPin Storage
--
-- 兩個「私有」bucket（public = false），讀取一律需要登入並通過 RLS，
-- 前端以 signed URL 顯示圖片；猜到路徑也無法讀取。
--
-- workspace-media：Workspace 內的圖片，路徑第一層必須是 workspace_id
--   <workspace_id>/cover/<file>                  空間封面（擁有者）
--   <workspace_id>/restaurants/<file>            餐廳封面（成員）
--   <workspace_id>/visits/<user_id>/<file>       用餐照片（只有本人）
--
-- avatars：使用者頭像
--   <user_id>/<file>
--
-- 檔案大小上限 5 MB，只接受 JPEG / PNG / WebP（前端上傳前會先壓縮）。
-- ═══════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('workspace-media', 'workspace-media', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', false, 2097152,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- 判斷目前使用者能否「寫入」workspace-media 的某個路徑
create or replace function private.can_write_workspace_media(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := storage.foldername(p_name);
  v_workspace_id uuid := private.try_uuid(v_parts[1]);
  v_section text := v_parts[2];
begin
  if v_workspace_id is null or (select auth.uid()) is null then
    return false;
  end if;

  return case v_section
    when 'cover' then
      array_length(v_parts, 1) = 2
      and private.has_workspace_role(v_workspace_id, array['owner'])
    when 'restaurants' then
      array_length(v_parts, 1) = 2
      and private.is_workspace_member(v_workspace_id)
    when 'visits' then
      array_length(v_parts, 1) = 3
      and v_parts[3] = (select auth.uid())::text
      and private.is_workspace_member(v_workspace_id)
    else false
  end;
end;
$$;

revoke execute on function private.can_write_workspace_media(text) from public;
grant execute on function private.can_write_workspace_media(text) to authenticated;

-- workspace-media ───────────────────────────────────────────────────
create policy "workspace-media: 成員可讀取"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'workspace-media'
    and private.is_workspace_member(private.try_uuid((storage.foldername(name))[1]))
  );

create policy "workspace-media: 依路徑規則上傳"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'workspace-media'
    and private.can_write_workspace_media(name)
  );

-- 更換：上傳者本人，且仍符合路徑規則
create policy "workspace-media: 上傳者可更換"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'workspace-media'
    and owner_id = (select auth.uid())::text
  )
  with check (
    bucket_id = 'workspace-media'
    and private.can_write_workspace_media(name)
  );

-- 刪除：上傳者本人；或擁有者／管理員清理空間封面與餐廳照片（不含他人的用餐照片）
create policy "workspace-media: 上傳者或管理者可刪除"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'workspace-media'
    and (
      owner_id = (select auth.uid())::text
      or (
        (storage.foldername(name))[2] in ('cover', 'restaurants')
        and private.has_workspace_role(
          private.try_uuid((storage.foldername(name))[1]),
          array['owner', 'admin']
        )
      )
    )
  );

-- avatars ───────────────────────────────────────────────────────────
create policy "avatars: 自己與同空間成員可讀取"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.shares_workspace_with(private.try_uuid((storage.foldername(name))[1]))
    )
  );

create policy "avatars: 只能上傳到自己的資料夾"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

create policy "avatars: 只能更換自己的頭像"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and owner_id = (select auth.uid())::text)
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: 只能刪除自己的頭像"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and owner_id = (select auth.uid())::text);

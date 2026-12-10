-- 本機測試用的斷言工具（只存在測試資料庫）
create schema if not exists tests;
create table if not exists tests.results (
  id serial primary key,
  ok boolean not null,
  description text not null
);

grant usage on schema tests to anon, authenticated;

-- 記錄結果（以 postgres 身份寫入，測試中的角色不需要表權限）
create or replace function tests.record(p_ok boolean, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into tests.results (ok, description) values (coalesce(p_ok, false), p_description);
  raise notice '% %', case when coalesce(p_ok, false) then '✓' else '✗' end, p_description;
end;
$$;

-- 切換為指定測試使用者（模擬 Supabase 以 JWT 設定身份）
create or replace function tests.login_as(p_email text)
returns void language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then raise exception 'test user % not found', p_email; end if;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.login_anon()
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

-- 以下函式以「呼叫者」身份執行，才會受到 RLS 限制
create or replace function tests.is(p_got anyelement, p_expected anyelement, p_description text)
returns void language plpgsql as $$
begin
  perform tests.record(
    p_got is not distinct from p_expected,
    p_description || case when p_got is distinct from p_expected
      then format('（預期 %s，實際 %s）', p_expected, p_got) else '' end
  );
end;
$$;

-- 預期 SQL 會失敗；可指定 SQLSTATE 與錯誤訊息關鍵字
create or replace function tests.throws(
  p_sql text, p_description text, p_errcode text default null, p_message text default null
)
returns void language plpgsql as $$
begin
  execute p_sql;
  perform tests.record(false, p_description || '（預期失敗但成功執行）');
exception when others then
  perform tests.record(
    (p_errcode is null or sqlstate = p_errcode)
      and (p_message is null or sqlerrm like '%' || p_message || '%'),
    p_description || case
      when (p_errcode is not null and sqlstate <> p_errcode)
        or (p_message is not null and sqlerrm not like '%' || p_message || '%')
      then format('（錯誤不符：%s %s）', sqlstate, sqlerrm) else '' end
  );
end;
$$;

-- 預期 SQL 成功執行
create or replace function tests.lives(p_sql text, p_description text)
returns void language plpgsql as $$
begin
  execute p_sql;
  perform tests.record(true, p_description);
exception when others then
  perform tests.record(false, p_description || format('（錯誤：%s %s）', sqlstate, sqlerrm));
end;
$$;

-- 執行 SQL 並回傳影響列數（RLS 擋下的 UPDATE/DELETE 會是 0 列而不是錯誤）
create or replace function tests.affected(p_sql text)
returns integer language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

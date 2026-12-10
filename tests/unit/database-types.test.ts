/**
 * 型別層級測試：確認 Database 型別能讓 supabase-js 正確推斷查詢結果。
 * 這個檔案只需要通過 tsc；執行時不會連線資料庫。
 */
import { createClient } from "@supabase/supabase-js";
import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database, Tables } from "@/types/database";

const supabase = createClient<Database>("http://localhost", "test-key");

describe("Database 型別", () => {
  it("可推斷 select 與關聯查詢的型別", () => {
    const query = () =>
      supabase
        .from("restaurants")
        .select("id, name, status, latitude, created_by_profile:profiles!restaurants_created_by_fkey(display_name)")
        .eq("workspace_id", "x");

    type Row = NonNullable<Awaited<ReturnType<typeof query>>["data"]>[number];
    expectTypeOf<Row["name"]>().toEqualTypeOf<string>();
    expectTypeOf<Row["latitude"]>().toEqualTypeOf<number | null>();
    expectTypeOf<NonNullable<Row["created_by_profile"]>["display_name"]>().toEqualTypeOf<string>();
    expect(typeof query).toBe("function");
  });

  it("RPC 參數與回傳型別", () => {
    const call = () => supabase.rpc("accept_invitation", { p_code: "ABC" });
    type Result = NonNullable<Awaited<ReturnType<typeof call>>["data"]>;
    expectTypeOf<Result[number]["status"]>().toEqualTypeOf<string>();
    expect(typeof call).toBe("function");
  });

  it("Tables helper", () => {
    expectTypeOf<Tables<"restaurant_visits">["rating"]>().toEqualTypeOf<number | null>();
  });
});

"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Crosshair, Link2, MapPin, RotateCw } from "lucide-react";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";

import { FieldError, FormMessage } from "@/components/forms/form-message";
import { ImageUploadField } from "@/components/forms/image-upload-field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  checkRestaurantDuplicates,
  createRestaurant,
  updateRestaurant,
  type RestaurantActionState,
} from "@/lib/actions/restaurants";
import { ALL_CITIES, DISTRICTS } from "@/lib/constants/regions";
import {
  CUISINE_SUGGESTIONS,
  MRT_LINE_SUGGESTIONS,
  RESTAURANT_STATUS_META,
  RESTAURANT_STATUSES,
} from "@/lib/constants/restaurant";
import type { DuplicateCandidate, RestaurantDetail, TagRef } from "@/lib/data/restaurants";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { parseSourceUrl, SOURCE_KIND_LABEL } from "@/lib/source-links";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { extractCoordsFromGoogleMapsUrl } from "@/lib/validation/restaurant";

import { DuplicateNotice } from "./duplicate-notice";

const STEPS = ["影片連結", "餐廳名稱", "詳細資訊", "確認儲存"] as const;

/** 各欄位所在的步驟（伺服器回傳錯誤時跳到對應步驟） */
const FIELD_STEP: Record<string, number> = { sourceUrl: 0, name: 1, coverImagePath: 1 };

function Field({
  label,
  htmlFor,
  errors,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  errors?: string[];
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {errors?.length ? <FieldError errors={errors} /> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function RestaurantForm({
  workspaceId,
  tags,
  restaurant,
  coverUrl,
}: {
  workspaceId: string;
  tags: TagRef[];
  /** 有值時為編輯模式 */
  restaurant?: RestaurantDetail;
  coverUrl?: string | null;
}) {
  const isEdit = Boolean(restaurant);
  const [state, formAction] = useActionState<RestaurantActionState, FormData>(
    isEdit ? updateRestaurant : createRestaurant,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [checking, startChecking] = useTransition();
  const [liveDuplicates, setLiveDuplicates] = useState<DuplicateCandidate[]>([]);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  // 受控欄位（需要連動或在確認頁顯示）
  const [sourceUrl, setSourceUrl] = useState(restaurant?.sourceUrl ?? "");
  const [name, setName] = useState(restaurant?.name ?? "");
  const [city, setCity] = useState(restaurant?.city ?? "");
  const [district, setDistrict] = useState(restaurant?.district ?? "");
  const [lat, setLat] = useState(restaurant?.latitude?.toString() ?? "");
  const [lng, setLng] = useState(restaurant?.longitude?.toString() ?? "");
  const [mapsUrl, setMapsUrl] = useState(restaurant?.googleMapsUrl ?? "");
  const [status, setStatus] = useState<string>(restaurant?.status ?? "want_to_visit");
  const [selectedTags, setSelectedTags] = useState<string[]>(restaurant?.tags.map((t) => t.id) ?? []);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const fe = state?.fieldErrors;
  const districtOptions = DISTRICTS[city];
  const duplicates = state?.duplicates?.length ? state.duplicates : liveDuplicates;

  // 伺服器回傳欄位錯誤時，跳到第一個有錯誤的步驟
  const [lastStateAt, setLastStateAt] = useState<number | undefined>();
  if (state?.at && state.at !== lastStateAt) {
    setLastStateAt(state.at);
    if (!isEdit && state.fieldErrors) {
      const steps = Object.keys(state.fieldErrors).map((k) => FIELD_STEP[k] ?? 2);
      if (steps.length) setStep(Math.min(...steps));
    } else if (!isEdit && state.duplicates?.length) {
      setStep(state.duplicates.some((d) => d.reason === "source") ? 0 : 1);
    }
  }

  const sourceParsed = useMemo(() => (sourceUrl.trim() ? parseSourceUrl(sourceUrl) : null), [sourceUrl]);

  function runDuplicateCheck(next: () => void, input: { sourceUrl?: string; name?: string }) {
    startChecking(async () => {
      try {
        const found = await checkRestaurantDuplicates({
          workspaceId,
          ...input,
          district: district || undefined,
          excludeId: restaurant?.id,
        });
        setLiveDuplicates(found);
        const blocking = found.some((d) => d.reason === "source");
        if (!blocking && (found.length === 0 || confirmDuplicate)) next();
      } catch {
        // 網路錯誤時不阻擋，儲存時伺服器會再檢查一次
        next();
      }
    });
  }

  function goNext() {
    setStepError(null);
    if (step === 0) {
      if (sourceUrl.trim() && !sourceParsed) {
        setStepError("請貼上 IG Reels、IG 貼文或 YouTube Shorts 的連結，或按「略過」");
        return;
      }
      if (sourceParsed) return runDuplicateCheck(() => setStep(1), { sourceUrl: sourceParsed.url });
      return setStep(1);
    }
    if (step === 1) {
      if (!name.trim()) {
        setStepError("請輸入餐廳名稱");
        return;
      }
      return runDuplicateCheck(() => setStep(2), { name });
    }
    if (step === 2) {
      if ((lat.trim() === "") !== (lng.trim() === "")) {
        setStepError("經度和緯度需要同時填寫");
        return;
      }
      setStep(3);
    }
  }

  function fillCurrentLocation() {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage("這個瀏覽器不支援定位");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
        setGeoMessage("已填入目前位置（請確認你人在餐廳）");
      },
      () => {
        setLocating(false);
        setGeoMessage("無法取得位置，請確認已允許定位權限");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function onMapsUrlChange(value: string) {
    setMapsUrl(value);
    const coords = extractCoordsFromGoogleMapsUrl(value);
    if (coords && !lat && !lng) {
      setLat(String(coords.lat));
      setLng(String(coords.lng));
      setGeoMessage("已從 Google Maps 網址取得座標");
    }
  }

  const show = (i: number) => isEdit || step === i;
  const cancelHref = restaurant
    ? `${routes.restaurants(workspaceId)}/${restaurant.id}`
    : routes.restaurants(workspaceId);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-6"
      noValidate
      onKeyDown={(e) => {
        // 新增模式：在前面步驟按 Enter 時改為「下一步」，避免提早送出
        const target = e.target as HTMLElement;
        if (!isEdit && step < 3 && e.key === "Enter" && target.tagName === "INPUT") {
          e.preventDefault();
          goNext();
        }
      }}
    >
      <input type="hidden" name="workspaceId" value={workspaceId} />
      {restaurant ? (
        <>
          <input type="hidden" name="restaurantId" value={restaurant.id} />
          <input type="hidden" name="updatedAt" value={restaurant.updatedAt} />
        </>
      ) : null}
      <input type="hidden" name="confirmDuplicate" value={confirmDuplicate ? "1" : ""} />

      {!isEdit ? (
        <ol className="grid grid-cols-4 gap-2" aria-label="新增步驟">
          {STEPS.map((label, i) => (
            <li key={label} className="space-y-2" aria-current={i === step ? "step" : undefined}>
              <div className={cn("h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
              <p className={cn("text-[11px] sm:text-xs", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>
                {i + 1}. {label}
              </p>
            </li>
          ))}
        </ol>
      ) : null}

      <FormMessage state={state?.duplicates?.length ? null : state} />
      {state?.conflict ? (
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
          <RotateCw />
          重新載入最新資料
        </Button>
      ) : null}

      {duplicates.length ? (
        <DuplicateNotice workspaceId={workspaceId} duplicates={duplicates}>
          {!duplicates.some((d) => d.reason === "source") ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmDuplicate}
                onChange={(e) => setConfirmDuplicate(e.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
              不是同一間，仍要新增
            </label>
          ) : null}
        </DuplicateNotice>
      ) : null}

      {/* Step 1：影片／貼文連結 */}
      <section className={cn("space-y-4", !show(0) && "hidden")}>
        {!isEdit ? (
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">貼上影片或貼文連結</h2>
            <p className="text-sm text-muted-foreground">支援 IG Reels、IG 貼文、YouTube Shorts。只會儲存連結，不會擷取影片內容；沒有的話可以略過。</p>
          </div>
        ) : null}
        <Field label="影片／貼文連結" htmlFor="sourceUrl" errors={fe?.sourceUrl}>
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="sourceUrl"
              name="sourceUrl"
              inputMode="url"
              autoComplete="off"
              placeholder="貼上 IG 或 YouTube Shorts 的分享連結"
              value={sourceUrl}
              onChange={(e) => {
                setSourceUrl(e.target.value);
                setLiveDuplicates([]);
              }}
              className="pl-9"
              aria-invalid={Boolean(fe?.sourceUrl) || (Boolean(sourceUrl.trim()) && !sourceParsed) || undefined}
            />
          </div>
        </Field>
        {sourceUrl.trim() && !sourceParsed ? (
          <p className="text-xs text-destructive">目前支援 IG Reels、IG 貼文與 YouTube Shorts 的連結</p>
        ) : sourceParsed ? (
          <p className="text-xs text-[#3f6b5f]">✓ 已辨識為 {SOURCE_KIND_LABEL[sourceParsed.kind]}</p>
        ) : null}
      </section>

      {/* Step 2：名稱與照片 */}
      <section className={cn("space-y-4", !show(1) && "hidden")}>
        {!isEdit ? (
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">這間餐廳叫什麼？</h2>
            <p className="text-sm text-muted-foreground">可以順便上傳一張照片，例如影片的截圖。</p>
          </div>
        ) : null}
        <Field label="餐廳名稱（必填）" htmlFor="name" errors={fe?.name}>
          <Input
            id="name"
            name="name"
            maxLength={100}
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setLiveDuplicates((d) => d.filter((x) => x.reason === "source"));
              setConfirmDuplicate(false);
            }}
            aria-invalid={Boolean(fe?.name) || undefined}
          />
        </Field>
        <div className="space-y-2">
          <Label>餐廳照片</Label>
          <ImageUploadField
            name="coverImagePath"
            bucket={STORAGE_BUCKETS.media}
            prefix={storagePaths.restaurantCover(workspaceId)}
            initialPath={restaurant?.coverImagePath}
            initialUrl={coverUrl}
            label="餐廳照片"
          />
          <FieldError errors={fe?.coverImagePath} />
        </div>
      </section>

      {/* Step 3：詳細資訊 */}
      <section className={cn("space-y-6", !show(2) && "hidden")}>
        {!isEdit ? (
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">補充資訊</h2>
            <p className="text-sm text-muted-foreground">都是選填，之後也可以再編輯。</p>
          </div>
        ) : null}

        <fieldset className="space-y-4">
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <MapPin className="size-4" /> 位置
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="縣市" htmlFor="city" errors={fe?.city}>
              <NativeSelect
                id="city"
                name="city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setDistrict("");
                }}
              >
                <option value="">未選擇</option>
                {ALL_CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                {city && !(ALL_CITIES as readonly string[]).includes(city) ? <option value={city}>{city}</option> : null}
              </NativeSelect>
            </Field>
            <Field label="行政區" htmlFor="district" errors={fe?.district}>
              {districtOptions ? (
                <NativeSelect id="district" name="district" value={district} onChange={(e) => setDistrict(e.target.value)}>
                  <option value="">未選擇</option>
                  {districtOptions.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                  {district && !districtOptions.includes(district) ? <option value={district}>{district}</option> : null}
                </NativeSelect>
              ) : (
                <Input
                  id="district"
                  name="district"
                  maxLength={20}
                  placeholder={city ? "例如：東區" : "請先選擇縣市"}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="地址" htmlFor="address" errors={fe?.address}>
            <Input id="address" name="address" maxLength={200} defaultValue={restaurant?.address ?? ""} autoComplete="off" />
          </Field>
          <Field
            label="Google Maps 網址"
            htmlFor="googleMapsUrl"
            errors={fe?.googleMapsUrl}
            hint="貼上 Google Maps 分享連結，會盡量自動帶入座標（短網址無法解析）"
          >
            <Input
              id="googleMapsUrl"
              name="googleMapsUrl"
              inputMode="url"
              maxLength={1000}
              value={mapsUrl}
              onChange={(e) => onMapsUrlChange(e.target.value)}
              placeholder="https://www.google.com/maps/..."
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="緯度" htmlFor="latitude" errors={fe?.latitude}>
              <Input id="latitude" name="latitude" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="25.0330" />
            </Field>
            <Field label="經度" htmlFor="longitude" errors={fe?.longitude}>
              <Input id="longitude" name="longitude" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="121.5654" />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="sm" onClick={fillCurrentLocation} disabled={locating}>
              <Crosshair />
              {locating ? "定位中…" : "使用目前位置"}
            </Button>
            {lat || lng ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setLat(""); setLng(""); setGeoMessage(null); }}>
                清除座標
              </Button>
            ) : null}
            {geoMessage ? <span className="text-xs text-muted-foreground">{geoMessage}</span> : null}
          </div>
          <p className="text-xs text-muted-foreground">有座標的餐廳才會出現在美食地圖上；沒有座標也可以先收藏，之後再補。</p>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold">交通</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="最近捷運站" htmlFor="nearestMrtStation" errors={fe?.nearestMrtStation}>
              <Input id="nearestMrtStation" name="nearestMrtStation" maxLength={50} defaultValue={restaurant?.nearestMrtStation ?? ""} placeholder="例如：大安" />
            </Field>
            <Field label="捷運路線" htmlFor="mrtLine" errors={fe?.mrtLine}>
              <Input id="mrtLine" name="mrtLine" list="mrt-lines" maxLength={50} defaultValue={restaurant?.mrtLine ?? ""} />
              <datalist id="mrt-lines">
                {MRT_LINE_SUGGESTIONS.map((l) => <option key={l} value={l} />)}
              </datalist>
            </Field>
            <Field label="步行（分鐘）" htmlFor="walkingMinutes" errors={fe?.walkingMinutes}>
              <Input id="walkingMinutes" name="walkingMinutes" type="number" inputMode="numeric" min={0} max={180} defaultValue={restaurant?.walkingMinutes ?? ""} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold">餐廳資訊</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="餐廳類型" htmlFor="cuisineType" errors={fe?.cuisineType}>
              <Input id="cuisineType" name="cuisineType" list="cuisines" maxLength={50} defaultValue={restaurant?.cuisineType ?? ""} placeholder="例如：拉麵" />
              <datalist id="cuisines">
                {CUISINE_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </Field>
            <Field label="預算下限（元）" htmlFor="budgetMin" errors={fe?.budgetMin}>
              <Input id="budgetMin" name="budgetMin" type="number" inputMode="numeric" min={0} defaultValue={restaurant?.budgetMin ?? ""} />
            </Field>
            <Field label="預算上限（元）" htmlFor="budgetMax" errors={fe?.budgetMax}>
              <Input id="budgetMax" name="budgetMax" type="number" inputMode="numeric" min={0} defaultValue={restaurant?.budgetMax ?? ""} />
            </Field>
          </div>
          <Field label="收藏狀態" htmlFor="status" errors={fe?.status}>
            <NativeSelect id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {RESTAURANT_STATUSES.map((s) => (
                <option key={s} value={s}>{RESTAURANT_STATUS_META[s].label}</option>
              ))}
            </NativeSelect>
          </Field>
          <div className="space-y-2">
            <Label>標籤</Label>
            {tags.length ? (
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => {
                  const on = selectedTags.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={cn(
                        "cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        on ? "border-transparent text-white" : "bg-card hover:bg-accent",
                      )}
                      style={on ? { backgroundColor: t.color } : undefined}
                    >
                      <input
                        type="checkbox"
                        name="tagIds"
                        value={t.id}
                        checked={on}
                        onChange={(e) =>
                          setSelectedTags((cur) => (e.target.checked ? [...cur, t.id] : cur.filter((x) => x !== t.id)))
                        }
                        className="sr-only"
                      />
                      {t.name}
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">這個空間還沒有標籤，擁有者或管理員可以在「設定」新增。</p>
            )}
            <FieldError errors={fe?.tagIds} />
          </div>
          <Field label="介紹" htmlFor="description" errors={fe?.description} hint="例如招牌菜、營業時間、要不要訂位">
            <Textarea id="description" name="description" maxLength={2000} rows={3} defaultValue={restaurant?.description ?? ""} />
          </Field>
          <Field label="共同備註" htmlFor="sharedNotes" errors={fe?.sharedNotes} hint="所有成員都看得到、都可以編輯；個人心得請寫在用餐紀錄">
            <Textarea id="sharedNotes" name="sharedNotes" maxLength={2000} rows={3} defaultValue={restaurant?.sharedNotes ?? ""} />
          </Field>
        </fieldset>
      </section>

      {/* Step 4：確認 */}
      {!isEdit && step === 3 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">確認後儲存到這個空間</h2>
          <dl className="divide-y rounded-xl border bg-card text-sm">
            {[
              ["餐廳名稱", name],
              ["影片連結", sourceParsed ? `${SOURCE_KIND_LABEL[sourceParsed.kind]}・${sourceParsed.url}` : "未填寫"],
              ["地區", [city, district].filter(Boolean).join(" ") || "未填寫"],
              ["座標", lat && lng ? `${lat}, ${lng}` : "未填寫（之後可補）"],
              ["收藏狀態", RESTAURANT_STATUS_META[status as keyof typeof RESTAURANT_STATUS_META]?.label],
              ["標籤", tags.filter((t) => selectedTags.includes(t.id)).map((t) => t.name).join("、") || "無"],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-4 px-4 py-3">
                <dt className="w-20 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0 break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">儲存後，這個空間的所有成員都會立即看到。</p>
        </section>
      ) : null}

      {stepError ? <p className="text-sm text-destructive">{stepError}</p> : null}

      {/* 操作按鈕：手機版固定在底部導覽列上方 */}
      <div className="sticky bottom-20 z-10 -mx-4 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        {isEdit ? (
          <>
            <Button asChild variant="outline">
              <Link href={cancelHref}>取消</Link>
            </Button>
            <SubmitButton className="flex-1 md:flex-none" pendingText="儲存中…">
              儲存變更
            </SubmitButton>
          </>
        ) : (
          <>
            {step === 0 ? (
              <Button asChild variant="outline">
                <Link href={cancelHref}>取消</Link>
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => { setStepError(null); setStep(step - 1); }}>
                <ArrowLeft />
                上一步
              </Button>
            )}
            {step === 0 && !sourceUrl.trim() ? (
              <Button type="button" className="flex-1 md:flex-none" onClick={goNext}>
                略過，直接輸入名稱
                <ArrowRight />
              </Button>
            ) : step < 3 ? (
              <Button type="button" className="flex-1 md:flex-none" onClick={goNext} disabled={checking}>
                {checking ? "檢查中…" : "下一步"}
                <ArrowRight />
              </Button>
            ) : (
              <SubmitButton className="flex-1 md:flex-none" pendingText="儲存中…">
                儲存到這個空間
              </SubmitButton>
            )}
          </>
        )}
      </div>
    </form>
  );
}

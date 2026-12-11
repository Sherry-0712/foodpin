"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, Crosshair, Link2, Loader2, MapPin, RotateCw, Wand2 } from "lucide-react";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";

import { FieldError, FormMessage } from "@/components/forms/form-message";
import { ImageUploadField } from "@/components/forms/image-upload-field";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SuggestionInput } from "@/components/forms/suggestion-input";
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
  ATTRACTION_TYPE_SUGGESTIONS,
  CUISINE_SUGGESTIONS,
  MRT_LINE_SUGGESTIONS,
  PLACE_KIND_META,
  RESTAURANT_STATUSES,
  VISIT_DURATION_SUGGESTIONS,
  statusLabel,
  type PlaceKind,
  type RestaurantStatus,
} from "@/lib/constants/restaurant";
import type { DuplicateCandidate, RestaurantDetail, TagRef } from "@/lib/data/restaurants";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { parseSourceUrl, SOURCE_KIND_LABEL, youtubeThumbnailUrl } from "@/lib/source-links";
import { lookupAddressAction, lookupStationAction, resolveMapsLinkAction } from "@/lib/actions/places";
import { PASTE_HINT_KEY } from "@/lib/images/clipboard";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { extractCoordsFromGoogleMapsUrl, isGoogleMapsShortLink, parseCoordPair } from "@/lib/validation/restaurant";

import { DuplicateNotice } from "./duplicate-notice";
import { PlaceKindIcon } from "./place-kind-icon";

const STEPS = ["影片連結", "名稱", "詳細資訊", "確認儲存"] as const;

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
  usedCuisines,
  initialKind = "restaurant",
}: {
  workspaceId: string;
  /** 這個空間已用過的類型（依種類分開），建議按鈕會優先列出 */
  usedCuisines?: Record<PlaceKind, string[]>;
  /** 新增模式的預設種類（例如從「景點」分頁按新增） */
  initialKind?: PlaceKind;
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
  const [kind, setKind] = useState<PlaceKind>(restaurant?.kind ?? initialKind);
  const kindMeta = PLACE_KIND_META[kind];
  const kindLabel = kindMeta.label;
  const [city, setCity] = useState(restaurant?.city ?? "");
  const [district, setDistrict] = useState(restaurant?.district ?? "");
  const [lat, setLat] = useState(restaurant?.latitude?.toString() ?? "");
  const [lng, setLng] = useState(restaurant?.longitude?.toString() ?? "");
  const [mapsUrl, setMapsUrl] = useState(restaurant?.googleMapsUrl ?? "");
  const [status, setStatus] = useState<string>(restaurant?.status ?? "want_to_visit");
  const [selectedTags, setSelectedTags] = useState<string[]>(restaurant?.tags.map((t) => t.id) ?? []);
  const [locating, setLocating] = useState(false);
  const [hasUploadedCover, setHasUploadedCover] = useState(Boolean(restaurant?.coverImagePath));
  const [lookingUp, startLookup] = useTransition();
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
        setStepError(`請輸入${kindLabel}名稱`);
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

  /** 讀寫非受控欄位（地址、捷運站等）：只填入空白欄位，不覆蓋使用者輸入的內容 */
  function fillIfEmpty(name: string, value: string | number | null | undefined): boolean {
    if (value === null || value === undefined || value === "") return false;
    const el = formRef.current?.elements.namedItem(name);
    if (!(el instanceof HTMLInputElement) || el.value.trim()) return false;
    el.value = String(value);
    // 讓建議按鈕等監聽 input 事件的元件同步更新
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  const FAIL_TEXT: Record<string, string> = {
    timeout: "服務回應太慢",
    unavailable: "服務暫時無法使用",
    unauthenticated: "登入狀態已過期，請重新整理頁面",
    invalid: "座標不正確",
  };

  /**
   * 依座標同時查詢地址與最近捷運站，各自完成就各自填入（只填空白欄位）。
   * 查詢結果與失敗原因會顯示在欄位下方。
   */
  function lookupByCoords(
    latitude: number,
    longitude: number,
    prefix: string[] = [],
    /** 縣市、行政區已經由其他來源填好時，不再覆寫 */
    areaAlreadyFilled = false,
  ) {
    setGeoMessage(null);
    startLookup(async () => {
      const notes = [...prefix];
      const filled: string[] = [];
      const [addr, station] = await Promise.all([
        lookupAddressAction(latitude, longitude).catch(() => ({ ok: false as const, reason: "unavailable" as const })),
        lookupStationAction(latitude, longitude).catch(() => ({ ok: false as const, reason: "unavailable" as const })),
      ]);

      if (addr.ok) {
        const d = addr.data;
        if (areaAlreadyFilled) {
          // 略過縣市、行政區
        } else if (d.city && !city) {
          setCity(d.city);
          filled.push("縣市");
          if (d.district && !district) {
            setDistrict(d.district);
            filled.push("行政區");
          }
        } else if (d.district && !district && (!d.city || d.city === city)) {
          setDistrict(d.district);
          filled.push("行政區");
        }
        if (fillIfEmpty("address", d.address)) filled.push("地址");
        if (!d.city && !d.address) notes.push("查不到這個位置的地址");
      } else {
        notes.push(`地址查詢失敗（${FAIL_TEXT[addr.reason] ?? "未知原因"}）`);
      }

      if (station.ok) {
        const st = station.data;
        if (!st) notes.push("附近 1.5 公里內沒有捷運站");
        else if (fillIfEmpty("nearestMrtStation", st.name)) {
          fillIfEmpty("mrtLine", st.line);
          fillIfEmpty("walkingMinutes", st.walkingMinutes);
          filled.push(`最近捷運站（${st.name}${st.line ? `・${st.line}` : ""}，步行約 ${st.walkingMinutes} 分鐘）`);
        }
      } else {
        notes.push(`捷運站查詢失敗（${FAIL_TEXT[station.reason] ?? "未知原因"}），可以稍後按「依座標填入地址與捷運站」再試一次`);
      }

      const head = filled.length ? `已自動填入：${filled.join("、")}` : prefix.length ? "" : "沒有新的資料可以填入（已有內容的欄位不會覆蓋）";
      setGeoMessage([head, ...notes].filter(Boolean).join("；") + (filled.length ? "。資料來自 OpenStreetMap，請再確認一下。" : "。"));
    });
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
        const latitude = Number(pos.coords.latitude.toFixed(6));
        const longitude = Number(pos.coords.longitude.toFixed(6));
        setLat(String(latitude));
        setLng(String(longitude));
        setLocating(false);
        lookupByCoords(latitude, longitude, ["已填入目前位置"]);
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
    const trimmed = value.trim();
    const coordsEmpty = !lat.trim() && !lng.trim();

    // 網址裡直接有座標：立刻填入（不需要等伺服器），接著查地址與捷運站
    const direct = extractCoordsFromGoogleMapsUrl(trimmed);
    if (direct) {
      if (coordsEmpty) {
        setLat(String(direct.lat));
        setLng(String(direct.lng));
      }
      const c = coordsEmpty ? direct : { lat: Number(lat), lng: Number(lng) };
      lookupByCoords(c.lat, c.lng, coordsEmpty ? ["已從網址填入座標"] : []);
      return;
    }

    // 手機分享的短網址：先請伺服器展開，取得座標與 Google 提供的地址
    if (isGoogleMapsShortLink(trimmed)) {
      setGeoMessage(null);
      startLookup(async () => {
        const r = await resolveMapsLinkAction(trimmed).catch(() => ({ ok: false as const, reason: "unavailable" as const }));
        if (!r.ok) {
          setGeoMessage(
            r.reason === "unauthenticated"
              ? FAIL_TEXT.unauthenticated
              : "無法展開這個分享連結，請稍後再試，或用「使用目前位置」",
          );
          return;
        }

        // Google 提供的地址比用座標反查的更準確，先填入
        const prefix: string[] = [];
        if (r.address && fillIfEmpty("address", r.address)) prefix.push("地址");
        if (r.city && !city) {
          setCity(r.city);
          prefix.push("縣市");
          if (r.district && !district) {
            setDistrict(r.district);
            prefix.push("行政區");
          }
        }

        if (!r.coords) {
          setGeoMessage(
            (prefix.length ? `已從分享連結填入：${prefix.join("、")}。` : "") +
              "這個連結沒有座標，也無法從地址推算位置。可以到店家時按「使用目前位置」，或在電腦版 Google Maps 對地點按右鍵複製座標貼到「緯度」。",
          );
          return;
        }
        if (coordsEmpty) {
          setLat(String(r.coords.lat));
          setLng(String(r.coords.lng));
          prefix.push(r.approximate ? "座標（依地址推算，可能有些微誤差）" : "座標");
        }
        const c = coordsEmpty ? r.coords : { lat: Number(lat), lng: Number(lng) };
        lookupByCoords(
          c.lat,
          c.lng,
          prefix.length ? [`已從分享連結填入：${prefix.join("、")}`] : [],
          Boolean(r.city && !city),
        );
      });
    }
  }

  /** 把「25.0330, 121.5436」整串貼到緯度或經度欄位時，自動拆開 */
  function onCoordPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pair = parseCoordPair(e.clipboardData.getData("text"));
    if (!pair) return;
    e.preventDefault();
    setLat(String(pair.lat));
    setLng(String(pair.lng));
    setGeoMessage("已填入座標，可以按「依座標填入地址與捷運站」");
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const hasValidCoords =
    lat.trim() !== "" && lng.trim() !== "" && Number.isFinite(latNum) && Number.isFinite(lngNum) &&
    Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180;

  const youtubeThumb = youtubeThumbnailUrl(sourceParsed?.url);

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
      onSubmit={(e) => {
        // 新增模式：只有在最後一步才能送出（避免任何情況下提早儲存）
        if (!isEdit && step < 3) e.preventDefault();
      }}
      onKeyDown={(e) => {
        const target = e.target as HTMLElement;
        if (isEdit || step >= 3 || e.key !== "Enter" || target.tagName !== "INPUT") return;
        // 中文／日文輸入法選字時按的 Enter 只是確認文字，不能當成「下一步」
        // （Safari 會以 keyCode 229 表示輸入法事件）
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        // 名稱這一步還可以上傳照片，按 Enter 不自動前進
        if (step === 1) return;
        goNext();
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
      <input type="hidden" name="kind" value={kind} />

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

      {/* 種類：新增時在第一步選，編輯時一直顯示 */}
      {isEdit || step === 0 ? (
        <div className="space-y-2">
          <Label>要收藏的是</Label>
          <div role="radiogroup" aria-label="收藏種類" className="grid grid-cols-2 gap-2">
            {(Object.keys(PLACE_KIND_META) as PlaceKind[]).map((k) => {
              const on = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(k)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                    on ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary" : "bg-card text-muted-foreground hover:bg-accent",
                  )}
                >
                  <PlaceKindIcon kind={k} className="size-4" />
                  {PLACE_KIND_META[k].label}
                </button>
              );
            })}
          </div>
        </div>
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
          <div className="space-y-2">
            <p className="text-xs text-[#3f6b5f]">✓ 已辨識為 {SOURCE_KIND_LABEL[sourceParsed.kind]}</p>
            {sourceParsed.platform === "instagram" ? (
              <p className="flex items-start gap-2 rounded-lg bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                <Camera className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Instagram 無法自動取得影片畫面。想要封面照片的話，可以先在 IG 暫停在喜歡的畫面並截圖，下一步再上傳
                  <span className="hidden md:inline">（電腦版可直接按 {PASTE_HINT_KEY} 貼上截圖）</span>。
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">沒有上傳照片時，會自動使用 YouTube 影片縮圖當封面。</p>
            )}
          </div>
        ) : null}
      </section>

      {/* Step 2：名稱與照片 */}
      <section className={cn("space-y-4", !show(1) && "hidden")}>
        {!isEdit ? (
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{kind === "attraction" ? "這個景點叫什麼？" : "這間餐廳叫什麼？"}</h2>
            <p className="text-sm text-muted-foreground">可以順便上傳一張照片，例如影片的截圖。</p>
          </div>
        ) : null}
        <Field label={`${kindLabel}名稱（必填）`} htmlFor="name" errors={fe?.name}>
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
          <Label>{kindLabel}照片</Label>
          <ImageUploadField
            name="coverImagePath"
            bucket={STORAGE_BUCKETS.media}
            prefix={storagePaths.restaurantCover(workspaceId)}
            initialPath={restaurant?.coverImagePath}
            initialUrl={restaurant?.coverImagePath ? coverUrl : null}
            label={`${kindLabel}照片`}
            onChange={(path) => setHasUploadedCover(Boolean(path))}
          />
          {youtubeThumb && !hasUploadedCover ? (
            <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-2 text-xs text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={youtubeThumb} alt="YouTube 縮圖" className="h-12 w-16 rounded object-cover" />
              沒有上傳照片時，會使用這張 YouTube 縮圖當封面
            </div>
          ) : null}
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
            hint="貼上 Google Maps 的分享連結或網址，會自動帶入座標、地址與最近捷運站"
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
              <Input id="latitude" name="latitude" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} onPaste={onCoordPaste} placeholder="25.0330" />
            </Field>
            <Field label="經度" htmlFor="longitude" errors={fe?.longitude}>
              <Input id="longitude" name="longitude" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} onPaste={onCoordPaste} placeholder="121.5654" />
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
            {hasValidCoords ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={lookingUp}
                onClick={() => lookupByCoords(latNum, lngNum)}
              >
                <Wand2 />
                依座標填入地址與捷運站
              </Button>
            ) : null}
          </div>
          <div aria-live="polite">
            {lookingUp ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Loader2 className="size-3 animate-spin" />
                正在查詢座標、地址與最近捷運站…
              </span>
            ) : geoMessage ? (
              <p className="text-xs text-muted-foreground">{geoMessage}</p>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            有座標的收藏才會出現在地圖上；沒有座標也可以先收藏，之後再補。
            小技巧：在 Google Maps 對著地點按右鍵，點選最上方的座標即可複製，再整串貼到「緯度」。
          </p>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold">交通</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="最近捷運站" htmlFor="nearestMrtStation" errors={fe?.nearestMrtStation}>
              <Input id="nearestMrtStation" name="nearestMrtStation" maxLength={50} defaultValue={restaurant?.nearestMrtStation ?? ""} placeholder="例如：大安" />
            </Field>
            <Field label="捷運路線" htmlFor="mrtLine" errors={fe?.mrtLine}>
              <SuggestionInput
                id="mrtLine"
                name="mrtLine"
                maxLength={50}
                defaultValue={restaurant?.mrtLine ?? ""}
                suggestions={MRT_LINE_SUGGESTIONS}
              />
            </Field>
            <Field label="步行（分鐘）" htmlFor="walkingMinutes" errors={fe?.walkingMinutes}>
              <Input id="walkingMinutes" name="walkingMinutes" type="number" inputMode="numeric" min={0} max={180} defaultValue={restaurant?.walkingMinutes ?? ""} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold">{kindLabel}資訊</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={kindMeta.typeLabel} htmlFor="cuisineType" errors={fe?.cuisineType}>
              <SuggestionInput
                id="cuisineType"
                name="cuisineType"
                maxLength={50}
                defaultValue={restaurant?.cuisineType ?? ""}
                placeholder={kindMeta.typePlaceholder}
                suggestions={[
                  ...(usedCuisines?.[kind] ?? []),
                  ...(kind === "attraction" ? ATTRACTION_TYPE_SUGGESTIONS : CUISINE_SUGGESTIONS),
                ]}
              />
            </Field>
            <Field label={`${kindMeta.costLabel}下限（元）`} htmlFor="budgetMin" errors={fe?.budgetMin} hint={kindMeta.costHint}>
              <Input id="budgetMin" name="budgetMin" type="number" inputMode="numeric" min={0} defaultValue={restaurant?.budgetMin ?? ""} />
            </Field>
            <Field label={`${kindMeta.costLabel}上限（元）`} htmlFor="budgetMax" errors={fe?.budgetMax}>
              <Input id="budgetMax" name="budgetMax" type="number" inputMode="numeric" min={0} defaultValue={restaurant?.budgetMax ?? ""} />
            </Field>
          </div>
          <div className={cn("grid gap-4", kind === "attraction" && "sm:grid-cols-2")}>
            {kind === "attraction" ? (
              <Field label="建議停留時間" htmlFor="visitDuration" errors={fe?.visitDuration}>
                <SuggestionInput
                  id="visitDuration"
                  name="visitDuration"
                  maxLength={50}
                  defaultValue={restaurant?.visitDuration ?? ""}
                  placeholder="例如：1–2 小時"
                  suggestions={VISIT_DURATION_SUGGESTIONS}
                />
              </Field>
            ) : null}
            <Field label={kind === "attraction" ? "開放時間" : "營業時間"} htmlFor="openingHours" errors={fe?.openingHours}>
              <Input
                id="openingHours"
                name="openingHours"
                maxLength={300}
                defaultValue={restaurant?.openingHours ?? ""}
                placeholder={kind === "attraction" ? "例如：09:00–17:00，週一休館" : "例如：11:30–21:00，週二公休"}
              />
            </Field>
          </div>
          <Field label="收藏狀態" htmlFor="status" errors={fe?.status}>
            <NativeSelect id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {RESTAURANT_STATUSES.map((s) => (
                <option key={s} value={s}>{statusLabel(s, kind)}</option>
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
          <Field label="介紹" htmlFor="description" errors={fe?.description} hint={kind === "attraction" ? "例如必看重點、交通方式、適合的季節" : "例如招牌菜、要不要訂位"}>
            <Textarea id="description" name="description" maxLength={2000} rows={3} defaultValue={restaurant?.description ?? ""} />
          </Field>
          <Field label="共同備註" htmlFor="sharedNotes" errors={fe?.sharedNotes} hint={`所有成員都看得到、都可以編輯；個人心得請寫在${kind === "attraction" ? "造訪" : "用餐"}紀錄`}>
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
              ["種類", kindLabel],
              [`${kindLabel}名稱`, name],
              ["影片連結", sourceParsed ? `${SOURCE_KIND_LABEL[sourceParsed.kind]}・${sourceParsed.url}` : "未填寫"],
              ["地區", [city, district].filter(Boolean).join(" ") || "未填寫"],
              ["座標", lat && lng ? `${lat}, ${lng}` : "未填寫（之後可補）"],
              ["收藏狀態", statusLabel(status as RestaurantStatus, kind)],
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

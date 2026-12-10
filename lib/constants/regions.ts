/**
 * 縣市清單：只用於表單選項與分組規則。
 * 各區收藏數量一律由資料庫動態計算，不寫死在這裡。
 */

/** 地區分類第一層的主要城市（順序即顯示順序） */
export const MAIN_CITIES = [
  "台北市",
  "新北市",
  "桃園市",
  "台中市",
  "台南市",
  "高雄市",
] as const;

export const OTHER_CITIES = [
  "基隆市",
  "新竹市",
  "新竹縣",
  "苗栗縣",
  "彰化縣",
  "南投縣",
  "雲林縣",
  "嘉義市",
  "嘉義縣",
  "屏東縣",
  "宜蘭縣",
  "花蓮縣",
  "台東縣",
  "澎湖縣",
  "金門縣",
  "連江縣",
] as const;

export const ALL_CITIES = [...MAIN_CITIES, ...OTHER_CITIES] as const;

export const OTHER_CITIES_GROUP = "其他縣市";

export type MainCity = (typeof MAIN_CITIES)[number];
export type RegionGroup = MainCity | typeof OTHER_CITIES_GROUP;

/** 統一「臺／台」寫法並去除空白，避免同一縣市被分成兩組 */
export function normalizeCity(city: string | null | undefined): string | null {
  const trimmed = city?.trim();
  if (!trimmed) return null;
  return trimmed.replace(/臺/g, "台");
}

/** 依縣市決定地區分類第一層的群組 */
export function getRegionGroup(city: string | null | undefined): RegionGroup | null {
  const normalized = normalizeCity(city);
  if (!normalized) return null;
  return (MAIN_CITIES as readonly string[]).includes(normalized)
    ? (normalized as MainCity)
    : OTHER_CITIES_GROUP;
}

/** 六都行政區（其他縣市的行政區以自由輸入） */
export const DISTRICTS: Record<string, readonly string[]> = {
  台北市: ["中正區", "大同區", "中山區", "松山區", "大安區", "萬華區", "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區"],
  新北市: [
    "板橋區", "三重區", "中和區", "永和區", "新莊區", "新店區", "樹林區", "鶯歌區", "三峽區", "淡水區",
    "汐止區", "瑞芳區", "土城區", "蘆洲區", "五股區", "泰山區", "林口區", "深坑區", "石碇區", "坪林區",
    "三芝區", "石門區", "八里區", "平溪區", "雙溪區", "貢寮區", "金山區", "萬里區", "烏來區",
  ],
  桃園市: ["桃園區", "中壢區", "大溪區", "楊梅區", "蘆竹區", "大園區", "龜山區", "八德區", "龍潭區", "平鎮區", "新屋區", "觀音區", "復興區"],
  台中市: [
    "中區", "東區", "南區", "西區", "北區", "西屯區", "南屯區", "北屯區", "豐原區", "東勢區",
    "大甲區", "清水區", "沙鹿區", "梧棲區", "后里區", "神岡區", "潭子區", "大雅區", "新社區", "石岡區",
    "外埔區", "大安區", "烏日區", "大肚區", "龍井區", "霧峰區", "太平區", "大里區", "和平區",
  ],
  台南市: [
    "中西區", "東區", "南區", "北區", "安平區", "安南區", "永康區", "歸仁區", "新化區", "左鎮區",
    "玉井區", "楠西區", "南化區", "仁德區", "關廟區", "龍崎區", "官田區", "麻豆區", "佳里區", "西港區",
    "七股區", "將軍區", "學甲區", "北門區", "新營區", "後壁區", "白河區", "東山區", "六甲區", "下營區",
    "柳營區", "鹽水區", "善化區", "大內區", "山上區", "新市區", "安定區",
  ],
  高雄市: [
    "新興區", "前金區", "苓雅區", "鹽埕區", "鼓山區", "旗津區", "前鎮區", "三民區", "楠梓區", "小港區",
    "左營區", "仁武區", "大社區", "岡山區", "路竹區", "阿蓮區", "田寮區", "燕巢區", "橋頭區", "梓官區",
    "彌陀區", "永安區", "湖內區", "鳳山區", "大寮區", "林園區", "鳥松區", "大樹區", "旗山區", "美濃區",
    "六龜區", "內門區", "杉林區", "甲仙區", "桃源區", "那瑪夏區", "茂林區", "茄萣區",
  ],
};

/** 地區分類第一層：依「群組」取得屬於該群組的縣市 */
export function citiesInGroup(group: RegionGroup): readonly string[] {
  return group === OTHER_CITIES_GROUP ? OTHER_CITIES : [group];
}

export function isRegionGroup(value: string): value is RegionGroup {
  return value === OTHER_CITIES_GROUP || (MAIN_CITIES as readonly string[]).includes(value);
}

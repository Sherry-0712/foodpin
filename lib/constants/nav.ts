import {
  CalendarCheck,
  Heart,
  LayoutDashboard,
  Map as MapIcon,
  MapPinned,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

import { routes } from "@/lib/routes";

export type NavItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  href: (workspaceId: string) => string;
  /** 只有完全相符時才算目前頁面（Dashboard 用） */
  exact?: boolean;
};

export const WORKSPACE_NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, href: routes.workspace, exact: true },
  { key: "restaurants", label: "我的收藏", icon: Heart, href: routes.restaurants },
  { key: "regions", label: "地區分類", icon: MapPinned, href: routes.regions },
  { key: "map", label: "收藏地圖", icon: MapIcon, href: routes.map },
  { key: "visits", label: "去過紀錄", icon: CalendarCheck, href: routes.visits },
  { key: "members", label: "成員管理", icon: Users, href: routes.members },
  { key: "settings", label: "設定", icon: Settings, href: routes.settings },
];

/** 手機底部導覽列：中間保留給「新增收藏」按鈕 */
export const MOBILE_PRIMARY_NAV_KEYS = ["dashboard", "restaurants", "map"] as const;

export function isNavActive(item: NavItem, workspaceId: string, pathname: string) {
  const href = item.href(workspaceId);
  return item.exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

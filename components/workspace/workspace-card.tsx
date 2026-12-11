import Link from "next/link";
import { Heart, Users } from "lucide-react";

import type { WorkspaceSummary } from "@/lib/data/workspaces";
import { resolveCoverSrc } from "@/lib/constants/presets";
import { routes } from "@/lib/routes";

import { RoleBadge } from "./role-badge";

/** 依名稱挑一組莫蘭迪色當封面底色（尚未上傳封面時） */
const COVER_TONES = [
  "from-[#dfe9e6] to-[#c9dbd6]",
  "from-[#f3e6cf] to-[#ead3ad]",
  "from-[#efdcd2] to-[#e2c2b1]",
  "from-[#e7e3dc] to-[#d6d0c5]",
];

function toneOf(id: string) {
  let n = 0;
  for (const ch of id) n = (n + ch.charCodeAt(0)) % COVER_TONES.length;
  return COVER_TONES[n];
}

export function WorkspaceCard({ workspace, coverUrl }: { workspace: WorkspaceSummary; coverUrl?: string | null }) {
  return (
    <Link
      href={routes.workspace(workspace.id)}
      className="group block h-full overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div
        className={`flex h-28 items-end bg-gradient-to-br bg-cover bg-center p-4 ${toneOf(workspace.id)}`}
        style={{ backgroundImage: `url("${resolveCoverSrc(coverUrl, workspace.coverPreset, workspace.id)}")` }}
      >
        <span className="flex size-12 items-center justify-center rounded-xl bg-card/90 text-xl font-semibold text-foreground shadow-xs">
          {workspace.name.charAt(0)}
        </span>
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-1 font-semibold group-hover:text-primary">{workspace.name}</h2>
          <RoleBadge role={workspace.role} className="shrink-0" />
        </div>
        {workspace.description ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">{workspace.description}</p>
        ) : null}
        <div className="flex gap-4 pt-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-4" />
            {workspace.memberCount} 位成員
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Heart className="size-4" />
            {workspace.restaurantCount} 個收藏
          </span>
        </div>
      </div>
    </Link>
  );
}

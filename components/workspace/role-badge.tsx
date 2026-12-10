import { Crown, Shield } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { WORKSPACE_ROLE_LABEL, type WorkspaceRole } from "@/lib/constants/restaurant";
import { cn } from "@/lib/utils";

export function RoleBadge({ role, className }: { role: WorkspaceRole; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-transparent",
        role === "owner" && "bg-accent text-accent-foreground",
        role === "admin" && "bg-sidebar-active text-primary",
        role === "member" && "bg-muted text-muted-foreground",
        className,
      )}
    >
      {role === "owner" ? <Crown /> : role === "admin" ? <Shield /> : null}
      {WORKSPACE_ROLE_LABEL[role]}
    </Badge>
  );
}

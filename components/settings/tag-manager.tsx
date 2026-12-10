"use client";

import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createTag, updateTag, deleteTag } from "@/lib/actions/tags";
import type { TagRef } from "@/lib/data/restaurants";
import { cn } from "@/lib/utils";
import { TAG_COLORS } from "@/lib/validation/tag";

function ColorPicker({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="標籤顏色">
      <input type="hidden" name={name} value={value} />
      {TAG_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn("size-7 rounded-full ring-offset-2 ring-offset-card transition", value === c && "ring-2 ring-foreground/60")}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}

function CreateTagForm({ workspaceId }: { workspaceId: string }) {
  const [state, action] = useActionState(createTag, null);
  const [color, setColor] = useState<string>(TAG_COLORS[0]);
  const formRef = useRef<HTMLFormElement>(null);
  const lastAt = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state?.at || state.at === lastAt.current) return;
    lastAt.current = state.at;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else toast.error(state.message);
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3 rounded-xl border bg-muted/30 p-3">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <div className="flex gap-2">
        <Input name="name" placeholder="新標籤，例如：約會、宵夜" maxLength={20} aria-label="標籤名稱" required />
        <SubmitButton className="shrink-0" pendingText="新增中">
          <Plus />
          新增
        </SubmitButton>
      </div>
      <ColorPicker name="color" value={color} onChange={setColor} />
    </form>
  );
}

function TagRow({ workspaceId, tag }: { workspaceId: string; tag: TagRef }) {
  const [editing, setEditing] = useState(false);
  const [color, setColor] = useState(tag.color);

  if (editing) {
    return (
      <li className="rounded-xl border p-3">
        <ActionForm action={updateTag} fields={{ workspaceId, tagId: tag.id }} onSuccess={() => setEditing(false)} className="space-y-3">
          <div className="flex gap-2">
            <Input name="name" defaultValue={tag.name} maxLength={20} aria-label="標籤名稱" required autoFocus />
            <SubmitButton size="icon" className="shrink-0" aria-label="儲存">
              <Check />
            </SubmitButton>
            <Button type="button" variant="ghost" size="icon" className="shrink-0" onClick={() => setEditing(false)} aria-label="取消">
              <X />
            </Button>
          </div>
          <ColorPicker name="color" value={color} onChange={setColor} />
        </ActionForm>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2">
      <span className="rounded-full px-3 py-1 text-sm text-white" style={{ backgroundColor: tag.color }}>
        {tag.name}
      </span>
      <span className="flex-1" />
      <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(true)} aria-label={`編輯 ${tag.name}`}>
        <Pencil />
      </Button>
      <ActionForm action={deleteTag} fields={{ workspaceId, tagId: tag.id }}>
        <Button type="submit" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={`刪除 ${tag.name}`}>
          <Trash2 />
        </Button>
      </ActionForm>
    </li>
  );
}

export function TagManager({ workspaceId, tags, editable }: { workspaceId: string; tags: TagRef[]; editable: boolean }) {
  if (!editable) {
    return tags.length ? (
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span key={t.id} className="rounded-full px-3 py-1 text-sm text-white" style={{ backgroundColor: t.color }}>
            {t.name}
          </span>
        ))}
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">還沒有標籤。</p>
    );
  }
  return (
    <div className="space-y-4">
      <CreateTagForm workspaceId={workspaceId} />
      {tags.length ? (
        <ul className="space-y-2">
          {tags.map((t) => (
            <TagRow key={t.id} workspaceId={workspaceId} tag={t} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">還沒有標籤。新增後，成員就能替餐廳加上標籤。</p>
      )}
    </div>
  );
}

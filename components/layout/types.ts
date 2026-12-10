export type ShellWorkspace = {
  id: string;
  name: string;
  coverImageUrl?: string | null;
};

export type ShellUser = {
  displayName: string;
  email?: string | null;
  avatarUrl?: string | null;
  /** 預覽模式（未設定 Supabase） */
  isPreview?: boolean;
};

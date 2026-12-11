/**
 * Supabase 資料庫型別
 *
 * 依照 supabase/migrations 手動撰寫，格式與 `supabase gen types typescript` 相同；
 * 之後連結 Supabase 專案後，執行 `pnpm db:types` 會直接覆蓋此檔案。
 *
 * 注意：Insert / Update 型別列出的是資料表所有欄位，
 * 實際能寫入的欄位受到資料庫「欄位層級權限」限制（見 20261210000200_security.sql）。
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13.0.5";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_path: string | null;
          avatar_preset: string | null;
          created_at: string;
          display_name: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          avatar_preset?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          avatar_preset?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      restaurant_tags: {
        Row: {
          created_at: string;
          restaurant_id: string;
          tag_id: string;
          workspace_id: string;
        };
        Insert: {
          created_at?: string;
          restaurant_id: string;
          tag_id: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          restaurant_id?: string;
          tag_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "restaurant_tags_restaurant_fk";
            columns: ["restaurant_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "restaurant_tags_tag_fk";
            columns: ["tag_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      restaurant_visits: {
        Row: {
          created_at: string;
          id: string;
          photos: Json;
          rating: number | null;
          restaurant_id: string;
          review: string | null;
          updated_at: string;
          user_id: string;
          visit_date: string;
          workspace_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          photos?: Json;
          rating?: number | null;
          restaurant_id: string;
          review?: string | null;
          updated_at?: string;
          user_id?: string;
          visit_date?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          photos?: Json;
          rating?: number | null;
          restaurant_id?: string;
          review?: string | null;
          updated_at?: string;
          user_id?: string;
          visit_date?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "restaurant_visits_restaurant_fk";
            columns: ["restaurant_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "restaurant_visits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      restaurants: {
        Row: {
          address: string | null;
          budget_max: number | null;
          budget_min: number | null;
          city: string | null;
          cover_image_path: string | null;
          created_at: string;
          created_by: string | null;
          cuisine_type: string | null;
          kind: string;
          visit_duration: string | null;
          opening_hours: string | null;
          description: string | null;
          district: string | null;
          google_maps_url: string | null;
          id: string;
          latitude: number | null;
          longitude: number | null;
          mrt_line: string | null;
          name: string;
          nearest_mrt_station: string | null;
          shared_notes: string | null;
          source_key: string | null;
          source_platform: string | null;
          source_url: string | null;
          status: string;
          updated_at: string;
          walking_minutes: number | null;
          workspace_id: string;
        };
        Insert: {
          address?: string | null;
          budget_max?: number | null;
          budget_min?: number | null;
          city?: string | null;
          cover_image_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          cuisine_type?: string | null;
          kind?: string;
          visit_duration?: string | null;
          opening_hours?: string | null;
          description?: string | null;
          district?: string | null;
          google_maps_url?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          mrt_line?: string | null;
          name: string;
          nearest_mrt_station?: string | null;
          shared_notes?: string | null;
          source_key?: never;
          source_platform?: never;
          source_url?: string | null;
          status?: string;
          updated_at?: string;
          walking_minutes?: number | null;
          workspace_id: string;
        };
        Update: {
          address?: string | null;
          budget_max?: number | null;
          budget_min?: number | null;
          city?: string | null;
          cover_image_path?: string | null;
          created_at?: string;
          created_by?: string | null;
          cuisine_type?: string | null;
          kind?: string;
          visit_duration?: string | null;
          opening_hours?: string | null;
          description?: string | null;
          district?: string | null;
          google_maps_url?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          mrt_line?: string | null;
          name?: string;
          nearest_mrt_station?: string | null;
          shared_notes?: string | null;
          source_key?: never;
          source_platform?: never;
          source_url?: string | null;
          status?: string;
          updated_at?: string;
          walking_minutes?: number | null;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "restaurants_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "restaurants_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      tags: {
        Row: {
          color: string;
          created_at: string;
          id: string;
          name: string;
          workspace_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          id?: string;
          name: string;
          workspace_id: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          id?: string;
          name?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tags_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_invitations: {
        Row: {
          created_at: string;
          created_by: string | null;
          expires_at: string;
          id: string;
          invite_code: string;
          is_active: boolean;
          max_uses: number | null;
          used_count: number;
          workspace_id: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          invite_code?: string;
          is_active?: boolean;
          max_uses?: number | null;
          used_count?: number;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          invite_code?: string;
          is_active?: boolean;
          max_uses?: number | null;
          used_count?: number;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_invitations_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_members: {
        Row: {
          id: string;
          joined_at: string;
          role: string;
          user_id: string;
          workspace_id: string;
        };
        Insert: {
          id?: string;
          joined_at?: string;
          role?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          id?: string;
          joined_at?: string;
          role?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          cover_image_path: string | null;
          cover_preset: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          max_members: number;
          name: string;
          updated_at: string;
        };
        Insert: {
          cover_image_path?: string | null;
          cover_preset?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          max_members?: number;
          name: string;
          updated_at?: string;
        };
        Update: {
          cover_image_path?: string | null;
          cover_preset?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          max_members?: number;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspaces_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invitation: {
        Args: { p_code: string };
        Returns: {
          status: string;
          workspace_id: string;
        }[];
      };
      create_workspace: {
        Args: { p_description?: string; p_name: string };
        Returns: string;
      };
      preview_invitation: {
        Args: { p_code: string };
        Returns: {
          member_count: number;
          status: string;
          workspace_id: string;
          workspace_name: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<T extends keyof DefaultSchema["Enums"]> = DefaultSchema["Enums"][T];

export const Constants = {
  public: {
    Enums: {},
  },
} as const;

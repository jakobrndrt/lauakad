export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          id: string
          key: string
          updated_at: string | null
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string | null
          value: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string | null
          value?: Json
        }
        Relationships: []
      }
      game_identification_cache: {
        Row: {
          bgg_id: string | null
          cache_key: string
          created_at: string
          designer: string | null
          id: string
          name: string
          rules_summary: string | null
          thumbnail: string | null
          wikipedia_title: string | null
          year: string | null
          youtube_url: string | null
        }
        Insert: {
          bgg_id?: string | null
          cache_key: string
          created_at?: string
          designer?: string | null
          id?: string
          name: string
          rules_summary?: string | null
          thumbnail?: string | null
          wikipedia_title?: string | null
          year?: string | null
          youtube_url?: string | null
        }
        Update: {
          bgg_id?: string | null
          cache_key?: string
          created_at?: string
          designer?: string | null
          id?: string
          name?: string
          rules_summary?: string | null
          thumbnail?: string | null
          wikipedia_title?: string | null
          year?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      game_scores: {
        Row: {
          created_at: string | null
          game_id: string
          id: string
          player_id: string
          round_number: number
          score: number
        }
        Insert: {
          created_at?: string | null
          game_id: string
          id?: string
          player_id: string
          round_number: number
          score?: number
        }
        Update: {
          created_at?: string | null
          game_id?: string
          id?: string
          player_id?: string
          round_number?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_scores_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_scores_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      game_timers: {
        Row: {
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          game_id: string | null
          id: string
          player_times: Json | null
          started_at: string
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          game_id?: string | null
          id?: string
          player_times?: Json | null
          started_at?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          game_id?: string | null
          id?: string
          player_times?: Json | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_timers_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          counted_in_total: boolean | null
          created_at: string | null
          icon_url: string | null
          id: string
          is_small_game: boolean | null
          name: string
          rules_summary: string | null
          youtube_url: string | null
        }
        Insert: {
          counted_in_total?: boolean | null
          created_at?: string | null
          group_id?: string
          icon_url?: string | null
          id?: string
          is_small_game?: boolean | null
          name: string
          rules_summary?: string | null
          youtube_url?: string | null
        }
        Update: {
          counted_in_total?: boolean | null
          created_at?: string | null
          icon_url?: string | null
          id?: string
          is_small_game?: boolean | null
          name?: string
          rules_summary?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      play_sessions: {
        Row: { played_on: string; created_at: string; group_id: string }
        Insert: { played_on: string; created_at?: string; group_id?: string }
        Update: { played_on?: string; created_at?: string; group_id?: string }
        Relationships: []
      }
      players: {
        Row: {
          color: string | null
          created_at: string | null
          custom_colors: Json | null
          display_name: string | null
          group_id: string
          id: string
          is_guest: boolean
          name: string
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          custom_colors?: Json | null
          display_name?: string | null
          group_id?: string
          id?: string
          is_guest?: boolean
          name: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          custom_colors?: Json | null
          display_name?: string | null
          group_id?: string
          id?: string
          is_guest?: boolean
          name?: string
        }
        Relationships: []
      }
      sujefa_results: {
        Row: {
          created_at: string
          id: string
          player_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          player_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sujefa_results_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      my_group: { Args: Record<string, never>; Returns: Json }
      create_group: { Args: { group_name: string }; Returns: Json }
      join_with_code: { Args: { room_code: string }; Returns: Json }
      join_with_invite: { Args: { token: string }; Returns: Json }
      rename_group: { Args: { new_name: string }; Returns: Json }
      reset_group_codes: { Args: Record<string, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

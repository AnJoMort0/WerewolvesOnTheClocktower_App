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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      gm_checkpoints: {
        Row: { room_id: string; revision: number; command_id: string; checkpoint: Json }
        Insert: never
        Update: never
        Relationships: []
      }
      players: {
        Row: {
          character: string | null
          created_at: string
          id: string
          is_alive: boolean
          is_ready: boolean
          is_traveller: boolean
          last_seen_at: string
          name: string
          player_token: string
          room_id: string
          seat_position: number | null
          traveller_alignment: string | null
          traveller_role: string | null
          traveller_state: string | null
        }
        Insert: {
          character?: string | null
          created_at?: string
          id?: string
          is_alive?: boolean
          is_ready?: boolean
          is_traveller?: boolean
          last_seen_at?: string
          name: string
          player_token?: string
          room_id: string
          seat_position?: number | null
          traveller_alignment?: string | null
          traveller_role?: string | null
          traveller_state?: string | null
        }
        Update: {
          character?: string | null
          created_at?: string
          id?: string
          is_alive?: boolean
          is_ready?: boolean
          is_traveller?: boolean
          last_seen_at?: string
          name?: string
          player_token?: string
          room_id?: string
          seat_position?: number | null
          traveller_alignment?: string | null
          traveller_role?: string | null
          traveller_state?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          checkpoint_revision: number
          code: string
          completed_at: string | null
          created_at: string
          gm_token: string
          game_over_state: Json | null
          id: string
          language: string
          last_activity_at: string
          player_action_state: Json | null
          phase_state: Json | null
          status: string
          timer_defaults: Json
          timer_state: Json | null
        }
        Insert: {
          checkpoint_revision?: number
          code: string
          completed_at?: string | null
          created_at?: string
          gm_token?: string
          game_over_state?: Json | null
          id?: string
          language?: string
          last_activity_at?: string
          player_action_state?: Json | null
          phase_state?: Json | null
          status?: string
          timer_defaults?: Json
          timer_state?: Json | null
        }
        Update: {
          checkpoint_revision?: number
          code?: string
          completed_at?: string | null
          created_at?: string
          gm_token?: string
          game_over_state?: Json | null
          id?: string
          language?: string
          last_activity_at?: string
          player_action_state?: Json | null
          phase_state?: Json | null
          status?: string
          timer_defaults?: Json
          timer_state?: Json | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      remove_test_player: {
        Args: { p_room_id: string; p_command: Json }
        Returns: Json
      }
      set_room_display_roles: {
        Args: { p_room_id: string; p_enabled: boolean; p_expected_revision: number; p_command_id: string }
        Returns: Json
      }
      reset_game_room: {
        Args: { p_room_id: string; p_command: Json }
        Returns: Json
      }
      commit_gm_checkpoint: {
        Args: { p_room_id: string; p_command: Json }
        Returns: Json
      }
      read_gm_checkpoint: {
        Args: { p_room_id: string }
        Returns: Json
      }
      delete_expired_game_rooms: {
        Args: { p_room_id: string }
        Returns: { deleted_count: number; current_deleted: boolean }[]
      }
      cleanup_old_rooms: {
        Args: {
          retention?: string
        }
        Returns: number
      }
      get_server_time: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      resolve_room_player_action: {
        Args: {
          p_room_id: string
          p_request_id: string
          p_mutation_id: string
          p_accepted: boolean
          p_power_uses?: number
        }
        Returns: Json
      }
      submit_room_player_action: {
        Args: {
          p_room_id: string
          p_request: Json
        }
        Returns: Json
      }
      sync_room_player_actions: {
        Args: {
          p_room_id: string
          p_expected_revision: number
          p_remove_request_ids?: string[]
          p_power_uses?: Json
        }
        Returns: Json
      }
      transition_room_timer: {
        Args: {
          p_room_id: string
          p_action: "set_phase" | "start" | "pause" | "reset" | "set_duration" | "complete"
          p_expected_revision: number
          p_mutation_id: string
          p_phase?: "night" | "day" | "tribunal"
          p_phase_number?: number
          p_beginner_mode?: boolean
          p_duration_seconds?: number
        }
        Returns: Json
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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

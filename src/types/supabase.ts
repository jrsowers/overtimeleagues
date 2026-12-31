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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
          league_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          league_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          league_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      entries: {
        Row: {
          claimed_at: string | null
          claimed_via: string | null
          created_at: string
          draft: NonNullable<Json>
          email_token: string
          id: string
          league_id: string
          manager_name: string
          mascot: number
          paid: boolean
          paid_at: string | null
          paid_note: string | null
          paid_via: string | null
          recap_emails: boolean
          submitted_at: string | null
          team_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_via?: string | null
          created_at?: string
          draft?: NonNullable<Json>
          email_token?: string
          id?: string
          league_id: string
          manager_name: string
          mascot?: number
          paid?: boolean
          paid_at?: string | null
          paid_note?: string | null
          paid_via?: string | null
          recap_emails?: boolean
          submitted_at?: string | null
          team_name: string
          user_id?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_via?: string | null
          created_at?: string
          draft?: NonNullable<Json>
          email_token?: string
          id?: string
          league_id?: string
          manager_name?: string
          mascot?: number
          paid?: boolean
          paid_at?: string | null
          paid_note?: string | null
          paid_via?: string | null
          recap_emails?: boolean
          submitted_at?: string | null
          team_name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entries_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_players: {
        Row: {
          entry_id: string
          player_id: string
          slot: string
          year: number
        }
        ComputedFields: never
        Insert: {
          entry_id: string
          player_id: string
          slot: string
          year: number
        }
        Update: {
          entry_id?: string
          player_id?: string
          slot?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "entry_players_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_players_year_player_id_fkey"
            columns: ["year", "player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["year", "player_id"]
          },
        ]
      }
      games: {
        Row: {
          away: string | null
          away_score: number
          detail: string | null
          final_at: string | null
          home: string | null
          home_score: number
          id: string
          kickoff: string
          odds: Json | null
          round: number
          state: string
          updated_at: string
          venue: string | null
          venue_city: string | null
          winner: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          away?: string | null
          away_score?: number
          detail?: string | null
          final_at?: string | null
          home?: string | null
          home_score?: number
          id: string
          kickoff: string
          odds?: Json | null
          round: number
          state?: string
          updated_at?: string
          venue?: string | null
          venue_city?: string | null
          winner?: string | null
          year: number
        }
        Update: {
          away?: string | null
          away_score?: number
          detail?: string | null
          final_at?: string | null
          home?: string | null
          home_score?: number
          id?: string
          kickoff?: string
          odds?: Json | null
          round?: number
          state?: string
          updated_at?: string
          venue?: string | null
          venue_city?: string | null
          winner?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "games_year_fkey"
            columns: ["year"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["year"]
          },
        ]
      }
      leagues: {
        Row: {
          announcement: string | null
          commissioner_id: string | null
          created_at: string
          entry_fee_cents: number
          finalized_at: string | null
          hand_recaps: boolean
          id: string
          invite_code: string
          joining_open: boolean
          lock_at: string | null
          max_teams: number | null
          name: string
          payment_methods: NonNullable<Json>
          payment_note: string | null
          prize_split: number[] | null
          slug: string
          visibility: string
          updates: string
          year: number
        }
        ComputedFields: never
        Insert: {
          announcement?: string | null
          commissioner_id?: string | null
          created_at?: string
          entry_fee_cents?: number
          finalized_at?: string | null
          hand_recaps?: boolean
          id?: string
          invite_code: string
          joining_open?: boolean
          lock_at?: string | null
          max_teams?: number | null
          name: string
          payment_methods?: NonNullable<Json>
          payment_note?: string | null
          prize_split?: number[] | null
          slug: string
          updates?: string
          visibility?: string
          year: number
        }
        Update: {
          announcement?: string | null
          commissioner_id?: string | null
          created_at?: string
          entry_fee_cents?: number
          finalized_at?: string | null
          hand_recaps?: boolean
          id?: string
          invite_code?: string
          joining_open?: boolean
          lock_at?: string | null
          max_teams?: number | null
          name?: string
          payment_methods?: NonNullable<Json>
          payment_note?: string | null
          prize_split?: number[] | null
          slug?: string
          updates?: string
          visibility?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "leagues_commissioner_id_fkey"
            columns: ["commissioner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leagues_year_fkey"
            columns: ["year"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["year"]
          },
        ]
      }
      player_stats: {
        Row: {
          appeared: boolean
          player_id: string
          points: number
          round: number
          stats: NonNullable<Json>
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          appeared?: boolean
          player_id: string
          points: number
          round: number
          stats: NonNullable<Json>
          updated_at?: string
          year: number
        }
        Update: {
          appeared?: boolean
          player_id?: string
          points?: number
          round?: number
          stats?: NonNullable<Json>
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_stats_year_player_id_fkey"
            columns: ["year", "player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["year", "player_id"]
          },
        ]
      }
      players: {
        Row: {
          available: boolean
          full_name: string
          injury_status: string | null
          player_id: string
          position: string
          season_points: number
          season_stats: NonNullable<Json>
          team: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          full_name: string
          injury_status?: string | null
          player_id: string
          position: string
          season_points?: number
          season_stats?: NonNullable<Json>
          team: string
          updated_at?: string
          year: number
        }
        Update: {
          available?: boolean
          full_name?: string
          injury_status?: string | null
          player_id?: string
          position?: string
          season_points?: number
          season_stats?: NonNullable<Json>
          team?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "players_year_team_fkey"
            columns: ["year", "team"]
            isOneToOne: false
            referencedRelation: "playoff_teams"
            referencedColumns: ["year", "team"]
          },
        ]
      }
      playoff_teams: {
        Row: {
          conference: string
          has_bye: boolean
          name: string
          nickname: string
          seed: number
          team: string
          year: number
        }
        ComputedFields: never
        Insert: {
          conference: string
          has_bye?: boolean
          name: string
          nickname: string
          seed: number
          team: string
          year: number
        }
        Update: {
          conference?: string
          has_bye?: boolean
          name?: string
          nickname?: string
          seed?: number
          team?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "playoff_teams_year_fkey"
            columns: ["year"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["year"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          is_super_admin: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          is_super_admin?: boolean
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          is_super_admin?: boolean
        }
        Relationships: []
      }
      recap_emails: {
        Row: {
          attempts: number
          claimed_at: string
          entry_id: string
          error: string | null
          provider_id: string | null
          recap_id: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string
          entry_id: string
          error?: string | null
          provider_id?: string | null
          recap_id: string
          sent_at?: string | null
        }
        Update: {
          attempts?: number
          claimed_at?: string
          entry_id?: string
          error?: string | null
          provider_id?: string | null
          recap_id?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recap_emails_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recap_emails_recap_id_fkey"
            columns: ["recap_id"]
            isOneToOne: false
            referencedRelation: "recaps"
            referencedColumns: ["id"]
          },
        ]
      }
      recaps: {
        Row: {
          body: NonNullable<Json>
          commissioner_note: string | null
          id: string
          league_id: string
          published_at: string
          round: number
          source: string
          summary: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          commissioner_note?: string | null
          id?: string
          league_id: string
          published_at?: string
          round: number
          source?: string
          summary: string
          title: string
        }
        Update: {
          body?: NonNullable<Json>
          commissioner_note?: string | null
          id?: string
          league_id?: string
          published_at?: string
          round?: number
          source?: string
          summary?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "recaps_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_requests: {
        Row: { created_at: string; decided_at: string | null; decided_by: string | null; email: string; email_failed: boolean; fee_cents: number; heard: string; league_name: string; money: string; name: string; pay_by: string[]; pay_other: string | null; proof: string; review_token: string; set_up_at: string | null; signed_in: boolean; status: string; team_name: string | null; teams: number }
        ComputedFields: never
        Insert: { created_at?: string; decided_at?: string | null; decided_by?: string | null; email: string; email_failed?: boolean; fee_cents?: number; heard: string; league_name: string; money: string; name: string; pay_by?: string[]; pay_other?: string | null; proof: string; review_token?: string; set_up_at?: string | null; signed_in?: boolean; status?: string; team_name?: string | null; teams: number }
        Update: { created_at?: string; decided_at?: string | null; decided_by?: string | null; email?: string; email_failed?: boolean; fee_cents?: number; heard?: string; league_name?: string; money?: string; name?: string; pay_by?: string[]; pay_other?: string | null; proof?: string; review_token?: string; set_up_at?: string | null; signed_in?: boolean; status?: string; team_name?: string | null; teams?: number }
        Relationships: []
      }
      league_updates: {
        Row: { author_id: string | null; author_name: string | null; body: string; created_at: string; id: string; league_id: string; reply_to: string | null; subject: string }
        ComputedFields: never
        Insert: { author_id?: string | null; author_name?: string | null; body: string; created_at?: string; id?: string; league_id: string; reply_to?: string | null; subject: string }
        Update: { author_id?: string | null; author_name?: string | null; body?: string; created_at?: string; id?: string; league_id?: string; reply_to?: string | null; subject?: string }
        Relationships: [{ foreignKeyName: 'league_updates_league_id_fkey'; columns: ['league_id']; isOneToOne: false; referencedRelation: 'leagues'; referencedColumns: ['id'] }]
      }
      update_emails: {
        Row: { attempts: number; claimed_at: string; entry_id: string; error: string | null; provider_id: string | null; sent_at: string | null; update_id: string }
        ComputedFields: never
        Insert: { attempts?: number; claimed_at?: string; entry_id: string; error?: string | null; provider_id?: string | null; sent_at?: string | null; update_id: string }
        Update: { attempts?: number; claimed_at?: string; entry_id?: string; error?: string | null; provider_id?: string | null; sent_at?: string | null; update_id?: string }
        Relationships: []
      }
      signups: {
        Row: { created_at: string; email: string; name: string; notified_at: string | null }
        ComputedFields: never
        Insert: { created_at?: string; email: string; name: string; notified_at?: string | null }
        Update: { created_at?: string; email?: string; name?: string; notified_at?: string | null }
        Relationships: []
      }
      visit_counts: {
        Row: { ad: string; day: string; n: number; step: string }
        ComputedFields: never
        Insert: { ad: string; day: string; n?: number; step: string }
        Update: { ad?: string; day?: string; n?: number; step?: string }
        Relationships: []
      }
      removed_members: {
        Row: { league_id: string; removed_at: string; user_id: string }
        ComputedFields: never
        Insert: { league_id: string; removed_at?: string; user_id: string }
        Update: { league_id?: string; removed_at?: string; user_id?: string }
        Relationships: []
      }
      score_adjustments: {
        Row: {
          created_at: string
          created_by: string | null
          entry_id: string
          id: string
          points: number
          reason: string
          round: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entry_id: string
          id?: string
          points: number
          reason: string
          round: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entry_id?: string
          id?: string
          points?: number
          reason?: string
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "score_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_adjustments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          first_kickoff: string | null
          is_replay: boolean
          teams_set_at: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          first_kickoff?: string | null
          is_replay?: boolean
          teams_set_at?: string | null
          year: number
        }
        Update: {
          first_kickoff?: string | null
          is_replay?: boolean
          teams_set_at?: string | null
          year?: number
        }
        Relationships: []
      }
      sync_runs: {
        Row: {
          detail: NonNullable<Json>
          finished_at: string
          id: number
          kind: string
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          finished_at?: string
          id?: never
          kind: string
          ok: boolean
        }
        Update: {
          detail?: NonNullable<Json>
          finished_at?: string
          id?: never
          kind?: string
          ok?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_leagues: { Args: { p_year: number }; Returns: Json }
      claim_update_emails: { Args: { p_cap: number; p_only?: string }; Returns: Json }
      user_for_email: { Args: { p_email: string }; Returns: string | null }
      super_admin_emails: { Args: Record<PropertyKey, never>; Returns: Json }
      count_visit: { Args: { p_ad: string; p_steps: Json }; Returns: boolean }
      admin_visits: { Args: Record<PropertyKey, never>; Returns: Json }
      allow_try: { Args: { p_key: string; p_limit: number; p_seconds: number }; Returns: boolean }
      join_league: {
        Args: { p_code: string; p_manager: string; p_team: string; p_user: string }
        Returns: string
      }
      claim_recap_emails: {
        Args: { p_limit?: number; p_recap: string }
        Returns: Json
      }
      league_lock_at: { Args: { p_league: string }; Returns: string }
      submit_roster: {
        Args: {
          p_actor: string
          p_entry: string
          p_slots: Json
        }
        Returns: undefined
      }
      trigger_sync: { Args: Record<PropertyKey, never>; Returns: undefined }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      course_schedules: {
        Row: {
          class_date: string
          course_id: string
          created_at: string
          end_time: string | null
          id: string
          start_time: string
        }
        Insert: {
          class_date: string
          course_id: string
          created_at?: string
          end_time?: string | null
          id?: string
          start_time: string
        }
        Update: {
          class_date?: string
          course_id?: string
          created_at?: string
          end_time?: string | null
          id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_schedules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          cover_url: string | null
          created_at: string
          currency: string
          description: string | null
          end_date: string | null
          id: string
          instructor_id: string | null
          is_active: boolean
          level: string
          price: number
          price_usd: number | null
          title: string
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          end_date?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          level: string
          price?: number
          price_usd?: number | null
          title: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          end_date?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          level?: string
          price?: number
          price_usd?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_class_page: {
        Row: {
          badge_text: string
          eyebrow: string
          id: string
          subtitle: string
          title: string
          title_highlight: string
          updated_at: string
        }
        Insert: {
          badge_text?: string
          eyebrow?: string
          id?: string
          subtitle?: string
          title?: string
          title_highlight?: string
          updated_at?: string
        }
        Update: {
          badge_text?: string
          eyebrow?: string
          id?: string
          subtitle?: string
          title?: string
          title_highlight?: string
          updated_at?: string
        }
        Relationships: []
      }
      custom_class_schedules: {
        Row: {
          class_date: string
          created_at: string
          custom_class_id: string
          end_time: string
          id: string
          start_time: string
        }
        Insert: {
          class_date: string
          created_at?: string
          custom_class_id: string
          end_time: string
          id?: string
          start_time: string
        }
        Update: {
          class_date?: string
          created_at?: string
          custom_class_id?: string
          end_time?: string
          id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_class_schedules_custom_class_id_fkey"
            columns: ["custom_class_id"]
            isOneToOne: false
            referencedRelation: "custom_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_class_steps: {
        Row: {
          body: string
          created_at: string
          display_order: number
          id: string
          show_whatsapp: boolean
          title: string
          topics: string[] | null
        }
        Insert: {
          body: string
          created_at?: string
          display_order?: number
          id?: string
          show_whatsapp?: boolean
          title: string
          topics?: string[] | null
        }
        Update: {
          body?: string
          created_at?: string
          display_order?: number
          id?: string
          show_whatsapp?: boolean
          title?: string
          topics?: string[] | null
        }
        Relationships: []
      }
      custom_class_tiers: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          display_order: number
          featured: boolean
          id: string
          is_active: boolean
          name: string
          price: number
          price_usd: number | null
          sessions_count: number
        }
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          featured?: boolean
          id?: string
          is_active?: boolean
          name: string
          price?: number
          price_usd?: number | null
          sessions_count: number
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          featured?: boolean
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          price_usd?: number | null
          sessions_count?: number
        }
        Relationships: []
      }
      custom_classes: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          id: string
          meet_link: string | null
          paid_at: string | null
          payment_provider: string | null
          payment_reference: string | null
          paypal_capture_id: string | null
          paypal_order_id: string | null
          platform: string
          price: number
          price_usd: number | null
          status: string
          student_id: string
          title: string
          wompi_transaction_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          meet_link?: string | null
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          platform?: string
          price?: number
          price_usd?: number | null
          status?: string
          student_id: string
          title: string
          wompi_transaction_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          meet_link?: string | null
          paid_at?: string | null
          payment_provider?: string | null
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          platform?: string
          price?: number
          price_usd?: number | null
          status?: string
          student_id?: string
          title?: string
          wompi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_classes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_classes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_class_members: {
        Row: {
          class_id: string
          id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          class_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "group_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_class_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_classes: {
        Row: {
          course_id: string | null
          created_at: string
          description: string | null
          id: string
          instructor_id: string | null
          is_active: boolean
          slug: string
          title: string
        }
        Insert: {
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          slug: string
          title: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          slug?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_classes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_classes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      installments: {
        Row: {
          amount_in_cents: number
          attempt_count: number
          created_at: string
          due_date: string
          id: string
          installment_number: number
          last_attempt_at: string | null
          paid_at: string | null
          payment_plan_id: string
          payment_reference: string | null
          paypal_capture_id: string | null
          paypal_order_id: string | null
          status: string
          wompi_transaction_id: string | null
        }
        Insert: {
          amount_in_cents: number
          attempt_count?: number
          created_at?: string
          due_date: string
          id?: string
          installment_number: number
          last_attempt_at?: string | null
          paid_at?: string | null
          payment_plan_id: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          status?: string
          wompi_transaction_id?: string | null
        }
        Update: {
          amount_in_cents?: number
          attempt_count?: number
          created_at?: string
          due_date?: string
          id?: string
          installment_number?: number
          last_attempt_at?: string | null
          paid_at?: string | null
          payment_plan_id?: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          status?: string
          wompi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "installments_payment_plan_id_fkey"
            columns: ["payment_plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      instructors: {
        Row: {
          bio: string | null
          created_at: string
          display_order: number
          full_name: string
          id: string
          instagram_url: string | null
          is_active: boolean
          photo_url: string | null
          specialty: string | null
          youtube_url: string | null
        }
        Insert: {
          bio?: string | null
          created_at?: string
          display_order?: number
          full_name: string
          id?: string
          instagram_url?: string | null
          is_active?: boolean
          photo_url?: string | null
          specialty?: string | null
          youtube_url?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          display_order?: number
          full_name?: string
          id?: string
          instagram_url?: string | null
          is_active?: boolean
          photo_url?: string | null
          specialty?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      legal_pages: {
        Row: {
          content: string
          id: string
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          content?: string
          id?: string
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          id?: string
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      material_purchases: {
        Row: {
          id: string
          material_id: string
          payment_provider: string
          payment_reference: string | null
          paypal_capture_id: string | null
          paypal_order_id: string | null
          purchased_at: string
          status: string
          user_id: string
          wompi_transaction_id: string | null
        }
        Insert: {
          id?: string
          material_id: string
          payment_provider?: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          purchased_at?: string
          status?: string
          user_id: string
          wompi_transaction_id?: string | null
        }
        Update: {
          id?: string
          material_id?: string
          payment_provider?: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          purchased_at?: string
          status?: string
          user_id?: string
          wompi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_purchases_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          cover_url: string | null
          created_at: string
          currency: string
          description: string | null
          file_path: string | null
          file_size_bytes: number | null
          id: string
          is_active: boolean
          page_count: number | null
          preview_pages: number
          preview_status: string
          preview_url: string | null
          price: number
          price_usd: number | null
          title: string
          type: string
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          id?: string
          is_active?: boolean
          page_count?: number | null
          preview_pages?: number
          preview_status?: string
          preview_url?: string | null
          price?: number
          price_usd?: number | null
          title: string
          type?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          id?: string
          is_active?: boolean
          page_count?: number | null
          preview_pages?: number
          preview_status?: string
          preview_url?: string | null
          price?: number
          price_usd?: number | null
          title?: string
          type?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      payment_plans: {
        Row: {
          created_at: string
          currency: string
          customer_email: string
          id: string
          installment_amount_cents: number
          installments_count: number
          payment_provider: string
          paypal_vault_id: string | null
          status: string
          subscription_id: string
          wompi_payment_source_id: string | null
        }
        Insert: {
          created_at?: string
          currency?: string
          customer_email: string
          id?: string
          installment_amount_cents: number
          installments_count: number
          payment_provider?: string
          paypal_vault_id?: string | null
          status?: string
          subscription_id: string
          wompi_payment_source_id?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          customer_email?: string
          id?: string
          installment_amount_cents?: number
          installments_count?: number
          payment_provider?: string
          paypal_vault_id?: string | null
          status?: string
          subscription_id?: string
          wompi_payment_source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_plans_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          role: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
      recordings: {
        Row: {
          audio_url: string | null
          duration_seconds: number | null
          frequency: number | null
          id: string
          note: string | null
          notes_detected: string[] | null
          recorded_at: string | null
          user_id: string
        }
        Insert: {
          audio_url?: string | null
          duration_seconds?: number | null
          frequency?: number | null
          id?: string
          note?: string | null
          notes_detected?: string[] | null
          recorded_at?: string | null
          user_id: string
        }
        Update: {
          audio_url?: string | null
          duration_seconds?: number | null
          frequency?: number | null
          id?: string
          note?: string | null
          notes_detected?: string[] | null
          recorded_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recordings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          course_id: string
          created_at: string
          ends_at: string
          id: string
          meet_link: string | null
          platform: string
          starts_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          ends_at: string
          id?: string
          meet_link?: string | null
          platform?: string
          starts_at: string
        }
        Update: {
          course_id?: string
          created_at?: string
          ends_at?: string
          id?: string
          meet_link?: string | null
          platform?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          contact_email: string
          id: string
          instagram_url: string | null
          updated_at: string
          whatsapp_number: string
          youtube_url: string | null
        }
        Insert: {
          contact_email?: string
          id?: string
          instagram_url?: string | null
          updated_at?: string
          whatsapp_number?: string
          youtube_url?: string | null
        }
        Update: {
          contact_email?: string
          id?: string
          instagram_url?: string | null
          updated_at?: string
          whatsapp_number?: string
          youtube_url?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          course_id: string
          created_at: string
          expires_at: string | null
          id: string
          payment_provider: string
          payment_reference: string | null
          paypal_capture_id: string | null
          paypal_order_id: string | null
          starts_at: string
          status: string
          user_id: string
          wompi_transaction_id: string | null
        }
        Insert: {
          course_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          payment_provider?: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          starts_at?: string
          status?: string
          user_id: string
          wompi_transaction_id?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          payment_provider?: string
          payment_reference?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          starts_at?: string
          status?: string
          user_id?: string
          wompi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      technique_groups: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      technique_items: {
        Row: {
          created_at: string
          display_order: number
          group_id: string
          icon_name: string
          id: string
          title: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          group_id: string
          icon_name?: string
          id?: string
          title: string
        }
        Update: {
          created_at?: string
          display_order?: number
          group_id?: string
          icon_name?: string
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "technique_items_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "technique_groups"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_class_member: { Args: { p_class_id: string }; Returns: boolean }
      owns_material: { Args: { p_material_id: string }; Returns: boolean }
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

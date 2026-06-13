export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      courses: {
        Row: {
          cover_url: string | null
          created_at: string
          currency: string
          description: string | null
          id: string
          instructor_id: string | null
          is_active: boolean
          level: string
          price: number
          title: string
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          level: string
          price: number
          title: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          level?: string
          price?: number
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          role: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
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
        Relationships: []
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
        Relationships: []
      }
      group_classes: {
        Row: {
          id: string
          title: string
          description: string | null
          instructor_id: string | null
          slug: string
          is_active: boolean
          course_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          instructor_id?: string | null
          slug: string
          is_active?: boolean
          course_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          instructor_id?: string | null
          slug?: string
          is_active?: boolean
          course_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      group_class_members: {
        Row: {
          id: string
          class_id: string
          user_id: string
          joined_at: string
        }
        Insert: {
          id?: string
          class_id: string
          user_id: string
          joined_at?: string
        }
        Update: {
          id?: string
          class_id?: string
          user_id?: string
          joined_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          course_id: string
          created_at: string
          expires_at: string | null
          id: string
          paypal_order_id: string | null
          starts_at: string
          status: string
          user_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          paypal_order_id?: string | null
          starts_at?: string
          status?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          paypal_order_id?: string | null
          starts_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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

export type Tables<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Row"]

export type TablesInsert<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Insert"]

export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T]["Update"]

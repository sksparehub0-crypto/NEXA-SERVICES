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
      booking_status_history: {
        Row: {
          booking_id: string
          changed_by: string | null
          created_at: string
          id: string
          note: string | null
          status: Database["public"]["Enums"]["booking_status"]
        }
        Insert: {
          booking_id: string
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          status: Database["public"]["Enums"]["booking_status"]
        }
        Update: {
          booking_id?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
        }
        Relationships: [
          {
            foreignKeyName: "booking_status_history_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          area: string | null
          booking_date: string
          booking_slot: Database["public"]["Enums"]["booking_slot"]
          city: string | null
          country: string | null
          created_at: string
          cross_road: string | null
          customer_email: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string
          eta: string | null
          floor_room: string | null
          full_address: string
          house_number: string | null
          id: string
          landmark: string | null
          latitude: number | null
          longitude: number | null
          main_road: string | null
          notes: string | null
          order_id: string
          postal_code: string | null
          service_id: string
          service_name: string
          state: string | null
          status: Database["public"]["Enums"]["booking_status"]
          technician_id: string | null
          updated_at: string
        }
        Insert: {
          area?: string | null
          booking_date: string
          booking_slot: Database["public"]["Enums"]["booking_slot"]
          city?: string | null
          country?: string | null
          created_at?: string
          cross_road?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone: string
          eta?: string | null
          floor_room?: string | null
          full_address: string
          house_number?: string | null
          id?: string
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          main_road?: string | null
          notes?: string | null
          order_id?: string
          postal_code?: string | null
          service_id: string
          service_name: string
          state?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          technician_id?: string | null
          updated_at?: string
        }
        Update: {
          area?: string | null
          booking_date?: string
          booking_slot?: Database["public"]["Enums"]["booking_slot"]
          city?: string | null
          country?: string | null
          created_at?: string
          cross_road?: string | null
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          eta?: string | null
          floor_room?: string | null
          full_address?: string
          house_number?: string | null
          id?: string
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          main_road?: string | null
          notes?: string | null
          order_id?: string
          postal_code?: string | null
          service_id?: string
          service_name?: string
          state?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          technician_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "technicians"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_logs: {
        Row: {
          booking_id: string | null
          channel: string
          created_at: string
          id: string
          message_type: string
          payload: Json | null
          recipient: string
          status: string
        }
        Insert: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          message_type: string
          payload?: Json | null
          recipient: string
          status?: string
        }
        Update: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          message_type?: string
          payload?: Json | null
          recipient?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_logs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      company_phones: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string | null
          phone: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          phone: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          phone?: string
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
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          approved: boolean
          avatar_url: string | null
          created_at: string
          customer_email: string | null
          customer_id: string | null
          customer_name: string
          id: string
          rating: number
          text: string
          verified: boolean
        }
        Insert: {
          approved?: boolean
          avatar_url?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name: string
          id?: string
          rating: number
          text: string
          verified?: boolean
        }
        Update: {
          approved?: boolean
          avatar_url?: string | null
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string
          id?: string
          rating?: number
          text?: string
          verified?: boolean
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          base_price: number
          created_at: string
          description: string | null
          icon: string | null
          id: string
          image_url: string | null
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          base_price?: number
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          base_price?: number
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      system_flags: {
        Row: {
          key: string
          value: Json
        }
        Insert: {
          key: string
          value?: Json
        }
        Update: {
          key?: string
          value?: Json
        }
        Relationships: []
      }
      technicians: {
        Row: {
          active: boolean
          created_at: string
          current_booking_id: string | null
          id: string
          name: string
          phone: string
          photo_url: string | null
          service_id: string | null
          status: Database["public"]["Enums"]["tech_status"]
        }
        Insert: {
          active?: boolean
          created_at?: string
          current_booking_id?: string | null
          id?: string
          name: string
          phone: string
          photo_url?: string | null
          service_id?: string | null
          status?: Database["public"]["Enums"]["tech_status"]
        }
        Update: {
          active?: boolean
          created_at?: string
          current_booking_id?: string | null
          id?: string
          name?: string
          phone?: string
          photo_url?: string | null
          service_id?: string | null
          status?: Database["public"]["Enums"]["tech_status"]
        }
        Relationships: [
          {
            foreignKeyName: "technicians_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_super_admin: { Args: never; Returns: string }
      generate_order_id: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      track_booking: {
        Args: { _order_id: string; _phone: string }
        Returns: {
          booking_date: string
          booking_slot: Database["public"]["Enums"]["booking_slot"]
          created_at: string
          eta: string
          id: string
          order_id: string
          service_name: string
          status: Database["public"]["Enums"]["booking_status"]
          technician_id: string
          updated_at: string
        }[]
      }
      transfer_super_admin: { Args: { _to: string }; Returns: string }
    }
    Enums: {
      app_role: "super_admin" | "admin" | "technician" | "customer"
      booking_slot: "9AM-12PM" | "12PM-3PM" | "3PM-6PM"
      booking_status:
        | "pending"
        | "confirmed"
        | "technician_assigned"
        | "technician_coming"
        | "work_started"
        | "work_in_progress"
        | "work_completed"
        | "cancelled"
      tech_status: "free" | "on_work"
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
    Enums: {
      app_role: ["super_admin", "admin", "technician", "customer"],
      booking_slot: ["9AM-12PM", "12PM-3PM", "3PM-6PM"],
      booking_status: [
        "pending",
        "confirmed",
        "technician_assigned",
        "technician_coming",
        "work_started",
        "work_in_progress",
        "work_completed",
        "cancelled",
      ],
      tech_status: ["free", "on_work"],
    },
  },
} as const

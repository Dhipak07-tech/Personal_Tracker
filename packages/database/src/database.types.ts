export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      work_items: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      plans: {
        Row: {
          id: string;
          user_id: string;
          name: string | null;
          plan_type: 'DAILY' | 'DATE_RANGE';
          start_date: string;
          end_date: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name?: string | null;
          plan_type: 'DAILY' | 'DATE_RANGE';
          start_date: string;
          end_date: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string | null;
          plan_type?: 'DAILY' | 'DATE_RANGE';
          start_date?: string;
          end_date?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      plan_items: {
        Row: {
          id: string;
          plan_id: string;
          work_item_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          work_item_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          plan_id?: string;
          work_item_id?: string;
          created_at?: string;
        };
      };
      scheduled_activities: {
        Row: {
          id: string;
          user_id: string;
          plan_id: string | null;
          work_item_id: string;
          scheduled_date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_id?: string | null;
          work_item_id: string;
          scheduled_date: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan_id?: string | null;
          work_item_id?: string;
          scheduled_date?: string;
          created_at?: string;
        };
      };
      weekly_plans: {
        Row: {
          id: string;
          user_id: string;
          week_start: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          week_start: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          week_start?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      weekly_plan_items: {
        Row: {
          id: string;
          weekly_plan_id: string;
          work_item_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          weekly_plan_id: string;
          work_item_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          weekly_plan_id?: string;
          work_item_id?: string;
          created_at?: string;
        };
      };
      daily_logs: {
        Row: {
          id: string;
          user_id: string;
          work_item_id: string;
          log_date: string;
          duration_minutes: number;
          status: 'not_started' | 'in_progress' | 'completed' | 'not_completed';
          reason: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          work_item_id: string;
          log_date: string;
          duration_minutes?: number;
          status?: 'not_started' | 'in_progress' | 'completed' | 'not_completed';
          reason?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          work_item_id?: string;
          log_date?: string;
          duration_minutes?: number;
          status?: 'not_started' | 'in_progress' | 'completed' | 'not_completed';
          reason?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
  };
}

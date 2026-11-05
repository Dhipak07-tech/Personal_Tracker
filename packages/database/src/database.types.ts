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

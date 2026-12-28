export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string;
          actor_member_id: string | null;
          changes: NonNullable<Json>;
          created_at: string;
          entity_id: string;
          entity_type: string;
          id: number;
          plan_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_member_id?: string | null;
          changes?: NonNullable<Json>;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          id?: never;
          plan_id: string;
        };
        Update: {
          action?: string;
          actor_member_id?: string | null;
          changes?: NonNullable<Json>;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          id?: never;
          plan_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_in_plan";
            columns: ["plan_id", "actor_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "activity_log_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      debt_reminders: {
        Row: {
          created_at: string;
          from_member_id: string;
          id: number;
          plan_id: string;
          to_member_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          from_member_id: string;
          id?: never;
          plan_id: string;
          to_member_id: string;
        };
        Update: {
          created_at?: string;
          from_member_id?: string;
          id?: never;
          plan_id?: string;
          to_member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "debt_reminders_from_in_plan";
            columns: ["plan_id", "from_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "debt_reminders_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "debt_reminders_to_in_plan";
            columns: ["plan_id", "to_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
        ];
      };
      expense_item_members: {
        Row: {
          expense_id: string;
          member_id: string;
          plan_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          expense_id: string;
          member_id: string;
          plan_id: string;
          position: number;
        };
        Update: {
          expense_id?: string;
          member_id?: string;
          plan_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "expense_item_members_item";
            columns: ["plan_id", "expense_id", "position"];
            isOneToOne: false;
            referencedRelation: "expense_items";
            referencedColumns: ["plan_id", "expense_id", "position"];
          },
          {
            foreignKeyName: "expense_item_members_member";
            columns: ["plan_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_item_members_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_items: {
        Row: {
          amount_minor: number;
          expense_id: string;
          kind: string;
          name: string;
          plan_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          expense_id: string;
          kind?: string;
          name: string;
          plan_id: string;
          position: number;
        };
        Update: {
          amount_minor?: number;
          expense_id?: string;
          kind?: string;
          name?: string;
          plan_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "expense_items_expense";
            columns: ["plan_id", "expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_items_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_payers: {
        Row: {
          amount_minor: number;
          expense_id: string;
          member_id: string;
          plan_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          expense_id: string;
          member_id: string;
          plan_id: string;
        };
        Update: {
          amount_minor?: number;
          expense_id?: string;
          member_id?: string;
          plan_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expense_payers_expense";
            columns: ["plan_id", "expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_payers_member";
            columns: ["plan_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_payers_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_splits: {
        Row: {
          amount_minor: number;
          expense_id: string;
          member_id: string;
          plan_id: string;
          weight: number | null;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          expense_id: string;
          member_id: string;
          plan_id: string;
          weight?: number | null;
        };
        Update: {
          amount_minor?: number;
          expense_id?: string;
          member_id?: string;
          plan_id?: string;
          weight?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "expense_splits_expense";
            columns: ["plan_id", "expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_splits_member";
            columns: ["plan_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expense_splits_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount_minor: number;
          category: string;
          created_at: string;
          created_by_member_id: string;
          deleted_at: string | null;
          deleted_by_member_id: string | null;
          description: string;
          id: string;
          notes: string | null;
          plan_id: string;
          receipt_path: string | null;
          recurring_id: string | null;
          spent_on: string;
          split_method: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          category: string;
          created_at?: string;
          created_by_member_id: string;
          deleted_at?: string | null;
          deleted_by_member_id?: string | null;
          description: string;
          id: string;
          notes?: string | null;
          plan_id: string;
          receipt_path?: string | null;
          recurring_id?: string | null;
          spent_on: string;
          split_method: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          amount_minor?: number;
          category?: string;
          created_at?: string;
          created_by_member_id?: string;
          deleted_at?: string | null;
          deleted_by_member_id?: string | null;
          description?: string;
          id?: string;
          notes?: string | null;
          plan_id?: string;
          receipt_path?: string | null;
          recurring_id?: string | null;
          spent_on?: string;
          split_method?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_creator_in_plan";
            columns: ["plan_id", "created_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expenses_deleter_in_plan";
            columns: ["plan_id", "deleted_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "expenses_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_recurring_in_plan";
            columns: ["plan_id", "recurring_id"];
            isOneToOne: false;
            referencedRelation: "recurring_expenses";
            referencedColumns: ["plan_id", "id"];
          },
        ];
      };
      friend_requests: {
        Row: {
          created_at: string;
          decided_at: string | null;
          from_id: string;
          id: string;
          status: string;
          to_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          from_id: string;
          id?: string;
          status?: string;
          to_id: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          from_id?: string;
          id?: string;
          status?: string;
          to_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friend_requests_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friend_requests_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friend_settings: {
        Row: {
          code: string;
          person_id: string;
          takes_requests: boolean;
        };
        ComputedFields: never;
        Insert: {
          code?: string;
          person_id: string;
          takes_requests?: boolean;
        };
        Update: {
          code?: string;
          person_id?: string;
          takes_requests?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "friend_settings_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          person_a: string;
          person_b: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          person_a: string;
          person_b: string;
        };
        Update: {
          created_at?: string;
          person_a?: string;
          person_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_person_a_fkey";
            columns: ["person_a"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_person_b_fkey";
            columns: ["person_b"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      join_requests: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by_member_id: string | null;
          id: string;
          invite_id: string;
          member_id: string | null;
          plan_id: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_member_id?: string | null;
          id?: string;
          invite_id: string;
          member_id?: string | null;
          plan_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_member_id?: string | null;
          id?: string;
          invite_id?: string;
          member_id?: string | null;
          plan_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "join_requests_decider_in_plan";
            columns: ["plan_id", "decided_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "join_requests_invite_in_plan";
            columns: ["plan_id", "invite_id"];
            isOneToOne: false;
            referencedRelation: "plan_invites";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "join_requests_member_in_plan";
            columns: ["plan_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "join_requests_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "join_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_settings: {
        Row: {
          expenses_bell: boolean;
          expenses_push: boolean;
          payments_bell: boolean;
          payments_push: boolean;
          reminders_bell: boolean;
          reminders_push: boolean;
          requests_bell: boolean;
          requests_push: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          expenses_bell?: boolean;
          expenses_push?: boolean;
          payments_bell?: boolean;
          payments_push?: boolean;
          reminders_bell?: boolean;
          reminders_push?: boolean;
          requests_bell?: boolean;
          requests_push?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          expenses_bell?: boolean;
          expenses_push?: boolean;
          payments_bell?: boolean;
          payments_push?: boolean;
          reminders_bell?: boolean;
          reminders_push?: boolean;
          requests_bell?: boolean;
          requests_push?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          entity_id: string;
          facts: NonNullable<Json>;
          id: number;
          in_bell: boolean;
          kind: string;
          plan_id: string | null;
          push_claimed_at: string | null;
          push_state: string;
          read_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          entity_id: string;
          facts?: NonNullable<Json>;
          id?: never;
          in_bell: boolean;
          kind: string;
          plan_id?: string | null;
          push_claimed_at?: string | null;
          push_state: string;
          read_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          entity_id?: string;
          facts?: NonNullable<Json>;
          id?: never;
          in_bell?: boolean;
          kind?: string;
          plan_id?: string | null;
          push_claimed_at?: string | null;
          push_state?: string;
          read_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_invites: {
        Row: {
          created_at: string;
          created_by_member_id: string;
          ending: string | null;
          expires_at: string;
          id: string;
          max_people: number | null;
          name: string | null;
          plan_id: string;
          revoked_at: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by_member_id: string;
          ending?: string | null;
          expires_at: string;
          id?: string;
          max_people?: number | null;
          name?: string | null;
          plan_id: string;
          revoked_at?: string | null;
          token_hash: string;
        };
        Update: {
          created_at?: string;
          created_by_member_id?: string;
          ending?: string | null;
          expires_at?: string;
          id?: string;
          max_people?: number | null;
          name?: string | null;
          plan_id?: string;
          revoked_at?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_invites_creator_in_plan";
            columns: ["plan_id", "created_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "plan_invites_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_member_invites: {
        Row: {
          claimed_member_id: string | null;
          created_at: string;
          created_by_member_id: string;
          decided_at: string | null;
          expires_at: string;
          id: string;
          person_id: string;
          plan_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          claimed_member_id?: string | null;
          created_at?: string;
          created_by_member_id: string;
          decided_at?: string | null;
          expires_at?: string;
          id?: string;
          person_id: string;
          plan_id: string;
          status?: string;
        };
        Update: {
          claimed_member_id?: string | null;
          created_at?: string;
          created_by_member_id?: string;
          decided_at?: string | null;
          expires_at?: string;
          id?: string;
          person_id?: string;
          plan_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_member_invites_claimed_in_plan";
            columns: ["plan_id", "claimed_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "plan_member_invites_creator_in_plan";
            columns: ["plan_id", "created_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "plan_member_invites_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "plan_member_invites_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_members: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string;
          id: string;
          plan_id: string;
          position: number;
          role: string;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name: string;
          id?: string;
          plan_id: string;
          position: number;
          role?: string;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          plan_id?: string;
          position?: number;
          role?: string;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "plan_members_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "plan_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      plans: {
        Row: {
          created_at: string;
          created_by: string | null;
          currency: string;
          emoji: string;
          id: string;
          last_activity_at: string;
          name: string;
          status: string;
          trashed_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          currency: string;
          emoji: string;
          id?: string;
          last_activity_at?: string;
          name: string;
          status?: string;
          trashed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          emoji?: string;
          id?: string;
          last_activity_at?: string;
          name?: string;
          status?: string;
          trashed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plans_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          theme: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          theme?: string;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          theme?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_sent_at: string | null;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_sent_at?: string | null;
          p256dh: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_sent_at?: string | null;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      recurring_expenses: {
        Row: {
          amount_minor: number;
          anchor_on: string;
          category: string;
          created_at: string;
          created_by_member_id: string;
          description: string;
          frequency: string;
          id: string;
          items: Json | null;
          next_on: string;
          notes: string | null;
          pause_reason: string | null;
          paused_at: string | null;
          payers: NonNullable<Json>;
          plan_id: string;
          split: NonNullable<Json>;
          split_method: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          anchor_on: string;
          category: string;
          created_at?: string;
          created_by_member_id: string;
          description: string;
          frequency: string;
          id?: string;
          items?: Json | null;
          next_on: string;
          notes?: string | null;
          pause_reason?: string | null;
          paused_at?: string | null;
          payers: NonNullable<Json>;
          plan_id: string;
          split: NonNullable<Json>;
          split_method: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          amount_minor?: number;
          anchor_on?: string;
          category?: string;
          created_at?: string;
          created_by_member_id?: string;
          description?: string;
          frequency?: string;
          id?: string;
          items?: Json | null;
          next_on?: string;
          notes?: string | null;
          pause_reason?: string | null;
          paused_at?: string | null;
          payers?: NonNullable<Json>;
          plan_id?: string;
          split?: NonNullable<Json>;
          split_method?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_creator_in_plan";
            columns: ["plan_id", "created_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "recurring_expenses_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      settlements: {
        Row: {
          amount_minor: number;
          created_at: string;
          created_by_member_id: string;
          decided_at: string | null;
          decided_by_member_id: string | null;
          from_member_id: string;
          id: string;
          plan_id: string;
          status: string;
          to_member_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          created_at?: string;
          created_by_member_id: string;
          decided_at?: string | null;
          decided_by_member_id?: string | null;
          from_member_id: string;
          id: string;
          plan_id: string;
          status: string;
          to_member_id: string;
        };
        Update: {
          amount_minor?: number;
          created_at?: string;
          created_by_member_id?: string;
          decided_at?: string | null;
          decided_by_member_id?: string | null;
          from_member_id?: string;
          id?: string;
          plan_id?: string;
          status?: string;
          to_member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "settlements_creator_in_plan";
            columns: ["plan_id", "created_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "settlements_decider_in_plan";
            columns: ["plan_id", "decided_by_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "settlements_payer_in_plan";
            columns: ["plan_id", "from_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
          {
            foreignKeyName: "settlements_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_receiver_in_plan";
            columns: ["plan_id", "to_member_id"];
            isOneToOne: false;
            referencedRelation: "plan_members";
            referencedColumns: ["plan_id", "id"];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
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
      add_pending_member: { Args: { name: string; plan_id: string }; Returns: string };
      am_i_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      answer_friend_request: { Args: { accept: boolean; request_id: string }; Returns: undefined };
      answer_plan_invite: { Args: { accept: boolean; invite_id: string }; Returns: string };
      answer_settlement: {
        Args: { arrived: boolean; plan_id: string; settlement_id: string };
        Returns: undefined;
      };
      approve_join_request: {
        Args: { claimed_member_id?: string; plan_id: string; request_id: string };
        Returns: undefined;
      };
      archive_plan: { Args: { plan_id: string }; Returns: undefined };
      ask_by_friend_code: { Args: { friend_code: string }; Returns: boolean };
      ask_to_be_friends: { Args: { person_id: string }; Returns: string };
      block_person: { Args: { person_id: string }; Returns: undefined };
      cancel_friend_request: { Args: { request_id: string }; Returns: undefined };
      cancel_join_request: { Args: { request_id: string }; Returns: undefined };
      cancel_person_invite: { Args: { invite_id: string; plan_id: string }; Returns: undefined };
      cancel_settlement: { Args: { plan_id: string; settlement_id: string }; Returns: undefined };
      claim_alert_email: { Args: Record<PropertyKey, never>; Returns: Json };
      claim_pushes: {
        Args: { deliveries?: number };
        Returns: {
          auth: string;
          endpoint: string;
          entity_id: string;
          facts: Json;
          kind: string;
          notification_id: number;
          p256dh: string;
          plan_id: string;
        }[];
      };
      create_expense: {
        Args: {
          amount_minor: number;
          category: string;
          description: string;
          expense_id: string;
          items?: Json;
          notes?: string;
          payers: Json;
          plan_id: string;
          receipt_path?: string;
          repeats?: string;
          spent_on: string;
          split: Json;
          split_method: string;
        };
        Returns: undefined;
      };
      create_invite: {
        Args: { days: number; max_people?: number; name?: string; plan_id: string };
        Returns: string;
      };
      create_plan: { Args: { currency: string; emoji: string; name: string }; Returns: string };
      delete_expense: { Args: { expense_id: string; plan_id: string }; Returns: undefined };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      delete_plan: { Args: { plan_id: string }; Returns: undefined };
      delete_plan_forever: { Args: { plan_id: string }; Returns: undefined };
      delete_recurring_expense: {
        Args: { plan_id: string; recurring_id: string };
        Returns: undefined;
      };
      find_same_ticket: {
        Args: { mark: string; plan_id: string };
        Returns: {
          amount_minor: number;
          category: string;
          created_at: string;
          created_by_member_id: string;
          deleted_at: string | null;
          deleted_by_member_id: string | null;
          description: string;
          id: string;
          notes: string | null;
          plan_id: string;
          receipt_path: string | null;
          recurring_id: string | null;
          spent_on: string;
          split_method: string;
          updated_at: string;
          version: number;
        }[];
        SetofOptions: {
          from: "*";
          to: "expenses";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      finish_pushes: {
        Args: {
          delivered: string[];
          failed: number[];
          gone: string[];
          retry: number[];
          sent: number[];
        };
        Returns: undefined;
      };
      finish_receipt_scan: {
        Args: {
          input_tokens?: number;
          model?: string;
          outcome: string;
          output_tokens?: number;
          scan_id: string;
        };
        Returns: undefined;
      };
      forget_old_notifications: { Args: Record<PropertyKey, never>; Returns: number };
      forget_push_subscription: { Args: { endpoint?: string }; Returns: undefined };
      friend_suggestions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          last_plan: string;
          name: string;
          photo_path: string;
          plans_in_common: number;
          request_id: string;
        }[];
      };
      invite_person: {
        Args: { claimed_member_id?: string; person_id: string; plan_id: string };
        Returns: string;
      };
      leave_plan: { Args: { plan_id: string }; Returns: undefined };
      list_invites: {
        Args: { plan_id: string };
        Returns: {
          created_at: string;
          created_by: string;
          creator_id: string;
          ending: string;
          expires_at: string;
          id: string;
          max_people: number;
          name: string;
          people: number;
        }[];
      };
      mark_notifications_read: { Args: Record<PropertyKey, never>; Returns: undefined };
      member_account: {
        Args: { max_lines: number; member_id: string; plan_id: string };
        Returns: {
          category: string;
          description: string;
          happened_at: string;
          happened_on: string;
          id: string;
          kind: string;
          net_minor: number;
          other_member_id: string;
          paid_minor: number;
          part_minor: number;
        }[];
      };
      my_blocks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          blocked_at: string;
          id: string;
          name: string;
        }[];
      };
      my_friend_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: string;
          is_mine: boolean;
          name: string;
          person_id: string;
          photo_path: string;
          plans_in_common: number;
        }[];
      };
      my_friend_settings: {
        Args: Record<PropertyKey, never>;
        Returns: {
          code: string;
          takes_requests: boolean;
        }[];
      };
      my_friends: {
        Args: Record<PropertyKey, never>;
        Returns: {
          friends_since: string;
          id: string;
          name: string;
          photo_path: string;
        }[];
      };
      my_join_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          emoji: string;
          id: string;
          plan_name: string;
          requested_at: string;
        }[];
      };
      my_plan_invites: {
        Args: Record<PropertyKey, never>;
        Returns: {
          claims: string;
          created_at: string;
          emoji: string;
          id: string;
          invited_by: string;
          photo_path: string;
          plan_name: string;
          was_member: boolean;
        }[];
      };
      my_plans: {
        Args: { only_plan?: string };
        Returns: {
          created_at: string;
          created_by: string;
          currency: string;
          emoji: string;
          has_movements: boolean;
          id: string;
          join_requests: Json;
          last_activity_at: string;
          members: Json;
          my_member_id: string;
          name: string;
          pending_settlements: Json;
          status: string;
          trashed_at: string;
        }[];
      };
      my_scans: {
        Args: Record<PropertyKey, never>;
        Returns: {
          monthly: number;
          refusal: string;
          remaining: number;
        }[];
      };
      open_friend_code: {
        Args: { friend_code: string };
        Returns: {
          name: string;
          photo_path: string;
          state: string;
        }[];
      };
      open_invite: {
        Args: { token: string };
        Returns: {
          emoji: string;
          invited_by: string;
          plan_id: string;
          plan_name: string;
          state: string;
        }[];
      };
      pause_recurring_expense: {
        Args: { plan_id: string; recurring_id: string };
        Returns: undefined;
      };
      people_to_invite: {
        Args: { plan_id: string };
        Returns: {
          id: string;
          invite_id: string;
          is_friend: boolean;
          name: string;
          photo_path: string;
          state: string;
          was_member: boolean;
        }[];
      };
      person_profile: {
        Args: { person_id: string };
        Returns: {
          friends_since: string;
          name: string;
          photo_path: string;
          plans: Json;
          request_id: string;
          state: string;
          takes_requests: boolean;
        }[];
      };
      platform_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      record_daily_run: { Args: { report: Json }; Returns: undefined };
      record_settlement: {
        Args: {
          amount_minor: number;
          from_member_id: string;
          plan_id: string;
          settlement_id: string;
          to_member_id: string;
        };
        Returns: string;
      };
      reject_join_request: { Args: { plan_id: string; request_id: string }; Returns: undefined };
      release_alert_email: {
        Args: { alert_ids: number[]; claimed_at: string };
        Returns: undefined;
      };
      remind_debt: { Args: { member_id: string; plan_id: string }; Returns: string };
      remove_friend: { Args: { person_id: string }; Returns: undefined };
      remove_member: { Args: { member_id: string; plan_id: string }; Returns: undefined };
      rename_pending_member: {
        Args: { member_id: string; name: string; plan_id: string };
        Returns: undefined;
      };
      renew_friend_code: { Args: Record<PropertyKey, never>; Returns: string };
      reopen_plan: { Args: { plan_id: string }; Returns: undefined };
      request_to_join: { Args: { token: string }; Returns: boolean };
      resolve_platform_alert: { Args: { alert_id: number }; Returns: undefined };
      restore_expense: { Args: { expense_id: string; plan_id: string }; Returns: undefined };
      restore_plan: { Args: { plan_id: string }; Returns: undefined };
      resume_recurring_expense: {
        Args: { plan_id: string; recurring_id: string };
        Returns: undefined;
      };
      resume_scans: { Args: Record<PropertyKey, never>; Returns: undefined };
      revoke_invite: { Args: { invite_id: string; plan_id: string }; Returns: undefined };
      run_daily_tasks: { Args: Record<PropertyKey, never>; Returns: Json };
      save_notification_settings: {
        Args: {
          expenses_bell: boolean;
          expenses_push: boolean;
          payments_bell: boolean;
          payments_push: boolean;
          reminders_bell: boolean;
          reminders_push: boolean;
          requests_bell: boolean;
          requests_push: boolean;
        };
        Returns: undefined;
      };
      save_push_subscription: {
        Args: { auth_secret: string; endpoint: string; p256dh: string };
        Returns: undefined;
      };
      set_member_role: {
        Args: { member_id: string; plan_id: string; role: string };
        Returns: undefined;
      };
      set_takes_requests: { Args: { takes: boolean }; Returns: undefined };
      start_receipt_scan: { Args: { plan_id: string }; Returns: string };
      unblock_person: { Args: { person_id: string }; Returns: undefined };
      update_expense: {
        Args: {
          amount_minor: number;
          category: string;
          description: string;
          expense_id: string;
          items?: Json;
          notes?: string;
          payers: Json;
          plan_id: string;
          receipt_path?: string;
          spent_on: string;
          split: Json;
          split_method: string;
          version: number;
        };
        Returns: undefined;
      };
      update_plan: {
        Args: { currency: string; emoji: string; name: string; plan_id: string };
        Returns: undefined;
      };
      update_recurring_expense: {
        Args: {
          amount_minor: number;
          category: string;
          description: string;
          frequency: string;
          items?: Json;
          next_on: string;
          notes?: string;
          payers: Json;
          plan_id: string;
          recurring_id: string;
          split: Json;
          split_method: string;
          version: number;
        };
        Returns: undefined;
      };
      update_scan_settings: {
        Args: { daily_total: number; is_on: boolean; monthly_per_person: number };
        Returns: undefined;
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;

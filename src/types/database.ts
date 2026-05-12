/**
 * Typed shape for Supabase PostgREST — aligns with supabase/migrations/20250511000000_init.sql.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      families: {
        Row: {
          id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      family_members: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["family_role"];
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["family_role"];
          created_at?: string;
        };
        Update: {
          id?: string;
          family_id?: string;
          user_id?: string;
          role?: Database["public"]["Enums"]["family_role"];
          created_at?: string;
        };
        Relationships: [];
      };
      family_branches: {
        Row: {
          id: string;
          family_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          name: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["family_branches"]["Insert"]>;
        Relationships: [];
      };
      family_branch_members: {
        Row: {
          id: string;
          family_id: string;
          branch_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          branch_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["family_branch_members"]["Insert"]>;
        Relationships: [];
      };
      persons: {
        Row: {
          id: string;
          family_id: string;
          primary_branch_id: string | null;
          first_name: string;
          middle_name: string | null;
          last_name: string;
          family_name: string | null;
          preferred_name: string | null;
          full_name_display: string | null;
          maiden_name: string | null;
          nickname: string | null;
          gender: string | null;
          pronouns: string | null;
          living_status: Database["public"]["Enums"]["living_status"];
          birth_date: string | null;
          birth_date_precision: string | null;
          death_date: string | null;
          death_date_precision: string | null;
          birth_place: string | null;
          death_place: string | null;
          phone_number: string | null;
          email: string | null;
          address: string | null;
          short_bio: string | null;
          long_bio: string | null;
          profile_photo_url: string | null;
          gallery_media_ids: string[];
          notes_count: number;
          source_count: number;
          visibility_level: Database["public"]["Enums"]["visibility_level"];
          duplicate_candidate_ids: string[];
          created_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          primary_branch_id?: string | null;
          first_name?: string;
          last_name?: string;
          family_name?: string | null;
          middle_name?: string | null;
          preferred_name?: string | null;
          full_name_display?: string | null;
          maiden_name?: string | null;
          nickname?: string | null;
          gender?: string | null;
          pronouns?: string | null;
          living_status?: Database["public"]["Enums"]["living_status"];
          birth_date?: string | null;
          birth_date_precision?: string | null;
          death_date?: string | null;
          death_date_precision?: string | null;
          birth_place?: string | null;
          death_place?: string | null;
          phone_number?: string | null;
          email?: string | null;
          address?: string | null;
          short_bio?: string | null;
          long_bio?: string | null;
          profile_photo_url?: string | null;
          gallery_media_ids?: string[];
          notes_count?: number;
          source_count?: number;
          visibility_level?: Database["public"]["Enums"]["visibility_level"];
          duplicate_candidate_ids?: string[];
          created_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["persons"]["Insert"]>;
        Relationships: [];
      };
      couple_relationships: {
        Row: {
          id: string;
          family_id: string;
          person1_id: string;
          person2_id: string;
          relationship_type: Database["public"]["Enums"]["couple_relationship_type"];
          start_date: string | null;
          end_date: string | null;
          place: string | null;
          status: Database["public"]["Enums"]["couple_status"];
          notes: string | null;
          source_ids: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          person1_id: string;
          person2_id: string;
          relationship_type: Database["public"]["Enums"]["couple_relationship_type"];
          start_date?: string | null;
          end_date?: string | null;
          place?: string | null;
          status?: Database["public"]["Enums"]["couple_status"];
          notes?: string | null;
          source_ids?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["couple_relationships"]["Insert"]>;
        Relationships: [];
      };
      child_parent_relationships: {
        Row: {
          id: string;
          family_id: string;
          child_id: string;
          parent1_id: string | null;
          parent2_id: string | null;
          parent1_lineage_type: Database["public"]["Enums"]["lineage_type"] | null;
          parent2_lineage_type: Database["public"]["Enums"]["lineage_type"] | null;
          household_type: Database["public"]["Enums"]["household_type"];
          notes: string | null;
          source_ids: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          child_id: string;
          parent1_id?: string | null;
          parent2_id?: string | null;
          parent1_lineage_type?: Database["public"]["Enums"]["lineage_type"] | null;
          parent2_lineage_type?: Database["public"]["Enums"]["lineage_type"] | null;
          household_type?: Database["public"]["Enums"]["household_type"];
          notes?: string | null;
          source_ids?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_parent_relationships"]["Insert"]>;
        Relationships: [];
      };
      media: {
        Row: {
          id: string;
          family_id: string;
          owner_type: Database["public"]["Enums"]["media_owner_type"];
          owner_id: string;
          file_url: string;
          thumbnail_url: string | null;
          media_type: string;
          caption: string | null;
          alt_text: string | null;
          taken_at: string | null;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          owner_type: Database["public"]["Enums"]["media_owner_type"];
          owner_id: string;
          file_url: string;
          thumbnail_url?: string | null;
          media_type: string;
          caption?: string | null;
          alt_text?: string | null;
          taken_at?: string | null;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["media"]["Insert"]>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          event_type: string;
          event_date: string | null;
          date_precision: string | null;
          place: string | null;
          description: string | null;
          media_ids: string[];
          source_ids: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          event_type: string;
          event_date?: string | null;
          date_precision?: string | null;
          place?: string | null;
          description?: string | null;
          media_ids?: string[];
          source_ids?: string[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          content: string;
          visibility_level: Database["public"]["Enums"]["visibility_level"];
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          content: string;
          visibility_level?: Database["public"]["Enums"]["visibility_level"];
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notes"]["Insert"]>;
        Relationships: [];
      };
      sources: {
        Row: {
          id: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          title: string;
          source_type: string | null;
          url: string | null;
          citation_text: string | null;
          reliability_score: string | null;
          attachment_media_id: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          entity_type: Database["public"]["Enums"]["entity_kind"];
          entity_id: string;
          title: string;
          source_type?: string | null;
          url?: string | null;
          citation_text?: string | null;
          reliability_score?: string | null;
          attachment_media_id?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sources"]["Insert"]>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          family_id: string;
          actor_id: string | null;
          action_type: Database["public"]["Enums"]["audit_action"];
          target_type: Database["public"]["Enums"]["entity_kind"];
          target_id: string;
          before_json: Json | null;
          after_json: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          actor_id?: string | null;
          action_type: Database["public"]["Enums"]["audit_action"];
          target_type: Database["public"]["Enums"]["entity_kind"];
          target_id: string;
          before_json?: Json | null;
          after_json?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
        Relationships: [];
      };
      invitations: {
        Row: {
          id: string;
          family_id: string;
          email_or_phone: string;
          role: Database["public"]["Enums"]["family_role"];
          status: Database["public"]["Enums"]["invitation_status"];
          invite_token: string;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          accepted_at: string | null;
        };
        Insert: {
          id?: string;
          family_id: string;
          email_or_phone: string;
          role?: Database["public"]["Enums"]["family_role"];
          status?: Database["public"]["Enums"]["invitation_status"];
          invite_token?: string;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          accepted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["invitations"]["Insert"]>;
        Relationships: [];
      };
      person_edit_access_requests: {
        Row: {
          id: string;
          family_id: string;
          person_id: string;
          requester_id: string;
          request_edit: boolean;
          request_delete: boolean;
          message: string | null;
          status: Database["public"]["Enums"]["person_edit_request_status"];
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          person_id: string;
          requester_id: string;
          request_edit?: boolean;
          request_delete?: boolean;
          message?: string | null;
          status?: Database["public"]["Enums"]["person_edit_request_status"];
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["person_edit_access_requests"]["Insert"]>;
        Relationships: [];
      };
      person_edit_grants: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          person_id: string;
          can_edit: boolean;
          can_delete: boolean;
          granted_by: string | null;
          granted_at: string;
          revoked_at: string | null;
          expires_at: string | null;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          person_id: string;
          can_edit?: boolean;
          can_delete?: boolean;
          granted_by?: string | null;
          granted_at?: string;
          revoked_at?: string | null;
          expires_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["person_edit_grants"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_family_with_owner: {
        Args: { p_name: string };
        Returns: string;
      };
      accept_invitation: {
        Args: { p_token: string };
        Returns: string;
      };
      review_person_edit_request: {
        Args: {
          p_request_id: string;
          p_approve: boolean;
          p_grant_edit: boolean;
          p_grant_delete: boolean;
        };
        Returns: undefined;
      };
      cancel_person_edit_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      family_role:
        | "owner"
        | "family_admin"
        | "editor"
        | "contributor"
        | "viewer";
      invitation_status: "pending" | "accepted" | "expired" | "revoked";
      living_status: "living" | "deceased" | "unknown";
      couple_relationship_type:
        | "married_spouse"
        | "unmarried_partner"
        | "engaged_partner"
        | "former_partner"
        | "divorced_partner"
        | "separated_partner"
        | "widowed_partner";
      couple_status: "active" | "ended";
      lineage_type:
        | "biological"
        | "adopted"
        | "step"
        | "guardianship"
        | "foster"
        | "donor"
        | "unknown";
      household_type: "unknown" | "nuclear" | "blended" | "single_parent";
      entity_kind:
        | "person"
        | "couple_relationship"
        | "child_parent_relationship"
        | "media"
        | "note"
        | "source"
        | "event"
        | "family";
      visibility_level:
        | "family"
        | "admin_only"
        | "private_creator"
        | "hidden_living";
      media_owner_type: "person" | "family";
      audit_action:
        | "insert"
        | "update"
        | "delete"
        | "merge"
        | "invite"
        | "accept_invite";
      person_edit_request_status: "pending" | "approved" | "rejected" | "cancelled";
    };
  };
};

export type PersonRow = Database["public"]["Tables"]["persons"]["Row"];
export type MediaRow = Database["public"]["Tables"]["media"]["Row"];
export type FamilyBranchRow = Database["public"]["Tables"]["family_branches"]["Row"];
export type FamilyBranchMemberRow = Database["public"]["Tables"]["family_branch_members"]["Row"];
export type CoupleRow = Database["public"]["Tables"]["couple_relationships"]["Row"];
export type ChildParentRow = Database["public"]["Tables"]["child_parent_relationships"]["Row"];
export type PersonEditGrantRow = Database["public"]["Tables"]["person_edit_grants"]["Row"];
export type PersonEditAccessRequestRow = Database["public"]["Tables"]["person_edit_access_requests"]["Row"];

// API Types matching Django models

export interface Clinician {
  id: number;
  username: string;
  name: string;
  profile_photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Assignment {
  id: number;
  clinician: Clinician;
  patient: Patient;
  created_at: string;
  cleared_at: string | null;
  is_active: boolean;
}

export interface Comment {
  id: number;
  clinician: Clinician;
  text: string;
  created_at: string;
  updated_at: string;
}

export interface ICD10Code {
  code: string;
  description: string;
  section: string;
  parent_code: string | null;
}

export type VisitStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type InteractionType = 'video_visit' | 'diagnosis';

export interface Interaction {
  id: number;
  clinician: Clinician;
  patient: Patient;
  interaction_type: InteractionType;
  data: Record<string, unknown>;
  visit_status: VisitStatus;
  comments: Comment[];
  diagnoses: ICD10Code[];
  created_at: string;
  updated_at: string;
}

export interface InteractionListItem {
  id: number;
  clinician: Clinician;
  patient: Patient;
  interaction_type: InteractionType;
  visit_status: VisitStatus;
  comment_count: number;
  created_at: string;
}

export interface PaginatedResponse<T> {
  page: number;
  page_size: number;
  results: T[];
}

// DRF default pagination format
export interface DRFPaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// Request types
export interface CreateInteractionRequest {
  patient_id: number;
  interaction_type: InteractionType;
  data?: Record<string, unknown>;
  visit_status?: VisitStatus;
  diagnosis_codes?: {
    code: string;
    description?: string;
  }[];
}

export interface CreateCommentRequest {
  text: string;
}

export interface CreateAssignmentRequest {
  clinician_id: number;
  patient_id: number;
}

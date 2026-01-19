import {
  Clinician,
  Patient,
  Assignment,
  Interaction,
  InteractionListItem,
  Comment,
  ICD10Code,
  PaginatedResponse,
  DRFPaginatedResponse,
  CreateInteractionRequest,
  CreateCommentRequest,
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

// Helper to get headers with clinician ID
function getHeaders(clinicianId?: number): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (clinicianId) {
    headers['X-Clinician-ID'] = String(clinicianId);
  }
  return headers;
}

// Generic fetch wrapper with error handling
async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {},
  clinicianId?: number
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getHeaders(clinicianId),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'An error occurred' }));
    throw new Error(error.detail || error.error || 'API Error');
  }

  return response.json();
}

// Clinician API
export const clinicianApi = {
  getAll: async (): Promise<Clinician[]> => {
    const response = await fetchAPI<DRFPaginatedResponse<Clinician>>('/clinicians/');
    return response.results;
  },
  
  getById: (id: number) => fetchAPI<Clinician>(`/clinicians/${id}/`),
  
  getPatients: (clinicianId: number) => 
    fetchAPI<Patient[]>(`/clinicians/${clinicianId}/patients/`),
  
  getInteractions: async (clinicianId: number): Promise<Interaction[]> => {
    const response = await fetchAPI<DRFPaginatedResponse<Interaction>>(`/clinicians/${clinicianId}/interactions/`);
    return response.results;
  },
};

// Patient API
export const patientApi = {
  getAll: async (): Promise<Patient[]> => {
    const response = await fetchAPI<DRFPaginatedResponse<Patient>>('/patients/');
    return response.results;
  },
  
  getById: (id: number) => fetchAPI<Patient>(`/patients/${id}/`),
  
  getClinicians: (patientId: number) =>
    fetchAPI<Clinician[]>(`/patients/${patientId}/clinicians/`),
  
  getInteractions: async (patientId: number): Promise<Interaction[]> => {
    const response = await fetchAPI<DRFPaginatedResponse<Interaction>>(`/patients/${patientId}/interactions/`);
    return response.results;
  },
};

// Assignment API
export const assignmentApi = {
  getAll: async (): Promise<Assignment[]> => {
    const response = await fetchAPI<DRFPaginatedResponse<Assignment>>('/assignments/');
    return response.results;
  },
  
  create: (clinicianId: number, patientId: number) =>
    fetchAPI<Assignment>('/assignments/', {
      method: 'POST',
      body: JSON.stringify({ clinician_id: clinicianId, patient_id: patientId }),
    }),
  
  clear: (assignmentId: number) =>
    fetchAPI<Assignment>(`/assignments/${assignmentId}/clear/`, {
      method: 'POST',
    }),
};

// Interaction API
export const interactionApi = {
  getAll: async (params?: {
    clinician_id?: number;
    patient_id?: number;
    type?: string;
  }): Promise<InteractionListItem[]> => {
    const searchParams = new URLSearchParams();
    if (params?.clinician_id) searchParams.set('clinician_id', String(params.clinician_id));
    if (params?.patient_id) searchParams.set('patient_id', String(params.patient_id));
    if (params?.type) searchParams.set('type', params.type);
    
    const query = searchParams.toString();
    const response = await fetchAPI<DRFPaginatedResponse<InteractionListItem>>(`/interactions/${query ? `?${query}` : ''}`);
    return response.results;
  },
  
  getById: (id: number) => fetchAPI<Interaction>(`/interactions/${id}/`),
  
  create: (data: CreateInteractionRequest, clinicianId: number) =>
    fetchAPI<Interaction>('/interactions/', {
      method: 'POST',
      body: JSON.stringify(data),
    }, clinicianId),
  
  updateStatus: (id: number, status: string) =>
    fetchAPI<Interaction>(`/interactions/${id}/update_status/`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  
  getComments: (interactionId: number) =>
    fetchAPI<Comment[]>(`/interactions/${interactionId}/comments/`),
  
  addComment: (interactionId: number, data: CreateCommentRequest, clinicianId: number) =>
    fetchAPI<Comment>(`/interactions/${interactionId}/comments/`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, clinicianId),
};

// Feed API
export const feedApi = {
  get: (params?: {
    page?: number;
    page_size?: number;
    clinician_id?: number;
    patient_id?: number;
    type?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.page_size) searchParams.set('page_size', String(params.page_size));
    if (params?.clinician_id) searchParams.set('clinician_id', String(params.clinician_id));
    if (params?.patient_id) searchParams.set('patient_id', String(params.patient_id));
    if (params?.type) searchParams.set('type', params.type);
    
    const query = searchParams.toString();
    return fetchAPI<PaginatedResponse<Interaction>>(`/feed/${query ? `?${query}` : ''}`);
  },
};

// ICD-10 API
export const icd10Api = {
  search: async (query: string): Promise<ICD10Code[]> => {
    const searchParams = new URLSearchParams({ search: query });
    const response = await fetchAPI<DRFPaginatedResponse<ICD10Code>>(`/icd10/?${searchParams}`);
    return response.results;
  },
  
  getByCode: (code: string) => fetchAPI<ICD10Code>(`/icd10/${code}/`),
};

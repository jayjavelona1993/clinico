'use client';

import { useState, useEffect, useCallback } from 'react';
import { Patient, ICD10Code, InteractionType } from '@/lib/types';
import { patientApi, interactionApi, icd10Api } from '@/lib/api';
import { useClinician } from './ClinicianContext';

interface CreateInteractionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

export default function CreateInteractionModal({
  isOpen,
  onClose,
  onCreated,
}: CreateInteractionModalProps) {
  const { currentClinician } = useClinician();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<number | null>(null);
  const [interactionType, setInteractionType] = useState<InteractionType>('video_visit');
  const [visitStatus, setVisitStatus] = useState<'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show'>('scheduled');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Diagnosis-specific state
  const [icd10Search, setIcd10Search] = useState('');
  const [icd10Results, setIcd10Results] = useState<ICD10Code[]>([]);
  const [selectedDiagnoses, setSelectedDiagnoses] = useState<
    { code: string; description: string }[]
  >([]);
  const [searchingICD10, setSearchingICD10] = useState(false);
  const [showNoResults, setShowNoResults] = useState(false);

  // Debounce the search query
  const debouncedSearch = useDebounce(icd10Search, 300);

  useEffect(() => {
    if (isOpen) {
      loadPatients();
    }
  }, [isOpen]);

  useEffect(() => {
    if (debouncedSearch.length >= 2) {
      searchICD10();
    } else {
      setIcd10Results([]);
      setShowNoResults(false);
    }
  }, [debouncedSearch]);

  const loadPatients = async () => {
    try {
      const data = await patientApi.getAll();
      setPatients(data);
    } catch (err) {
      console.error('Failed to load patients:', err);
    }
  };

  const searchICD10 = async () => {
    setSearchingICD10(true);
    setShowNoResults(false);
    try {
      const results = await icd10Api.search(debouncedSearch);
      setIcd10Results(results);
      setShowNoResults(results.length === 0);
    } catch (err) {
      console.error('Failed to search ICD-10 codes:', err);
    } finally {
      setSearchingICD10(false);
    }
  };

  const addDiagnosis = (code: ICD10Code) => {
    if (!selectedDiagnoses.find((d) => d.code === code.code)) {
      setSelectedDiagnoses([
        ...selectedDiagnoses,
        {
          code: code.code,
          description: code.description,
        },
      ]);
    }
    setIcd10Search('');
    setIcd10Results([]);
  };

  const removeDiagnosis = (code: string) => {
    setSelectedDiagnoses(selectedDiagnoses.filter((d) => d.code !== code));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentClinician || !selectedPatient) return;

    if (interactionType === 'diagnosis' && selectedDiagnoses.length === 0) {
      setError('Please add at least one ICD-10 diagnosis code');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await interactionApi.create(
        {
          patient_id: selectedPatient,
          interaction_type: interactionType,
          visit_status: visitStatus,
          data: notes ? { notes } : undefined,
          diagnosis_codes: selectedDiagnoses.length > 0 ? selectedDiagnoses : undefined,
        },
        currentClinician.id
      );
      onCreated();
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create interaction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedPatient(null);
    setInteractionType('video_visit');
    setVisitStatus('scheduled');
    setNotes('');
    setSelectedDiagnoses([]);
    setIcd10Search('');
    setIcd10Results([]);
    setShowNoResults(false);
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Create New Interaction
            </h2>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Patient Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Patient *
            </label>
            <select
              value={selectedPatient || ''}
              onChange={(e) => setSelectedPatient(Number(e.target.value))}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select a patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>
          </div>

          {/* Interaction Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Interaction Type *
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  value="video_visit"
                  checked={interactionType === 'video_visit'}
                  onChange={(e) => setInteractionType(e.target.value as InteractionType)}
                  className="text-blue-600"
                />
                <span className="text-sm text-gray-900">Video Visit</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  value="diagnosis"
                  checked={interactionType === 'diagnosis'}
                  onChange={(e) => setInteractionType(e.target.value as InteractionType)}
                  className="text-blue-600"
                />
                <span className="text-sm text-gray-900">Diagnosis</span>
              </label>
            </div>
          </div>

          {/* Visit Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={visitStatus}
              onChange={(e) => setVisitStatus(e.target.value as typeof visitStatus)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No Show</option>
            </select>
          </div>

          {/* ICD-10 Diagnosis Codes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ICD-10 Diagnosis Codes {interactionType === 'diagnosis' && <span className="text-red-500">*</span>}
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Search by code or description (e.g., "J06" or "respiratory")
            </p>
            
            {/* Search Input */}
            <div className="relative">
              <div className="absolute left-3 top-2.5 text-gray-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                value={icd10Search}
                onChange={(e) => setIcd10Search(e.target.value)}
                placeholder="Search ICD-10 codes..."
                className="w-full border border-gray-300 rounded-lg pl-10 pr-10 py-2 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              
              {/* Loading Spinner */}
              {searchingICD10 && (
                <div className="absolute right-3 top-2.5">
                  <div className="animate-spin w-5 h-5 border-2 border-gray-300 border-t-blue-600 rounded-full"></div>
                </div>
              )}
              
              {/* Clear Button */}
              {icd10Search && !searchingICD10 && (
                <button
                  type="button"
                  onClick={() => {
                    setIcd10Search('');
                    setIcd10Results([]);
                    setShowNoResults(false);
                  }}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
              
              {/* Search Results Dropdown */}
              {(icd10Results.length > 0 || showNoResults) && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                  {icd10Results.length > 0 ? (
                    icd10Results.map((code) => (
                      <button
                        key={code.code}
                        type="button"
                        onClick={() => addDiagnosis(code)}
                        disabled={selectedDiagnoses.some(d => d.code === code.code)}
                        className={`w-full px-3 py-2.5 text-left border-b border-gray-100 last:border-0 transition-colors ${
                          selectedDiagnoses.some(d => d.code === code.code)
                            ? 'bg-gray-100 cursor-not-allowed opacity-60'
                            : 'hover:bg-blue-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <code className="text-sm font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                            {code.code}
                          </code>
                          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                            Section {code.section}
                          </span>
                          {selectedDiagnoses.some(d => d.code === code.code) && (
                            <span className="text-xs text-green-600 ml-auto">✓ Added</span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700 mt-1 line-clamp-2">
                          {code.description}
                        </p>
                      </button>
                    ))
                  ) : showNoResults && (
                    <div className="px-4 py-6 text-center text-gray-500">
                      <svg className="w-8 h-8 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm">No ICD-10 codes found for "{debouncedSearch}"</p>
                      <p className="text-xs mt-1">Try a different search term</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Selected Diagnoses */}
            {selectedDiagnoses.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-medium text-gray-500 mb-2">
                  Selected Diagnoses ({selectedDiagnoses.length})
                </p>
                <div className="space-y-2">
                  {selectedDiagnoses.map((diag) => (
                    <div
                      key={diag.code}
                      className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <code className="text-sm font-mono font-semibold text-green-700 bg-white px-2 py-0.5 rounded border border-green-200 shrink-0">
                          {diag.code}
                        </code>
                        <span className="text-sm text-gray-700 truncate">{diag.description}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDiagnosis(diag.code)}
                        className="ml-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded p-1 shrink-0"
                        title="Remove diagnosis"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Add any additional notes..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedPatient}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Creating...' : 'Create Interaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

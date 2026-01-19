'use client';

import { useState, useEffect } from 'react';
import { Patient } from '@/lib/types';
import { useClinician } from './ClinicianContext';
import { clinicianApi } from '@/lib/api';

interface PatientListProps {
  onSelectPatient?: (patient: Patient) => void;
}

export default function PatientList({ onSelectPatient }: PatientListProps) {
  const { currentClinician } = useClinician();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentClinician) {
      loadPatients();
    }
  }, [currentClinician]);

  const loadPatients = async () => {
    if (!currentClinician) return;
    
    setLoading(true);
    try {
      const data = await clinicianApi.getPatients(currentClinician.id);
      setPatients(data);
    } catch (error) {
      console.error('Failed to load patients:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 rounded w-24"></div>
          <div className="h-10 bg-gray-200 rounded"></div>
          <div className="h-10 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200">
      <div className="p-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-900">My Patients</h2>
        <p className="text-sm text-gray-500">
          {patients.length} patient{patients.length !== 1 ? 's' : ''} assigned
        </p>
      </div>
      
      {patients.length === 0 ? (
        <div className="p-4 text-center text-gray-500">
          No patients assigned
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {patients.map((patient) => (
            <li key={patient.id}>
              <button
                onClick={() => onSelectPatient?.(patient)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-blue-600">
                      {patient.name.charAt(0)}
                    </span>
                  </div>
                  <span className="font-medium text-gray-900">{patient.name}</span>
                </div>
                <svg
                  className="w-5 h-5 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

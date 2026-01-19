'use client';

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { Clinician } from '@/lib/types';
import { clinicianApi } from '@/lib/api';

interface ClinicianContextType {
  currentClinician: Clinician | null;
  clinicians: Clinician[];
  setCurrentClinician: (clinician: Clinician) => void;
  loading: boolean;
}

const ClinicianContext = createContext<ClinicianContextType | undefined>(undefined);

export function ClinicianProvider({ children }: { children: ReactNode }) {
  const [currentClinician, setCurrentClinician] = useState<Clinician | null>(null);
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadClinicians() {
      try {
        const data = await clinicianApi.getAll();
        setClinicians(data);
        if (data.length > 0 && !currentClinician) {
          setCurrentClinician(data[0]);
        }
      } catch (error) {
        console.error('Failed to load clinicians:', error);
      } finally {
        setLoading(false);
      }
    }
    loadClinicians();
  }, []);

  return (
    <ClinicianContext.Provider
      value={{ currentClinician, clinicians, setCurrentClinician, loading }}
    >
      {children}
    </ClinicianContext.Provider>
  );
}

export function useClinician() {
  const context = useContext(ClinicianContext);
  if (context === undefined) {
    throw new Error('useClinician must be used within a ClinicianProvider');
  }
  return context;
}

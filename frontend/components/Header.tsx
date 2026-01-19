'use client';

import { useClinician } from './ClinicianContext';

export default function Header() {
  const { currentClinician, clinicians, setCurrentClinician, loading } = useClinician();

  if (loading) {
    return (
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="animate-pulse h-8 bg-gray-200 rounded w-48"></div>
      </header>
    );
  }

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-blue-600">Clinico</h1>
          <span className="text-gray-400">|</span>
          <span className="text-gray-600">Clinical Interaction Management</span>
        </div>
        
        <div className="flex items-center gap-4">
          <label htmlFor="clinician-select" className="text-sm font-medium text-gray-700">
            Logged in as:
          </label>
          <select
            id="clinician-select"
            value={currentClinician?.id || ''}
            onChange={(e) => {
              const clinician = clinicians.find(c => c.id === Number(e.target.value));
              if (clinician) setCurrentClinician(clinician);
            }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {clinicians.map((clinician) => (
              <option key={clinician.id} value={clinician.id}>
                {clinician.name}
              </option>
            ))}
          </select>
          
          {currentClinician?.profile_photo_url && (
            <img
              src={currentClinician.profile_photo_url}
              alt={currentClinician.name}
              className="w-10 h-10 rounded-full border-2 border-gray-200"
            />
          )}
        </div>
      </div>
    </header>
  );
}

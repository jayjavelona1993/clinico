'use client';

import { useState } from 'react';
import Header from '@/components/Header';
import InteractionFeed from '@/components/InteractionFeed';
import PatientList from '@/components/PatientList';
import CreateInteractionModal from '@/components/CreateInteractionModal';
import { Patient } from '@/lib/types';

export default function Home() {
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handlePatientSelect = (patient: Patient) => {
    setSelectedPatient(patient);
  };

  const handleInteractionCreated = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="min-h-screen">
      <Header />
      
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Interaction Feed</h2>
            <p className="text-gray-600">
              {selectedPatient
                ? `Showing interactions for ${selectedPatient.name}`
                : 'Showing all interactions'}
            </p>
          </div>
          <div className="flex gap-3">
            {selectedPatient && (
              <button
                onClick={() => setSelectedPatient(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Clear Filter
              </button>
            )}
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Interaction
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar - Patient List */}
          <aside className="lg:col-span-1">
            <PatientList onSelectPatient={handlePatientSelect} />
          </aside>

          {/* Main Content - Interaction Feed */}
          <div className="lg:col-span-3">
            <InteractionFeed
              key={refreshKey}
              patientId={selectedPatient?.id}
            />
          </div>
        </div>
      </main>

      {/* Create Interaction Modal */}
      <CreateInteractionModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleInteractionCreated}
      />
    </div>
  );
}

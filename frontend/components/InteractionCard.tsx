'use client';

import { Interaction, Comment as CommentType } from '@/lib/types';
import { useState } from 'react';
import { interactionApi } from '@/lib/api';
import { useClinician } from './ClinicianContext';

interface InteractionCardProps {
  interaction: Interaction;
  onCommentAdded?: () => void;
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusBadgeColor(status: string) {
  switch (status) {
    case 'completed':
      return 'bg-green-100 text-green-800';
    case 'scheduled':
      return 'bg-blue-100 text-blue-800';
    case 'in_progress':
      return 'bg-yellow-100 text-yellow-800';
    case 'cancelled':
      return 'bg-red-100 text-red-800';
    case 'no_show':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

function getTypeBadgeColor(type: string) {
  switch (type) {
    case 'video_visit':
      return 'bg-purple-100 text-purple-800';
    case 'diagnosis':
      return 'bg-orange-100 text-orange-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

function CommentItem({ comment }: { comment: CommentType }) {
  return (
    <div className="flex gap-3 py-3 border-b border-gray-100 last:border-0">
      {comment.clinician.profile_photo_url && (
        <img
          src={comment.clinician.profile_photo_url}
          alt={comment.clinician.name}
          className="w-8 h-8 rounded-full flex-shrink-0"
        />
      )}
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-gray-900">
            {comment.clinician.name}
          </span>
          <span className="text-xs text-gray-500">
            {formatDate(comment.created_at)}
          </span>
        </div>
        <p className="text-sm text-gray-700 mt-1">{comment.text}</p>
      </div>
    </div>
  );
}

export default function InteractionCard({ interaction, onCommentAdded }: InteractionCardProps) {
  const { currentClinician } = useClinician();
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !currentClinician) return;

    setSubmitting(true);
    try {
      await interactionApi.addComment(
        interaction.id,
        { text: newComment },
        currentClinician.id
      );
      setNewComment('');
      onCommentAdded?.();
    } catch (error) {
      console.error('Failed to add comment:', error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            {interaction.clinician.profile_photo_url && (
              <img
                src={interaction.clinician.profile_photo_url}
                alt={interaction.clinician.name}
                className="w-10 h-10 rounded-full"
              />
            )}
            <div>
              <h3 className="font-medium text-gray-900">
                {interaction.clinician.name}
              </h3>
              <p className="text-sm text-gray-500">
                with <span className="font-medium">{interaction.patient.name}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-xs text-gray-500">
              {formatDate(interaction.created_at)}
            </span>
            <div className="flex gap-2">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeBadgeColor(interaction.interaction_type)}`}>
                {interaction.interaction_type === 'video_visit' ? 'Video Visit' : 'Diagnosis'}
              </span>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(interaction.visit_status)}`}>
                {interaction.visit_status.replace('_', ' ')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Diagnoses (if any) */}
      {interaction.diagnoses && interaction.diagnoses.length > 0 && (
        <div className="px-4 py-3 bg-orange-50 border-b border-gray-100">
          <h4 className="text-xs font-semibold text-orange-800 uppercase tracking-wide mb-2">
            ICD-10 Diagnoses
          </h4>
          <div className="space-y-1">
            {interaction.diagnoses.map((diag) => (
              <div key={diag.code} className="flex items-center gap-2">
                <code className="text-sm font-mono bg-white px-2 py-0.5 rounded border border-orange-200">
                  {diag.code}
                </code>
                <span className="text-sm text-gray-700">
                  {diag.description}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interaction Data */}
      {interaction.data && Object.keys(interaction.data).length > 0 && (
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Details
          </h4>
          <div className="flex flex-wrap gap-3">
            {Object.entries(interaction.data).map(([key, value]) => (
              <div key={key} className="text-sm">
                <span className="text-gray-500">{key.replace('_', ' ')}:</span>{' '}
                <span className="text-gray-900">{String(value)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comments Section */}
      <div className="px-4 py-3">
        <button
          onClick={() => setShowComments(!showComments)}
          className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
        >
          <svg
            className={`w-4 h-4 transition-transform ${showComments ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <span>
            {interaction.comments?.length || 0} Comments
          </span>
        </button>

        {showComments && (
          <div className="mt-3">
            {/* Existing Comments */}
            {interaction.comments && interaction.comments.length > 0 && (
              <div className="mb-4">
                {interaction.comments.map((comment) => (
                  <CommentItem key={comment.id} comment={comment} />
                ))}
              </div>
            )}

            {/* Add Comment Form */}
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={submitting || !newComment.trim()}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'Posting...' : 'Post'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

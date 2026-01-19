"""
Service layer for database operations.
Handles business logic and database interactions.
"""
from typing import Optional, List, Dict, Any
from django.db import transaction
from django.db.models import QuerySet, Prefetch
from django.utils import timezone
from .models import (
    Clinician, Patient, Assignment, Interaction, 
    Comment, ICD10Code, InteractionType
)


class ClinicianService:
    """Service for Clinician-related operations."""
    
    @staticmethod
    def get_by_id(clinician_id: int) -> Optional[Clinician]:
        """Retrieve a clinician by ID."""
        try:
            return Clinician.objects.get(pk=clinician_id)
        except Clinician.DoesNotExist:
            return None
    
    @staticmethod
    def get_by_username(username: str) -> Optional[Clinician]:
        """Retrieve a clinician by username."""
        try:
            return Clinician.objects.get(username=username)
        except Clinician.DoesNotExist:
            return None
    
    @staticmethod
    def get_all() -> QuerySet[Clinician]:
        """Retrieve all clinicians."""
        return Clinician.objects.all()
    
    @staticmethod
    def get_patients(clinician_id: int, include_cleared: bool = False) -> QuerySet[Patient]:
        """Get all patients assigned to a clinician."""
        assignments = Assignment.objects.filter(clinician_id=clinician_id)
        if not include_cleared:
            assignments = assignments.filter(cleared_at__isnull=True)
        patient_ids = assignments.values_list('patient_id', flat=True)
        return Patient.objects.filter(id__in=patient_ids)


class PatientService:
    """Service for Patient-related operations."""
    
    @staticmethod
    def get_by_id(patient_id: int) -> Optional[Patient]:
        """Retrieve a patient by ID."""
        try:
            return Patient.objects.get(pk=patient_id)
        except Patient.DoesNotExist:
            return None
    
    @staticmethod
    def get_all() -> QuerySet[Patient]:
        """Retrieve all patients."""
        return Patient.objects.all()
    
    @staticmethod
    def get_clinicians(patient_id: int) -> QuerySet[Clinician]:
        """Get all clinicians assigned to a patient."""
        assignments = Assignment.objects.filter(
            patient_id=patient_id,
            cleared_at__isnull=True
        )
        clinician_ids = assignments.values_list('clinician_id', flat=True)
        return Clinician.objects.filter(id__in=clinician_ids)


class AssignmentService:
    """Service for Assignment-related operations."""
    
    @staticmethod
    def create(clinician_id: int, patient_id: int) -> Assignment:
        """Create a new assignment between clinician and patient."""
        return Assignment.objects.create(
            clinician_id=clinician_id,
            patient_id=patient_id
        )
    
    @staticmethod
    def clear(assignment_id: int) -> Optional[Assignment]:
        """Clear/deactivate an assignment."""
        try:
            assignment = Assignment.objects.get(pk=assignment_id)
            assignment.cleared_at = timezone.now()
            assignment.save()
            return assignment
        except Assignment.DoesNotExist:
            return None
    
    @staticmethod
    def get_active_for_clinician(clinician_id: int) -> QuerySet[Assignment]:
        """Get all active assignments for a clinician."""
        return Assignment.objects.filter(
            clinician_id=clinician_id,
            cleared_at__isnull=True
        ).select_related('patient')


class InteractionService:
    """Service for Interaction-related operations."""
    
    @staticmethod
    def get_by_id(interaction_id: int) -> Optional[Interaction]:
        """Retrieve an interaction by ID with related data."""
        try:
            return Interaction.objects.select_related(
                'clinician', 'patient'
            ).prefetch_related(
                Prefetch('comments', queryset=Comment.objects.select_related('clinician')),
                'diagnoses'
            ).get(pk=interaction_id)
        except Interaction.DoesNotExist:
            return None
    
    @staticmethod
    def get_feed(
        clinician_id: Optional[int] = None,
        patient_id: Optional[int] = None,
        interaction_type: Optional[str] = None,
        limit: int = 50,
        offset: int = 0
    ) -> QuerySet[Interaction]:
        """
        Get chronological feed of interactions with nested comments.
        Supports filtering by clinician, patient, and interaction type.
        """
        queryset = Interaction.objects.select_related(
            'clinician', 'patient'
        ).prefetch_related(
            Prefetch('comments', queryset=Comment.objects.select_related('clinician').order_by('created_at')),
            'diagnoses'
        ).order_by('-created_at')
        
        if clinician_id:
            queryset = queryset.filter(clinician_id=clinician_id)
        if patient_id:
            queryset = queryset.filter(patient_id=patient_id)
        if interaction_type:
            queryset = queryset.filter(interaction_type=interaction_type)
        
        return queryset[offset:offset + limit]
    
    @staticmethod
    @transaction.atomic
    def create_video_visit(
        clinician_id: int,
        patient_id: int,
        data: Dict[str, Any] = None,
        visit_status: str = 'scheduled'
    ) -> Interaction:
        """Create a new video visit interaction."""
        return Interaction.objects.create(
            clinician_id=clinician_id,
            patient_id=patient_id,
            interaction_type=InteractionType.VIDEO_VISIT,
            data=data or {},
            visit_status=visit_status
        )
    
    @staticmethod
    @transaction.atomic
    def create_diagnosis(
        clinician_id: int,
        patient_id: int,
        diagnosis_codes: List[Dict[str, Any]],
        data: Dict[str, Any] = None,
        visit_status: str = 'completed'
    ) -> Interaction:
        """
        Create a new diagnosis interaction with ICD-10 codes.
        
        Args:
            clinician_id: The clinician creating the diagnosis
            patient_id: The patient being diagnosed
            diagnosis_codes: List of dicts with 'code', 'description'
            data: Additional JSON data for the interaction
            visit_status: Status of the visit
        """
        interaction = Interaction.objects.create(
            clinician_id=clinician_id,
            patient_id=patient_id,
            interaction_type=InteractionType.DIAGNOSIS,
            data=data or {},
            visit_status=visit_status
        )
        
        for diag in diagnosis_codes:
            code = diag['code']
            # Get or create the ICD-10 code
            icd10_code, _ = ICD10Code.objects.get_or_create(
                code=code,
                defaults={
                    'description': diag.get('description', ''),
                    'section': code[0]
                }
            )
            
            # Add to ManyToMany relationship
            interaction.diagnoses.add(icd10_code)
        
        return interaction
    
    @staticmethod
    def update_status(interaction_id: int, status: str) -> Optional[Interaction]:
        """Update the visit status of an interaction."""
        try:
            interaction = Interaction.objects.get(pk=interaction_id)
            interaction.visit_status = status
            interaction.save()
            return interaction
        except Interaction.DoesNotExist:
            return None


class CommentService:
    """Service for Comment-related operations."""
    
    @staticmethod
    def create(
        clinician_id: int,
        interaction_id: int,
        text: str
    ) -> Comment:
        """Create a new comment on an interaction."""
        return Comment.objects.create(
            clinician_id=clinician_id,
            interaction_id=interaction_id,
            text=text
        )
    
    @staticmethod
    def get_for_interaction(interaction_id: int) -> QuerySet[Comment]:
        """Get all comments for an interaction in chronological order."""
        return Comment.objects.filter(
            interaction_id=interaction_id
        ).select_related('clinician').order_by('created_at')
    
    @staticmethod
    def delete(comment_id: int, clinician_id: int) -> bool:
        """Delete a comment (only by the author)."""
        try:
            comment = Comment.objects.get(pk=comment_id, clinician_id=clinician_id)
            comment.delete()
            return True
        except Comment.DoesNotExist:
            return False


class ICD10Service:
    """Service for ICD-10 code operations."""
    
    @staticmethod
    def search(query: str, limit: int = 20) -> QuerySet[ICD10Code]:
        """Search ICD-10 codes by code or description."""
        return ICD10Code.objects.filter(
            models.Q(code__icontains=query) | 
            models.Q(description__icontains=query)
        )[:limit]
    
    @staticmethod
    def get_by_section(section: str) -> QuerySet[ICD10Code]:
        """Get all ICD-10 codes in a section."""
        return ICD10Code.objects.filter(section=section)
    
    @staticmethod
    def validate_code(code: str) -> bool:
        """Validate ICD-10 code format (7 alphanumeric characters)."""
        return len(code) == 7 and code.isalnum()

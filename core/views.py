from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from .models import Clinician, Patient, Assignment, Interaction, Comment, ICD10Code
from .serializers import (
    ClinicianSerializer, PatientSerializer, AssignmentSerializer,
    InteractionSerializer, InteractionListSerializer, CommentSerializer,
    ICD10CodeSerializer
)
from .services import (
    ClinicianService, PatientService, AssignmentService,
    InteractionService, CommentService, ICD10Service
)


class CurrentClinicianMixin:
    """
    Mixin to get the current clinician from the request.
    In production, this would come from authentication.
    For now, we use a header or default to first clinician.
    """
    def get_current_clinician(self):
        # Check for clinician ID in header (for testing)
        clinician_id = self.request.headers.get('X-Clinician-ID')
        if clinician_id:
            return ClinicianService.get_by_id(int(clinician_id))
        
        # Default to first clinician (for development)
        return Clinician.objects.first()


class ClinicianViewSet(viewsets.ModelViewSet):
    """
    API endpoint for Clinician operations.
    
    GET /api/clinicians/ - List all clinicians
    GET /api/clinicians/{id}/ - Retrieve clinician details
    POST /api/clinicians/ - Create a new clinician
    """
    queryset = Clinician.objects.all()
    serializer_class = ClinicianSerializer
    
    @action(detail=True, methods=['get'])
    def patients(self, request, pk=None):
        """Get all patients assigned to this clinician."""
        patients = ClinicianService.get_patients(pk)
        serializer = PatientSerializer(patients, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def interactions(self, request, pk=None):
        """Get all interactions for this clinician."""
        interactions = InteractionService.get_feed(clinician_id=pk)
        serializer = InteractionSerializer(interactions, many=True)
        return Response(serializer.data)


class PatientViewSet(viewsets.ModelViewSet):
    """
    API endpoint for Patient operations.
    
    GET /api/patients/ - List all patients
    GET /api/patients/{id}/ - Retrieve patient details
    POST /api/patients/ - Create a new patient
    """
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer
    
    @action(detail=True, methods=['get'])
    def clinicians(self, request, pk=None):
        """Get all clinicians assigned to this patient."""
        clinicians = PatientService.get_clinicians(pk)
        serializer = ClinicianSerializer(clinicians, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def interactions(self, request, pk=None):
        """Get all interactions for this patient."""
        interactions = InteractionService.get_feed(patient_id=pk)
        serializer = InteractionSerializer(interactions, many=True)
        return Response(serializer.data)


class AssignmentViewSet(viewsets.ModelViewSet):
    """
    API endpoint for Assignment operations.
    
    GET /api/assignments/ - List all assignments
    POST /api/assignments/ - Create a new assignment
    POST /api/assignments/{id}/clear/ - Clear an assignment
    """
    queryset = Assignment.objects.select_related('clinician', 'patient').all()
    serializer_class = AssignmentSerializer
    
    @action(detail=True, methods=['post'])
    def clear(self, request, pk=None):
        """Clear/deactivate an assignment."""
        assignment = AssignmentService.clear(pk)
        if assignment:
            serializer = AssignmentSerializer(assignment)
            return Response(serializer.data)
        return Response(
            {'error': 'Assignment not found'},
            status=status.HTTP_404_NOT_FOUND
        )


class InteractionViewSet(viewsets.ModelViewSet, CurrentClinicianMixin):
    """
    API endpoint for Interaction operations.
    
    GET /api/interactions/ - Chronological feed of interactions with nested comments
    GET /api/interactions/{id}/ - Retrieve interaction details
    POST /api/interactions/ - Create a new interaction
    POST /api/interactions/{id}/comments/ - Add a comment to an interaction
    """
    queryset = Interaction.objects.select_related(
        'clinician', 'patient'
    ).prefetch_related('comments', 'diagnoses').all()
    
    def get_serializer_class(self):
        if self.action == 'list':
            return InteractionListSerializer
        return InteractionSerializer
    
    def get_queryset(self):
        """Filter interactions based on query parameters."""
        queryset = super().get_queryset()
        
        # Filter by clinician
        clinician_id = self.request.query_params.get('clinician_id')
        if clinician_id:
            queryset = queryset.filter(clinician_id=clinician_id)
        
        # Filter by patient
        patient_id = self.request.query_params.get('patient_id')
        if patient_id:
            queryset = queryset.filter(patient_id=patient_id)
        
        # Filter by interaction type
        interaction_type = self.request.query_params.get('type')
        if interaction_type:
            queryset = queryset.filter(interaction_type=interaction_type)
        
        return queryset.order_by('-created_at')
    
    def perform_create(self, serializer):
        """Set the clinician from the current user."""
        clinician = self.get_current_clinician()
        if clinician:
            serializer.save(clinician=clinician)
        else:
            serializer.save()
    
    @action(detail=True, methods=['get', 'post'])
    def comments(self, request, pk=None):
        """
        GET: Get all comments for an interaction
        POST: Add a new comment to an interaction
        """
        interaction = get_object_or_404(Interaction, pk=pk)
        
        if request.method == 'GET':
            comments = CommentService.get_for_interaction(pk)
            serializer = CommentSerializer(comments, many=True)
            return Response(serializer.data)
        
        elif request.method == 'POST':
            clinician = self.get_current_clinician()
            if not clinician:
                return Response(
                    {'error': 'Clinician not found'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            text = request.data.get('text')
            if not text:
                return Response(
                    {'error': 'Text is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            comment = CommentService.create(
                clinician_id=clinician.id,
                interaction_id=pk,
                text=text
            )
            serializer = CommentSerializer(comment)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        """Update the visit status of an interaction."""
        new_status = request.data.get('status')
        if not new_status:
            return Response(
                {'error': 'Status is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        interaction = InteractionService.update_status(pk, new_status)
        if interaction:
            serializer = InteractionSerializer(interaction)
            return Response(serializer.data)
        return Response(
            {'error': 'Interaction not found'},
            status=status.HTTP_404_NOT_FOUND
        )


class CommentViewSet(viewsets.ModelViewSet, CurrentClinicianMixin):
    """
    API endpoint for Comment operations.
    
    GET /api/comments/ - List all comments
    POST /api/comments/ - Create a new comment
    DELETE /api/comments/{id}/ - Delete a comment (only by author)
    """
    queryset = Comment.objects.select_related('clinician', 'interaction').all()
    serializer_class = CommentSerializer
    
    def perform_create(self, serializer):
        """Set the clinician from the current user."""
        clinician = self.get_current_clinician()
        if clinician:
            serializer.save(clinician=clinician)
        else:
            serializer.save()
    
    def destroy(self, request, *args, **kwargs):
        """Only allow deletion by the comment author."""
        comment = self.get_object()
        clinician = self.get_current_clinician()
        
        if not clinician or comment.clinician_id != clinician.id:
            return Response(
                {'error': 'You can only delete your own comments'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        return super().destroy(request, *args, **kwargs)


class ICD10CodeViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint for ICD-10 code lookup.
    
    GET /api/icd10/ - List/search ICD-10 codes
    GET /api/icd10/{code}/ - Retrieve ICD-10 code details
    """
    queryset = ICD10Code.objects.all()
    serializer_class = ICD10CodeSerializer
    lookup_field = 'code'
    
    def get_queryset(self):
        """Filter codes based on search query."""
        queryset = super().get_queryset()
        
        search = self.request.query_params.get('search')
        if search:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(code__icontains=search) | Q(description__icontains=search)
            )
        
        section = self.request.query_params.get('section')
        if section:
            queryset = queryset.filter(section=section)
        
        return queryset[:50]  # Limit results


class InteractionFeedView(APIView, CurrentClinicianMixin):
    """
    Dedicated endpoint for the chronological interaction feed.
    
    GET /api/feed/ - Get paginated interaction feed with nested comments
    
    Query Parameters:
        - page: Page number (default: 1)
        - page_size: Number of items per page (default: 20, max: 50)
        - clinician_id: Filter by clinician
        - patient_id: Filter by patient
        - type: Filter by interaction type
    """
    
    def get(self, request):
        page = int(request.query_params.get('page', 1))
        page_size = min(int(request.query_params.get('page_size', 20)), 50)
        offset = (page - 1) * page_size
        
        clinician_id = request.query_params.get('clinician_id')
        patient_id = request.query_params.get('patient_id')
        interaction_type = request.query_params.get('type')
        
        interactions = InteractionService.get_feed(
            clinician_id=int(clinician_id) if clinician_id else None,
            patient_id=int(patient_id) if patient_id else None,
            interaction_type=interaction_type,
            limit=page_size,
            offset=offset
        )
        
        serializer = InteractionSerializer(interactions, many=True)
        
        return Response({
            'page': page,
            'page_size': page_size,
            'results': serializer.data
        })


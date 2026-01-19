from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ClinicianViewSet, PatientViewSet, AssignmentViewSet,
    InteractionViewSet, CommentViewSet, ICD10CodeViewSet,
    InteractionFeedView
)

router = DefaultRouter()
router.register(r'clinicians', ClinicianViewSet, basename='clinician')
router.register(r'patients', PatientViewSet, basename='patient')
router.register(r'assignments', AssignmentViewSet, basename='assignment')
router.register(r'interactions', InteractionViewSet, basename='interaction')
router.register(r'comments', CommentViewSet, basename='comment')
router.register(r'icd10', ICD10CodeViewSet, basename='icd10')

urlpatterns = [
    path('', include(router.urls)),
    path('feed/', InteractionFeedView.as_view(), name='interaction-feed'),
]

from django.contrib import admin
from .models import (
    Clinician, Patient, Assignment, Interaction, 
    Comment, ICD10Code
)


@admin.register(Clinician)
class ClinicianAdmin(admin.ModelAdmin):
    list_display = ['id', 'username', 'name', 'created_at']
    search_fields = ['username', 'name']


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'created_at']
    search_fields = ['name']


@admin.register(Assignment)
class AssignmentAdmin(admin.ModelAdmin):
    list_display = ['id', 'clinician', 'patient', 'created_at', 'cleared_at']
    list_filter = ['cleared_at']
    raw_id_fields = ['clinician', 'patient']


@admin.register(Interaction)
class InteractionAdmin(admin.ModelAdmin):
    list_display = ['id', 'clinician', 'patient', 'interaction_type', 'visit_status', 'created_at']
    list_filter = ['interaction_type', 'visit_status', 'created_at']
    raw_id_fields = ['clinician', 'patient']
    filter_horizontal = ['diagnoses']


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ['id', 'clinician', 'interaction', 'created_at']
    raw_id_fields = ['clinician', 'interaction']


@admin.register(ICD10Code)
class ICD10CodeAdmin(admin.ModelAdmin):
    list_display = ['code', 'section', 'description', 'parent_code']
    list_filter = ['section']
    search_fields = ['code', 'description']
    raw_id_fields = ['parent_code']

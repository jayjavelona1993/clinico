"""
Management command to seed the database with sample data.
Usage: python manage.py seed_data
"""
from django.core.management.base import BaseCommand
from core.models import (
    Clinician, Patient, Assignment, Interaction, 
    Comment, ICD10Code, VisitStatus, InteractionType
)


class Command(BaseCommand):
    help = 'Seeds the database with sample data for development'

    def handle(self, *args, **options):
        self.stdout.write('Seeding database...')
        
        # Create Clinicians
        clinicians_data = [
            {'username': 'dr.smith', 'name': 'Dr. Sarah Smith', 'profile_photo_url': 'https://i.pravatar.cc/150?u=dr.smith'},
            {'username': 'dr.johnson', 'name': 'Dr. Michael Johnson', 'profile_photo_url': 'https://i.pravatar.cc/150?u=dr.johnson'},
            {'username': 'dr.williams', 'name': 'Dr. Emily Williams', 'profile_photo_url': 'https://i.pravatar.cc/150?u=dr.williams'},
        ]
        
        clinicians = []
        for data in clinicians_data:
            clinician, created = Clinician.objects.get_or_create(
                username=data['username'],
                defaults=data
            )
            clinicians.append(clinician)
            if created:
                self.stdout.write(f'  Created clinician: {clinician.name}')
        
        # Create Patients
        patients_data = [
            {'name': 'John Doe'},
            {'name': 'Jane Wilson'},
            {'name': 'Robert Brown'},
            {'name': 'Maria Garcia'},
            {'name': 'David Lee'},
        ]
        
        patients = []
        for data in patients_data:
            patient, created = Patient.objects.get_or_create(
                name=data['name'],
                defaults=data
            )
            patients.append(patient)
            if created:
                self.stdout.write(f'  Created patient: {patient.name}')
        
        # Create Assignments
        assignments_data = [
            (clinicians[0], patients[0]),
            (clinicians[0], patients[1]),
            (clinicians[1], patients[2]),
            (clinicians[1], patients[3]),
            (clinicians[2], patients[4]),
            (clinicians[2], patients[0]),
        ]
        
        for clinician, patient in assignments_data:
            assignment, created = Assignment.objects.get_or_create(
                clinician=clinician,
                patient=patient
            )
            if created:
                self.stdout.write(f'  Created assignment: {clinician.name} -> {patient.name}')
        
        # Create ICD-10 Codes with parent code hierarchy
        # First create parent codes (section-level)
        parent_codes_data = [
            {'code': 'J00-J99', 'description': 'Diseases of the respiratory system', 'section': 'J'},
            {'code': 'I00-I99', 'description': 'Diseases of the circulatory system', 'section': 'I'},
            {'code': 'E00-E89', 'description': 'Endocrine, nutritional and metabolic diseases', 'section': 'E'},
            {'code': 'M00-M99', 'description': 'Diseases of the musculoskeletal system', 'section': 'M'},
            {'code': 'F00-F99', 'description': 'Mental and behavioral disorders', 'section': 'F'},
        ]
        
        parent_codes = {}
        for data in parent_codes_data:
            code, created = ICD10Code.objects.get_or_create(
                code=data['code'],
                defaults=data
            )
            parent_codes[data['section']] = code
            if created:
                self.stdout.write(f'  Created parent ICD-10 code: {code.code}')
        
        # Create specific ICD-10 codes with parent references
        icd10_codes_data = [
            {'code': 'J069000', 'description': 'Acute upper respiratory infection, unspecified', 'section': 'J', 'parent_section': 'J'},
            {'code': 'I10XXXX', 'description': 'Essential (primary) hypertension', 'section': 'I', 'parent_section': 'I'},
            {'code': 'E119XXX', 'description': 'Type 2 diabetes mellitus without complications', 'section': 'E', 'parent_section': 'E'},
            {'code': 'M549XXX', 'description': 'Dorsalgia, unspecified', 'section': 'M', 'parent_section': 'M'},
            {'code': 'F329XXX', 'description': 'Major depressive disorder, single episode, unspecified', 'section': 'F', 'parent_section': 'F'},
            {'code': 'J449XXX', 'description': 'Chronic obstructive pulmonary disease, unspecified', 'section': 'J', 'parent_section': 'J'},
        ]
        
        icd10_codes = []
        for data in icd10_codes_data:
            parent_section = data.pop('parent_section')
            code, created = ICD10Code.objects.get_or_create(
                code=data['code'],
                defaults={**data, 'parent_code': parent_codes.get(parent_section)}
            )
            icd10_codes.append(code)
            if created:
                self.stdout.write(f'  Created ICD-10 code: {code.code}')
        
        # Create Interactions (Video Visits)
        video_interactions = [
            {
                'clinician': clinicians[0],
                'patient': patients[0],
                'interaction_type': InteractionType.VIDEO_VISIT,
                'visit_status': VisitStatus.COMPLETED,
                'data': {'duration_minutes': 30, 'platform': 'zoom'}
            },
            {
                'clinician': clinicians[0],
                'patient': patients[1],
                'interaction_type': InteractionType.VIDEO_VISIT,
                'visit_status': VisitStatus.SCHEDULED,
                'data': {'scheduled_time': '2026-01-20T10:00:00Z', 'platform': 'zoom'}
            },
            {
                'clinician': clinicians[1],
                'patient': patients[2],
                'interaction_type': InteractionType.VIDEO_VISIT,
                'visit_status': VisitStatus.COMPLETED,
                'data': {'duration_minutes': 45, 'platform': 'teams'}
            },
        ]
        
        interactions = []
        for data in video_interactions:
            interaction = Interaction.objects.create(**data)
            interactions.append(interaction)
            self.stdout.write(f'  Created video visit: {interaction.clinician.name} with {interaction.patient.name}')
        
        # Create Diagnosis Interactions
        diagnosis_interaction = Interaction.objects.create(
            clinician=clinicians[0],
            patient=patients[0],
            interaction_type=InteractionType.DIAGNOSIS,
            visit_status=VisitStatus.COMPLETED,
            data={'notes': 'Follow-up required in 2 weeks'}
        )
        interactions.append(diagnosis_interaction)
        
        # Add diagnoses to the interaction using ManyToMany
        diagnosis_interaction.diagnoses.add(icd10_codes[0], icd10_codes[1])
        self.stdout.write(f'  Created diagnosis interaction with ICD-10 codes')
        
        # Create Comments
        comments_data = [
            {
                'clinician': clinicians[0],
                'interaction': interactions[0],
                'text': 'Patient reported improvement in symptoms after medication adjustment.'
            },
            {
                'clinician': clinicians[0],
                'interaction': interactions[0],
                'text': 'Scheduled follow-up for next month.'
            },
            {
                'clinician': clinicians[1],
                'interaction': interactions[2],
                'text': 'Lab results reviewed. All values within normal range.'
            },
            {
                'clinician': clinicians[0],
                'interaction': diagnosis_interaction,
                'text': 'Primary diagnosis confirmed after review of test results.'
            },
        ]
        
        for data in comments_data:
            comment = Comment.objects.create(**data)
            self.stdout.write(f'  Created comment on interaction {comment.interaction.id}')
        
        self.stdout.write(self.style.SUCCESS('Successfully seeded database!'))
        self.stdout.write(f'\nSummary:')
        self.stdout.write(f'  Clinicians: {Clinician.objects.count()}')
        self.stdout.write(f'  Patients: {Patient.objects.count()}')
        self.stdout.write(f'  Assignments: {Assignment.objects.count()}')
        self.stdout.write(f'  Interactions: {Interaction.objects.count()}')
        self.stdout.write(f'  Comments: {Comment.objects.count()}')
        self.stdout.write(f'  ICD-10 Codes: {ICD10Code.objects.count()}')

from django.db import models


class Clinician(models.Model):
    """Clinician model representing healthcare providers."""
    username = models.CharField(max_length=150, unique=True)
    name = models.CharField(max_length=255)
    profile_photo_url = models.URLField(max_length=500, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'clinicians'
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.username})"


class Patient(models.Model):
    """Patient model representing individuals receiving care."""
    name = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'patients'
        ordering = ['name']

    def __str__(self):
        return self.name


class Assignment(models.Model):
    """Assignment model linking clinicians to patients."""
    clinician = models.ForeignKey(
        Clinician,
        on_delete=models.CASCADE,
        related_name='assignments'
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='assignments'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    cleared_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = 'assignments'
        ordering = ['-created_at']
        unique_together = ['clinician', 'patient']

    def __str__(self):
        return f"{self.clinician.name} -> {self.patient.name}"

    @property
    def is_active(self):
        return self.cleared_at is None


class VisitStatus(models.TextChoices):
    """Enum for interaction visit status."""
    SCHEDULED = 'scheduled', 'Scheduled'
    IN_PROGRESS = 'in_progress', 'In Progress'
    COMPLETED = 'completed', 'Completed'
    CANCELLED = 'cancelled', 'Cancelled'
    NO_SHOW = 'no_show', 'No Show'


class InteractionType(models.TextChoices):
    """Enum for interaction types."""
    VIDEO_VISIT = 'video_visit', 'Video Visit'
    DIAGNOSIS = 'diagnosis', 'Diagnosis'


class Interaction(models.Model):
    """
    Interaction model recording clinician-patient encounters.
    Supports multiple types: video visits and diagnosis interactions.
    """
    clinician = models.ForeignKey(
        Clinician,
        on_delete=models.CASCADE,
        related_name='interactions'
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='interactions'
    )
    interaction_type = models.CharField(
        max_length=20,
        choices=InteractionType.choices,
        default=InteractionType.VIDEO_VISIT
    )
    data = models.JSONField(default=dict, blank=True)
    visit_status = models.CharField(
        max_length=20,
        choices=VisitStatus.choices,
        default=VisitStatus.SCHEDULED
    )
    diagnoses = models.ManyToManyField(
        'ICD10Code',
        blank=True,
        related_name='interactions'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'interactions'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.interaction_type}: {self.clinician.name} with {self.patient.name}"


class Comment(models.Model):
    """Comment model for adding context to interactions."""
    clinician = models.ForeignKey(
        Clinician,
        on_delete=models.CASCADE,
        related_name='comments'
    )
    interaction = models.ForeignKey(
        Interaction,
        on_delete=models.CASCADE,
        related_name='comments'
    )
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'comments'
        ordering = ['created_at']

    def __str__(self):
        return f"Comment by {self.clinician.name} on {self.interaction}"


class ICD10Code(models.Model):
    """
    ICD-10 Clinical Modification codes reference table.
    Each code consists of 7 alphanumeric characters.
    Supports hierarchical structure via parent_code.
    """
    code = models.CharField(max_length=7, unique=True, primary_key=True)
    description = models.TextField()
    section = models.CharField(max_length=1)  # First character
    parent_code = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='child_codes'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'icd10_codes'
        ordering = ['code']

    def __str__(self):
        return f"{self.code}: {self.description}"

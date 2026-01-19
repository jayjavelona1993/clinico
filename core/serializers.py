from rest_framework import serializers
from .models import (
    Clinician, Patient, Assignment, Interaction, 
    Comment, ICD10Code, InteractionType
)


class ClinicianSerializer(serializers.ModelSerializer):
    """Serializer for Clinician model."""
    
    class Meta:
        model = Clinician
        fields = ['id', 'username', 'name', 'profile_photo_url', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class PatientSerializer(serializers.ModelSerializer):
    """Serializer for Patient model."""
    
    class Meta:
        model = Patient
        fields = ['id', 'name', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class AssignmentSerializer(serializers.ModelSerializer):
    """Serializer for Assignment model."""
    clinician = ClinicianSerializer(read_only=True)
    patient = PatientSerializer(read_only=True)
    clinician_id = serializers.PrimaryKeyRelatedField(
        queryset=Clinician.objects.all(), source='clinician', write_only=True
    )
    patient_id = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.all(), source='patient', write_only=True
    )
    is_active = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = Assignment
        fields = [
            'id', 'clinician', 'patient', 'clinician_id', 'patient_id',
            'created_at', 'cleared_at', 'is_active'
        ]
        read_only_fields = ['id', 'created_at', 'is_active']


class CommentSerializer(serializers.ModelSerializer):
    """Serializer for Comment model."""
    clinician = ClinicianSerializer(read_only=True)
    clinician_id = serializers.PrimaryKeyRelatedField(
        queryset=Clinician.objects.all(), source='clinician', write_only=True, required=False
    )
    
    class Meta:
        model = Comment
        fields = ['id', 'clinician', 'clinician_id', 'interaction', 'text', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']
        extra_kwargs = {
            'interaction': {'write_only': True}
        }


class ICD10CodeSerializer(serializers.ModelSerializer):
    """Serializer for ICD10Code model."""
    parent_code = serializers.PrimaryKeyRelatedField(
        queryset=ICD10Code.objects.all(), required=False, allow_null=True
    )
    
    class Meta:
        model = ICD10Code
        fields = ['code', 'description', 'section', 'parent_code']


class InteractionSerializer(serializers.ModelSerializer):
    """Serializer for Interaction model with nested comments."""
    clinician = ClinicianSerializer(read_only=True)
    patient = PatientSerializer(read_only=True)
    clinician_id = serializers.PrimaryKeyRelatedField(
        queryset=Clinician.objects.all(), source='clinician', write_only=True, required=False
    )
    patient_id = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.all(), source='patient', write_only=True
    )
    comments = CommentSerializer(many=True, read_only=True)
    diagnoses = ICD10CodeSerializer(many=True, read_only=True)
    diagnosis_codes = serializers.ListField(
        child=serializers.DictField(), write_only=True, required=False
    )
    
    class Meta:
        model = Interaction
        fields = [
            'id', 'clinician', 'patient', 'clinician_id', 'patient_id',
            'interaction_type', 'data', 'visit_status', 'comments', 
            'diagnoses', 'diagnosis_codes', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, data):
        """Validate interaction data based on type."""
        interaction_type = data.get('interaction_type', InteractionType.VIDEO_VISIT)
        diagnosis_codes = self.initial_data.get('diagnosis_codes', [])
        
        if interaction_type == InteractionType.DIAGNOSIS:
            if not diagnosis_codes:
                raise serializers.ValidationError(
                    "Diagnosis interactions must include at least one ICD-10 code."
                )
            # Validate ICD-10 codes format
            for diag in diagnosis_codes:
                code = diag.get('code', '')
                if len(code) != 7 or not code.isalnum():
                    raise serializers.ValidationError(
                        f"Invalid ICD-10 code format: {code}. Must be 7 alphanumeric characters."
                    )
        return data
    
    def create(self, validated_data):
        """Create interaction with optional diagnosis codes."""
        # Remove diagnosis_codes from validated_data as it's not a model field
        validated_data.pop('diagnosis_codes', None)
        diagnosis_codes = self.initial_data.get('diagnosis_codes', [])
        interaction = Interaction.objects.create(**validated_data)
        
        if diagnosis_codes:
            for diag in diagnosis_codes:
                code = diag.get('code')
                
                # Get or create ICD10Code
                icd10_code, _ = ICD10Code.objects.get_or_create(
                    code=code,
                    defaults={
                        'description': diag.get('description', ''),
                        'section': code[0] if code else ''
                    }
                )
                
                # Add to ManyToMany relationship
                interaction.diagnoses.add(icd10_code)
        
        return interaction


class InteractionListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing interactions."""
    clinician = ClinicianSerializer(read_only=True)
    patient = PatientSerializer(read_only=True)
    comment_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Interaction
        fields = [
            'id', 'clinician', 'patient', 'interaction_type', 
            'visit_status', 'comment_count', 'created_at'
        ]
    
    def get_comment_count(self, obj):
        return obj.comments.count()

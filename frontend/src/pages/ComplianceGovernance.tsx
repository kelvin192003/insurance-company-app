import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X, ChevronDown, ChevronRight } from 'lucide-react';
import { api } from '../services/api';

// Types
interface CurrentInstitution {
  id: string;
  institution_name: string;
  from_date: string;
  to_date: string;
  capacity: string[];
}

interface PreviousInstitution {
  id: string;
  institution_name: string;
  from_date: string;
  to_date: string;
  capacity: string[];
  reason_for_leaving: string;
}

// Institution Types
const institutionTypes = [
  'Life Company',
  'Non-Life Company',
  'Reinsurance Company',
  'Insurance Broker',
  'Reinsurance Broker',
  'Loss Adjuster',
  'Technical Service Provider',
  'Reinsurance Contact Office',
  'Bank',
  'NBFI',
  'MFI',
  'Asset Management',
  'Pensions Trustee',
  'Fund Manager'
];

// Capacity options for checkboxes
const capacityOptions = [
  'Director',
  'Prospective Director',
  'Key Management Staff',
  'Significant Shareholder'
];

// License application options
const licenseOptions = [
  'Approved',
  'Refused',
  'Withdrawn',
  'Revoked'
];

// Professional conduct items
const conductItems = [
  { id: 'censured', label: 'Censured' },
  { id: 'disciplined', label: 'Disciplined' },
  { id: 'warned', label: 'Warned as to future conduct' },
  { id: 'publicly_criticised', label: 'Publicly criticised' },
  { id: 'court_investigation', label: 'Investigated by order of court' },
  { id: 'regulatory_investigation', label: 'Investigated by regulatory body' },
  { id: 'professional_investigation', label: 'Investigated by professional body' },
  { id: 'code_of_ethics', label: 'Adhering/observing/comply with the code of ethics of your profession?' }
];

// Financial status items
const financialItems = [
  { id: 'owe_person', label: 'Owe any person' },
  { id: 'judgment_debtor', label: 'Adjudged been by a court as a judgment debtor' },
  { id: 'arranging_creditors', label: 'Arranging with creditors to suspend payment of debt' }
];

// Insolvency items
const insolvencyItems = [
  { id: 'declared_insolvent', label: 'Declared insolvent' },
  { id: 'bankrupt', label: 'Bankrupt' },
  { id: 'wound_up', label: 'Associated with an institution which is being or has been wound up' }
];

// Misconduct items
const misconductItems = [
  { id: 'sanctioned', label: 'Sanctioned' },
  { id: 'fraud_malfeasance', label: 'Held liable for fraud, malfeasance or other misconduct' }
];

// Validation Schema - Simplified with optional fields
const complianceGovernanceSchema = z.object({
  relationship_intended: z.string().min(1, 'Please select your relationship or intended relationship'),
  capacities: z.array(z.string()).min(1, 'At least one capacity must be selected'),
  current_relationships: z.array(z.any()).optional(),
  relationship_type: z.string().optional(),
  previous_relationships: z.array(z.any()).optional(),
  license_application_status: z.enum(['Approved', 'Refused', 'Withdrawn', 'Revoked']).optional(),
  license_application_reason: z.string().optional(),
  
  // Conduct fields
  conduct_censured: z.boolean().optional(),
  conduct_censured_details: z.string().optional(),
  conduct_disciplined: z.boolean().optional(),
  conduct_disciplined_details: z.string().optional(),
  conduct_warned: z.boolean().optional(),
  conduct_warned_details: z.string().optional(),
  conduct_publicly_criticised: z.boolean().optional(),
  conduct_publicly_criticised_details: z.string().optional(),
  conduct_court_investigation: z.boolean().optional(),
  conduct_court_investigation_details: z.string().optional(),
  conduct_regulatory_investigation: z.boolean().optional(),
  conduct_regulatory_investigation_details: z.string().optional(),
  conduct_professional_investigation: z.boolean().optional(),
  conduct_professional_investigation_details: z.string().optional(),
  conduct_code_of_ethics: z.boolean().optional(),
  conduct_code_of_ethics_details: z.string().optional(),
  
  // Financial fields
  financial_owe_person: z.boolean().optional(),
  financial_owe_person_details: z.string().optional(),
  financial_judgment_debtor: z.boolean().optional(),
  financial_judgment_debtor_details: z.string().optional(),
  financial_arranging_creditors: z.boolean().optional(),
  financial_arranging_creditors_details: z.string().optional(),
  
  // Insolvency fields
  insolvency_declared_insolvent: z.boolean().optional(),
  insolvency_declared_insolvent_details: z.string().optional(),
  insolvency_bankrupt: z.boolean().optional(),
  insolvency_bankrupt_details: z.string().optional(),
  insolvency_wound_up: z.boolean().optional(),
  insolvency_wound_up_details: z.string().optional(),
  
  // Misconduct fields
  misconduct_sanctioned: z.boolean().optional(),
  misconduct_sanctioned_details: z.string().optional(),
  misconduct_fraud_malfeasance: z.boolean().optional(),
  misconduct_fraud_malfeasance_details: z.string().optional(),
  
  // Shares fields
  shares_number: z.string().optional(),
  shares_value: z.string().optional(),
  shares_class: z.string().optional(),
  beneficial_number: z.string().optional(),
  beneficial_value: z.string().optional(),
  beneficial_class: z.string().optional(),
  
  // Yes/No fields
  trustee_nominee: z.enum(['yes', 'no']).optional(),
  trustee_nominee_details: z.string().optional(),
  shares_charged: z.enum(['yes', 'no']).optional(),
  shares_charged_details: z.string().optional(),
  control: z.enum(['yes', 'no']).optional(),
  control_details: z.string().optional(),
  litigation: z.enum(['yes', 'no']).optional(),
  litigation_details: z.string().optional(),
});

type ComplianceGovernanceForm = z.infer<typeof complianceGovernanceSchema>;

// Input Component with disabled support
const Input = ({ label, name, register, error, placeholder, type = "text", required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <input
      type={type}
      {...register(name)}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error.message}</p>}
  </div>
);

// Textarea Component with disabled support
const Textarea = ({ label, name, register, error, placeholder, required = false, rows = 3, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <textarea
      {...register(name)}
      disabled={disabled}
      rows={rows}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error.message}</p>}
  </div>
);

// Modal Input Component with disabled support
const ModalInput = ({ label, value, onChange, error, placeholder, type = "text", required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <input
      type={type}
      value={value || ''}
      onChange={onChange}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
  </div>
);

// Modal Textarea Component with disabled support
const ModalTextarea = ({ label, value, onChange, error, placeholder, required = false, rows = 3, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <textarea
      rows={rows}
      value={value || ''}
      onChange={onChange}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
  </div>
);

// Modal for Current Institution with disabled support
const CurrentInstitutionModal = ({ isOpen, onClose, onSave, editingItem, canEdit = true }: any) => {
  const [institutionName, setInstitutionName] = useState(editingItem?.institution_name || '');
  const [fromDate, setFromDate] = useState(editingItem?.from_date || '');
  const [toDate, setToDate] = useState(editingItem?.to_date || '');
  const [capacities, setCapacities] = useState<string[]>(editingItem?.capacity || []);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleCapacityToggle = (capacity: string) => {
    if (!canEdit) return;
    setCapacities(prev =>
      prev.includes(capacity)
        ? prev.filter(c => c !== capacity)
        : [...prev, capacity]
    );
  };

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!institutionName) newErrors.institution_name = 'Institution name is required';
    if (!fromDate) newErrors.from_date = 'From date is required';
    if (capacities.length === 0) newErrors.capacities = 'At least one capacity must be selected';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingItem?.id || Date.now().toString(),
      institution_name: institutionName,
      from_date: fromDate,
      to_date: toDate,
      capacity: capacities,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingItem ? 'Edit Institution' : 'Add Institution'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Institution Name <span className="text-red-600">*</span></label>
            <select
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
                errors.institution_name ? 'border-red-600' : 'border-gray-300'
              }`}
            >
              <option value="">Select Institution Type</option>
              {institutionTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
            {errors.institution_name && <p className="text-red-600 text-xs mt-1">{errors.institution_name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <ModalInput 
              label="From Date" 
              value={fromDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFromDate(e.target.value)}
              type="month"
              placeholder="YYYY-MM"
              required
              error={errors.from_date}
              disabled={!canEdit}
            />
            <ModalInput 
              label="To Date" 
              value={toDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setToDate(e.target.value)}
              type="month"
              placeholder="YYYY-MM (leave blank if current)"
              error={errors.to_date}
              disabled={!canEdit}
            />
          </div>

          <div>
            <label className="form-label text-sm">Capacity <span className="text-red-600">*</span></label>
            <div className="space-y-2 mt-1">
              {capacityOptions.map(option => (
                <label key={option} className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    checked={capacities.includes(option)}
                    onChange={() => handleCapacityToggle(option)}
                    disabled={!canEdit}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{option}</span>
                </label>
              ))}
            </div>
            {errors.capacities && <p className="text-red-600 text-xs mt-1">{errors.capacities}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={handleSubmit}
                className="bg-purple-800 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-900"
              >
                Save Institution
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Modal for Previous Institution with disabled support
const PreviousInstitutionModal = ({ isOpen, onClose, onSave, editingItem, canEdit = true }: any) => {
  const [institutionName, setInstitutionName] = useState(editingItem?.institution_name || '');
  const [fromDate, setFromDate] = useState(editingItem?.from_date || '');
  const [toDate, setToDate] = useState(editingItem?.to_date || '');
  const [capacities, setCapacities] = useState<string[]>(editingItem?.capacity || []);
  const [reasonForLeaving, setReasonForLeaving] = useState(editingItem?.reason_for_leaving || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleCapacityToggle = (capacity: string) => {
    if (!canEdit) return;
    setCapacities(prev =>
      prev.includes(capacity)
        ? prev.filter(c => c !== capacity)
        : [...prev, capacity]
    );
  };

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!institutionName) newErrors.institution_name = 'Institution name is required';
    if (!fromDate) newErrors.from_date = 'From date is required';
    if (!toDate) newErrors.to_date = 'To date is required';
    if (capacities.length === 0) newErrors.capacities = 'At least one capacity must be selected';
    if (!reasonForLeaving) newErrors.reason_for_leaving = 'Reason for leaving is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingItem?.id || Date.now().toString(),
      institution_name: institutionName,
      from_date: fromDate,
      to_date: toDate,
      capacity: capacities,
      reason_for_leaving: reasonForLeaving,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingItem ? 'Edit Institution' : 'Add Institution'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Institution Name <span className="text-red-600">*</span></label>
            <select
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
                errors.institution_name ? 'border-red-600' : 'border-gray-300'
              }`}
            >
              <option value="">Select Institution Type</option>
              {institutionTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
            {errors.institution_name && <p className="text-red-600 text-xs mt-1">{errors.institution_name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <ModalInput 
              label="From Date" 
              value={fromDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFromDate(e.target.value)}
              type="month"
              placeholder="YYYY-MM"
              required
              error={errors.from_date}
              disabled={!canEdit}
            />
            <ModalInput 
              label="To Date" 
              value={toDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setToDate(e.target.value)}
              type="month"
              placeholder="YYYY-MM"
              required
              error={errors.to_date}
              disabled={!canEdit}
            />
          </div>

          <div>
            <label className="form-label text-sm">Capacity <span className="text-red-600">*</span></label>
            <div className="space-y-2 mt-1">
              {capacityOptions.map(option => (
                <label key={option} className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    checked={capacities.includes(option)}
                    onChange={() => handleCapacityToggle(option)}
                    disabled={!canEdit}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{option}</span>
                </label>
              ))}
            </div>
            {errors.capacities && <p className="text-red-600 text-xs mt-1">{errors.capacities}</p>}
          </div>

          <ModalTextarea 
            label="Reason for Leaving" 
            value={reasonForLeaving}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReasonForLeaving(e.target.value)}
            placeholder="Explain the reason for leaving this institution..."
            required
            rows={3}
            error={errors.reason_for_leaving}
            disabled={!canEdit}
          />

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={handleSubmit}
                className="bg-purple-800 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-900"
              >
                Save Institution
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Component
const ComplianceGovernance: React.FC = () => {
  const navigate = useNavigate();
  const [currentRelationships, setCurrentRelationships] = useState<CurrentInstitution[]>([]);
  const [previousRelationships, setPreviousRelationships] = useState<PreviousInstitution[]>([]);
  const [isCurrentModalOpen, setIsCurrentModalOpen] = useState(false);
  const [isPreviousModalOpen, setIsPreviousModalOpen] = useState(false);
  const [editingCurrent, setEditingCurrent] = useState<CurrentInstitution | null>(null);
  const [editingPrevious, setEditingPrevious] = useState<PreviousInstitution | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    license: false,
    conduct: false,
    financial: false,
    insolvency: false,
    misconduct: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ComplianceGovernanceForm>({
    resolver: zodResolver(complianceGovernanceSchema),
    defaultValues: {
      relationship_intended: '',
      capacities: [],
      current_relationships: [],
      previous_relationships: [],
      relationship_type: '',
      license_application_status: 'Approved',
      license_application_reason: '',
      conduct_censured: false,
      conduct_censured_details: '',
      conduct_disciplined: false,
      conduct_disciplined_details: '',
      conduct_warned: false,
      conduct_warned_details: '',
      conduct_publicly_criticised: false,
      conduct_publicly_criticised_details: '',
      conduct_court_investigation: false,
      conduct_court_investigation_details: '',
      conduct_regulatory_investigation: false,
      conduct_regulatory_investigation_details: '',
      conduct_professional_investigation: false,
      conduct_professional_investigation_details: '',
      conduct_code_of_ethics: false,
      conduct_code_of_ethics_details: '',
      financial_owe_person: false,
      financial_owe_person_details: '',
      financial_judgment_debtor: false,
      financial_judgment_debtor_details: '',
      financial_arranging_creditors: false,
      financial_arranging_creditors_details: '',
      insolvency_declared_insolvent: false,
      insolvency_declared_insolvent_details: '',
      insolvency_bankrupt: false,
      insolvency_bankrupt_details: '',
      insolvency_wound_up: false,
      insolvency_wound_up_details: '',
      misconduct_sanctioned: false,
      misconduct_sanctioned_details: '',
      misconduct_fraud_malfeasance: false,
      misconduct_fraud_malfeasance_details: '',
      shares_number: '',
      shares_value: '',
      shares_class: '',
      beneficial_number: '',
      beneficial_value: '',
      beneficial_class: '',
      trustee_nominee: 'no',
      trustee_nominee_details: '',
      shares_charged: 'no',
      shares_charged_details: '',
      control: 'no',
      control_details: '',
      litigation: 'no',
      litigation_details: '',
    }
  });

  // Check application status for edit permissions
  useEffect(() => {
    const checkEditPermission = async () => {
      try {
        const status = await api.getApplicationStatus();
        setApplicationStatus(status.status);
        
        const editable = ['draft', 'submitted', 'pending'].includes(status.status);
        setCanEdit(editable);
        
        if (status.status === 'under_review') {
          setStatusMessage('⏳ Your application is under review. You cannot make changes at this time.');
        } else if (status.status === 'approved') {
          setStatusMessage('✅ Your application has been approved. No further changes are allowed.');
        } else if (status.status === 'rejected') {
          setStatusMessage('❌ Your application was rejected. Please contact support.');
        } else if (status.status === 'pending') {
          setStatusMessage('📝 Additional information requested. Please update the required fields.');
        } else if (status.status === 'submitted') {
          setStatusMessage('✓ Your application has been submitted. You can still make changes until review begins.');
        }
      } catch (error) {
        console.error('Error checking application status:', error);
      }
    };
    checkEditPermission();
  }, []);

  const capacities = watch('capacities');
  const licenseStatus = watch('license_application_status');
  const trusteeNominee = watch('trustee_nominee');
  const sharesCharged = watch('shares_charged');
  const control = watch('control');
  const litigation = watch('litigation');

  // Load saved data from API
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const result = await api.getComplianceGovernance();
        if (result.data) {
          const data = result.data;
          setCurrentRelationships(data.current_relationships || []);
          setPreviousRelationships(data.previous_relationships || []);
          
          Object.keys(data).forEach(key => {
            if (data[key] !== undefined && data[key] !== null) {
              setValue(key as any, data[key]);
            }
          });
        }
      } catch (error) {
        console.error('Error loading compliance data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  // Save data to API
  const saveToBackend = async (data: any) => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      throw new Error('Cannot save - application locked');
    }
    
    try {
      await api.saveComplianceGovernance(data);
    } catch (error) {
      console.error('Error saving compliance governance:', error);
      throw error;
    }
  };

  const handleAddCurrent = async (item: CurrentInstitution) => {
    if (!canEdit) return;
    
    const existingIndex = currentRelationships.findIndex(i => i.id === item.id);
    let newItems;
    if (existingIndex >= 0) {
      newItems = [...currentRelationships];
      newItems[existingIndex] = item;
    } else {
      newItems = [...currentRelationships, item];
    }
    setCurrentRelationships(newItems);
    setValue('current_relationships', newItems as any);
    const formData = watch();
    await saveToBackend({ ...formData, current_relationships: newItems, previous_relationships: previousRelationships });
  };

  const handleDeleteCurrent = async (id: string) => {
    if (!canEdit) return;
    
    if (confirm('Are you sure you want to delete this institution?')) {
      const newItems = currentRelationships.filter(i => i.id !== id);
      setCurrentRelationships(newItems);
      setValue('current_relationships', newItems as any);
      const formData = watch();
      await saveToBackend({ ...formData, current_relationships: newItems, previous_relationships: previousRelationships });
    }
  };

  const handleAddPrevious = async (item: PreviousInstitution) => {
    if (!canEdit) return;
    
    const existingIndex = previousRelationships.findIndex(i => i.id === item.id);
    let newItems;
    if (existingIndex >= 0) {
      newItems = [...previousRelationships];
      newItems[existingIndex] = item;
    } else {
      newItems = [...previousRelationships, item];
    }
    setPreviousRelationships(newItems);
    setValue('previous_relationships', newItems as any);
    const formData = watch();
    await saveToBackend({ ...formData, current_relationships: currentRelationships, previous_relationships: newItems });
  };

  const handleDeletePrevious = async (id: string) => {
    if (!canEdit) return;
    
    if (confirm('Are you sure you want to delete this institution?')) {
      const newItems = previousRelationships.filter(i => i.id !== id);
      setPreviousRelationships(newItems);
      setValue('previous_relationships', newItems as any);
      const formData = watch();
      await saveToBackend({ ...formData, current_relationships: currentRelationships, previous_relationships: newItems });
    }
  };

  const handleCapacityToggle = (capacity: string) => {
    const current = capacities || [];
    const newCapacities = current.includes(capacity)
      ? current.filter(c => c !== capacity)
      : [...current, capacity];
    setValue('capacities', newCapacities);
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleConductChange = (id: string, value: boolean) => {
    setValue(`conduct_${id}` as any, value);
    if (!value) {
      setValue(`conduct_${id}_details` as any, '');
    }
  };

  const handleFinancialChange = (id: string, value: boolean) => {
    setValue(`financial_${id}` as any, value);
    if (!value) {
      setValue(`financial_${id}_details` as any, '');
    }
  };

  const handleInsolvencyChange = (id: string, value: boolean) => {
    setValue(`insolvency_${id}` as any, value);
    if (!value) {
      setValue(`insolvency_${id}_details` as any, '');
    }
  };

  const handleMisconductChange = (id: string, value: boolean) => {
    setValue(`misconduct_${id}` as any, value);
    if (!value) {
      setValue(`misconduct_${id}_details` as any, '');
    }
  };

  const onSubmit = async (data: ComplianceGovernanceForm) => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      return;
    }
    
    const allData = {
      ...data,
      current_relationships: currentRelationships,
      previous_relationships: previousRelationships,
    };
    await saveToBackend(allData);
    alert('Compliance and governance information saved successfully!');
    navigate('/police-report');
  };

  const onError = (errors: any) => {
    console.log('Form errors:', errors);
    alert('Please fill in all required fields (marked with red *)');
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-purple-900">Compliance & Governance</h1>
          <p className="text-gray-600 mt-1">All fields marked with <span className="text-red-600">*</span> are required</p>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div className={`mb-4 p-3 rounded-lg ${
            applicationStatus === 'under_review' ? 'bg-yellow-50 border border-yellow-200 text-yellow-800' :
            applicationStatus === 'approved' ? 'bg-green-50 border border-green-200 text-green-800' :
            applicationStatus === 'rejected' ? 'bg-red-50 border border-red-200 text-red-800' :
            applicationStatus === 'pending' ? 'bg-orange-50 border border-orange-200 text-orange-800' :
            'bg-blue-50 border border-blue-200 text-blue-800'
          }`}>
            <p className="text-sm">{statusMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-8">
          {/* Introduction Section */}
          <div className="border rounded-lg p-5 bg-purple-50">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Applicant's Relationship or Intended Relationship</h2>
            <div>
              <label className="form-label text-sm">
                Select the type of institution <span className="text-red-600">*</span>
              </label>
              <select
                {...register('relationship_intended')}
                disabled={!canEdit}
                className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'} focus:outline-none focus:border-purple-600 ${
                  errors.relationship_intended ? 'border-red-600' : 'border-gray-300'
                }`}
              >
                <option value="">Select Institution Type</option>
                {institutionTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              {errors.relationship_intended && <p className="text-red-600 text-xs mt-1">{errors.relationship_intended.message}</p>}
            </div>
          </div>

          {/* Section 5.6 - Capacity */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Capacity <span className="text-red-600">*</span></h2>
            <div className="grid grid-cols-2 gap-3">
              {capacityOptions.map(option => (
                <label key={option} className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                  <input
                    type="checkbox"
                    checked={capacities?.includes(option) || false}
                    onChange={() => handleCapacityToggle(option)}
                    disabled={!canEdit}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{option}</span>
                </label>
              ))}
            </div>
            {errors.capacities && <p className="text-red-600 text-xs mt-2">{errors.capacities.message}</p>}
          </div>

          {/* Section 5.7 - Current Relationships */}
          <div className="border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-purple-900">Current Relationship with Other Institution(s)</h2>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCurrent(null);
                    setIsCurrentModalOpen(true);
                  }}
                  className="bg-purple-800 text-white px-3 py-1.5 text-sm rounded-lg hover:bg-purple-900 flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add Institution
                </button>
              )}
            </div>

            {currentRelationships.length === 0 ? (
              <div className="border-2 border-dashed border-red-300 bg-red-50 rounded-lg p-4 text-center">
                <p className="text-red-600 text-sm">⚠️ At least one current relationship is required. Click "Add Institution" to add.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {currentRelationships.map((item) => (
                  <div key={item.id} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="font-medium">{item.institution_name}</div>
                        <div className="text-sm text-gray-600">
                          {item.from_date} - {item.to_date || 'Present'}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          Capacity: {item.capacity.join(', ')}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCurrent(item);
                              setIsCurrentModalOpen(true);
                            }}
                            className="text-purple-600 hover:text-purple-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCurrent(item.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 5.8 - Relationship Type */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">State whether other institutions are related to the institution and specify the type of relationship</h2>
            <Textarea 
              name="relationship_type"
              register={register}
              error={errors.relationship_type}
              placeholder="If any of the above institutions are related to the entity, specify the type of relationship (e.g., subsidiary, affiliate, parent company, etc.)"
              rows={3}
              disabled={!canEdit}
            />
          </div>

          {/* Section 5.9 - Previous Relationships */}
          <div className="border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-purple-900">Previous Relationship with Other Institution(s)</h2>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPrevious(null);
                    setIsPreviousModalOpen(true);
                  }}
                  className="bg-purple-800 text-white px-3 py-1.5 text-sm rounded-lg hover:bg-purple-900 flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add Previous Institution
                </button>
              )}
            </div>

            {previousRelationships.length === 0 ? (
              <p className="text-gray-600 text-sm text-center py-4 bg-gray-50 rounded-lg">
                No previous institutions added. Click "Add Previous Institution" to add.
              </p>
            ) : (
              <div className="space-y-3">
                {previousRelationships.map((item) => (
                  <div key={item.id} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="font-medium">{item.institution_name}</div>
                        <div className="text-sm text-gray-600">
                          {item.from_date} - {item.to_date}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          Capacity: {item.capacity.join(', ')}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          Reason: {item.reason_for_leaving}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrevious(item);
                              setIsPreviousModalOpen(true);
                            }}
                            className="text-purple-600 hover:text-purple-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePrevious(item.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 6.0 - Previous License Applications */}
          <div className="border rounded-lg p-5">
            <button
              type="button"
              onClick={() => toggleSection('license')}
              className="w-full flex justify-between items-center"
            >
              <h2 className="text-lg font-semibold text-purple-900">Previous Application for Insurance, Banking, Securities or Pensions Licence <span className="text-red-600">*</span></h2>
              {expandedSections.license ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            
            {expandedSections.license && (
              <div className="mt-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  {licenseOptions.map(option => (
                    <label key={option} className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                      <input
                        type="radio"
                        value={option}
                        {...register('license_application_status')}
                        disabled={!canEdit}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">{option}</span>
                    </label>
                  ))}
                </div>
                
                {licenseStatus && licenseStatus !== 'Approved' && (
                  <Textarea 
                    label="Provide Reasons"
                    name="license_application_reason"
                    register={register}
                    error={errors.license_application_reason}
                    placeholder="Please provide reasons for the status above..."
                    rows={3}
                    disabled={!canEdit}
                  />
                )}
              </div>
            )}
          </div>

          {/* Section 6.1 - Professional Conduct */}
          <div className="border rounded-lg p-5">
            <button
              type="button"
              onClick={() => toggleSection('conduct')}
              className="w-full flex justify-between items-center"
            >
              <h2 className="text-lg font-semibold text-purple-900">Professional Conduct History <span className="text-red-600">*</span></h2>
              {expandedSections.conduct ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            
            {expandedSections.conduct && (
              <div className="mt-4 space-y-4">
                {conductItems.map(item => {
                  const value = watch(`conduct_${item.id}` as any);
                  return (
                    <div key={item.id} className="border-b pb-3">
                      <label className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-medium">{item.label}</span>
                        <div className="flex gap-3">
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === true}
                              onChange={() => handleConductChange(item.id, true)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">Yes</span>
                          </label>
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === false}
                              onChange={() => handleConductChange(item.id, false)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">No</span>
                          </label>
                        </div>
                      </label>
                      {value && (
                        <Textarea
                          label="Provide Details"
                          name={`conduct_${item.id}_details`}
                          register={register}
                          placeholder="Please provide details..."
                          rows={2}
                          disabled={!canEdit}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6.2 - Financial Status */}
          <div className="border rounded-lg p-5">
            <button
              type="button"
              onClick={() => toggleSection('financial')}
              className="w-full flex justify-between items-center"
            >
              <h2 className="text-lg font-semibold text-purple-900">6.2 Financial Status <span className="text-red-600">*</span></h2>
              {expandedSections.financial ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            
            {expandedSections.financial && (
              <div className="mt-4 space-y-4">
                {financialItems.map(item => {
                  const value = watch(`financial_${item.id}` as any);
                  return (
                    <div key={item.id} className="border-b pb-3">
                      <label className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-medium">{item.label}</span>
                        <div className="flex gap-3">
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === true}
                              onChange={() => handleFinancialChange(item.id, true)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">Yes</span>
                          </label>
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === false}
                              onChange={() => handleFinancialChange(item.id, false)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">No</span>
                          </label>
                        </div>
                      </label>
                      {value && (
                        <Textarea
                          label="Provide Details"
                          name={`financial_${item.id}_details`}
                          register={register}
                          placeholder="Please provide details..."
                          rows={2}
                          disabled={!canEdit}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6.3 - Insolvency/Bankruptcy */}
          <div className="border rounded-lg p-5">
            <button
              type="button"
              onClick={() => toggleSection('insolvency')}
              className="w-full flex justify-between items-center"
            >
              <h2 className="text-lg font-semibold text-purple-900">6.3 Insolvency & Bankruptcy <span className="text-red-600">*</span></h2>
              {expandedSections.insolvency ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            
            {expandedSections.insolvency && (
              <div className="mt-4 space-y-4">
                {insolvencyItems.map(item => {
                  const value = watch(`insolvency_${item.id}` as any);
                  return (
                    <div key={item.id} className="border-b pb-3">
                      <label className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-medium">{item.label}</span>
                        <div className="flex gap-3">
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === true}
                              onChange={() => handleInsolvencyChange(item.id, true)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">Yes</span>
                          </label>
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === false}
                              onChange={() => handleInsolvencyChange(item.id, false)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">No</span>
                          </label>
                        </div>
                      </label>
                      {value && (
                        <Textarea
                          label="Provide Details"
                          name={`insolvency_${item.id}_details`}
                          register={register}
                          placeholder="Please provide details..."
                          rows={2}
                          disabled={!canEdit}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6.4 - Misconduct/Sanctions */}
          <div className="border rounded-lg p-5">
            <button
              type="button"
              onClick={() => toggleSection('misconduct')}
              className="w-full flex justify-between items-center"
            >
              <h2 className="text-lg font-semibold text-purple-900">6.4 Misconduct & Sanctions <span className="text-red-600">*</span></h2>
              {expandedSections.misconduct ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            
            {expandedSections.misconduct && (
              <div className="mt-4 space-y-4">
                {misconductItems.map(item => {
                  const value = watch(`misconduct_${item.id}` as any);
                  return (
                    <div key={item.id} className="border-b pb-3">
                      <label className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-medium">{item.label}</span>
                        <div className="flex gap-3">
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === true}
                              onChange={() => handleMisconductChange(item.id, true)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">Yes</span>
                          </label>
                          <label className={`flex items-center gap-1 ${!canEdit ? 'opacity-50' : ''}`}>
                            <input
                              type="radio"
                              checked={value === false}
                              onChange={() => handleMisconductChange(item.id, false)}
                              disabled={!canEdit}
                              className="w-4 h-4"
                            />
                            <span className="text-sm">No</span>
                          </label>
                        </div>
                      </label>
                      {value && (
                        <Textarea
                          label="Provide Details"
                          name={`misconduct_${item.id}_details`}
                          register={register}
                          placeholder="Please provide details..."
                          rows={2}
                          disabled={!canEdit}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 6.5 & 6.6 - Shares */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Shares Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-md font-medium text-gray-700 mb-3">6.5 Shares in Institution</h3>
                <Input label="Number of Shares" name="shares_number" register={register} placeholder="e.g., 10,000" disabled={!canEdit} />
                <Input label="Value (GHS)" name="shares_value" register={register} placeholder="e.g., 600,000" disabled={!canEdit} />
                <Input label="Class of Shares" name="shares_class" register={register} placeholder="e.g., Ordinary, Preference" disabled={!canEdit} />
              </div>
              <div>
                <h3 className="text-md font-medium text-gray-700 mb-3">6.6 Beneficial Ownership</h3>
                <Input label="Number of Shares" name="beneficial_number" register={register} placeholder="e.g., 10,000" disabled={!canEdit} />
                <Input label="Value (GHS)" name="beneficial_value" register={register} placeholder="e.g., 600,000" disabled={!canEdit} />
                <Input label="Class of Shares" name="beneficial_class" register={register} placeholder="e.g., Ordinary, Preference" disabled={!canEdit} />
              </div>
            </div>
          </div>

          {/* Section 6.7 - 7.0 - Yes/No with Details */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Additional Declarations <span className="text-red-600">*</span></h2>
            <div className="space-y-5">
              {/* 6.7 Trustee/Nominee */}
              <div className="border-b pb-4">
                <label className="form-label text-sm">Do you hold shares as trustee or nominee in the institution? <span className="text-red-600">*</span></label>
                <div className="flex gap-4 mt-1">
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('trustee_nominee')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('trustee_nominee')} disabled={!canEdit} />
                    <span>No</span>
                  </label>
                </div>
                {trusteeNominee === 'yes' && (
                  <Textarea name="trustee_nominee_details" register={register} placeholder="Please provide details..." rows={2} disabled={!canEdit} />
                )}
              </div>

              {/* 6.8 Shares Charged */}
              <div className="border-b pb-4">
                <label className="form-label text-sm">Are shares legally or equitably charged to any party? <span className="text-red-600">*</span></label>
                <div className="flex gap-4 mt-1">
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('shares_charged')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('shares_charged')} disabled={!canEdit} />
                    <span>No</span>
                  </label>
                </div>
                {sharesCharged === 'yes' && (
                  <Textarea name="shares_charged_details" register={register} placeholder="Please provide details..." rows={2} disabled={!canEdit} />
                )}
              </div>

              {/* 6.9 Control */}
              <div className="border-b pb-4">
                <label className="form-label text-sm">Does your shares entitle you to exercise control in the institution? <span className="text-red-600">*</span></label>
                <div className="flex gap-4 mt-1">
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('control')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('control')} disabled={!canEdit} />
                    <span>No</span>
                  </label>
                </div>
                {control === 'yes' && (
                  <Textarea name="control_details" register={register} placeholder="Please provide details..." rows={2} disabled={!canEdit} />
                )}
              </div>

              {/* 7.0 Anticipated Litigation */}
              <div>
                <label className="form-label text-sm">7.0 Do you anticipate any litigation related to yourself, profession, or any other party in Ghana or abroad? <span className="text-red-600">*</span></label>
                <div className="flex gap-4 mt-1">
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('litigation')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('litigation')} disabled={!canEdit} />
                    <span>No</span>
                  </label>
                </div>
                {litigation === 'yes' && (
                  <Textarea name="litigation_details" register={register} placeholder="Please provide details of anticipated litigation..." rows={3} disabled={!canEdit} />
                )}
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/insurance-profile')} 
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              ← Back
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting || !canEdit} 
              className="bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save & Continue →'}
            </button>
          </div>
        </form>
      </div>

      {/* Modals */}
      <CurrentInstitutionModal
        isOpen={isCurrentModalOpen}
        onClose={() => {
          setIsCurrentModalOpen(false);
          setEditingCurrent(null);
        }}
        onSave={handleAddCurrent}
        editingItem={editingCurrent}
        canEdit={canEdit}
      />

      <PreviousInstitutionModal
        isOpen={isPreviousModalOpen}
        onClose={() => {
          setIsPreviousModalOpen(false);
          setEditingPrevious(null);
        }}
        onSave={handleAddPrevious}
        editingItem={editingPrevious}
        canEdit={canEdit}
      />
    </div>
  );
};

export default ComplianceGovernance;
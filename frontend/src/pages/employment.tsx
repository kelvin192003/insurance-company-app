import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { sortedOrganizations } from '../data/organizations';
import { api } from '../services/api';

// Types
type EmploymentType = 'formal' | 'self_employed' | 'national_service' | 'apprenticeship' | 'unemployed' | 'security' | null;

interface EmploymentEntry {
  id: string;
  type: EmploymentType;
  organization_name?: string;
  business_name?: string;
  address: string;
  from_date: string;
  to_date?: string;
  position?: string;
  duties_description?: string;
  reason_for_leaving?: string;
  employee_number?: string;
  nature_of_business?: string;
  service_year?: string;
  trade_skill?: string;
  explanation?: string;
  activities_during_period?: string;
  branch_unit?: string;
  rank_position?: string;
  service_number?: string;
  enlistment_date?: string;
  enlistment_place?: string;
  discharge_date?: string;
  is_current: boolean;
}

// Input Component with disabled support
const Input = ({ label, value, onChange, error, placeholder, type = "text", required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <input
      type={type}
      value={value || ''}
      onChange={onChange}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      } ${disabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
      placeholder={placeholder || ''}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

// Textarea Component with disabled support
const Textarea = ({ label, value, onChange, error, placeholder, required = false, rows = 3, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <textarea
      value={value || ''}
      onChange={onChange}
      disabled={disabled}
      rows={rows}
      className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      } ${disabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
      placeholder={placeholder || ''}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

// Checkbox Component with disabled support
const Checkbox = ({ label, checked, onChange, disabled = false }: any) => (
  <div className="flex items-center gap-2 mt-2">
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="w-4 h-4 text-purple-600 disabled:opacity-50"
    />
    <label className="form-label text-sm mb-0">{label}</label>
  </div>
);

// Autocomplete Input Component for Organizations with disabled support
const AutocompleteOrgInput = ({ value, onChange, placeholder, label, error, required = false, disabled = false }: any) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredOrgs, setFilteredOrgs] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState(value || '');
  
  useEffect(() => {
    setInputValue(value || '');
  }, [value]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);
    
    if (newValue.length > 1) {
      const filtered = sortedOrganizations.filter((org: string) => 
        org.toLowerCase().includes(newValue.toLowerCase())
      );
      setFilteredOrgs(filtered.slice(0, 15));
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };
  
  const handleSelectOrg = (org: string) => {
    setInputValue(org);
    onChange(org);
    setShowSuggestions(false);
  };
  
  return (
    <div>
      <label className="form-label text-sm">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <div className="relative">
        <input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          disabled={disabled}
          placeholder={placeholder}
          className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 ${
            error ? 'border-red-500' : 'border-gray-300'
          } ${disabled ? 'bg-gray-100 cursor-not-allowed' : ''}`}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        />
        {showSuggestions && filteredOrgs.length > 0 && !disabled && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredOrgs.map((org, idx) => (
              <div
                key={idx}
                className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                onClick={() => handleSelectOrg(org)}
              >
                {org}
              </div>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
    </div>
  );
};

// Add/Edit Modal Component with disabled support
const EmploymentModal = ({ isOpen, onClose, onSave, editingEntry, canEdit = true }: any) => {
  const [selectedType, setSelectedType] = useState<EmploymentType>(editingEntry?.type || null);
  const [isCurrent, setIsCurrent] = useState<boolean>(editingEntry?.is_current || false);
  const [formData, setFormData] = useState<any>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (isOpen && editingEntry) {
      setSelectedType(editingEntry.type);
      setIsCurrent(editingEntry.is_current || false);
      setFormData({
        organization_name: editingEntry.organization_name || '',
        business_name: editingEntry.business_name || '',
        address: editingEntry.address || '',
        from_date: editingEntry.from_date || '',
        to_date: editingEntry.to_date || '',
        position: editingEntry.position || '',
        duties_description: editingEntry.duties_description || '',
        reason_for_leaving: editingEntry.reason_for_leaving || '',
        employee_number: editingEntry.employee_number || '',
        nature_of_business: editingEntry.nature_of_business || '',
        service_year: editingEntry.service_year || '',
        trade_skill: editingEntry.trade_skill || '',
        explanation: editingEntry.explanation || '',
        activities_during_period: editingEntry.activities_during_period || '',
        branch_unit: editingEntry.branch_unit || '',
        rank_position: editingEntry.rank_position || '',
        service_number: editingEntry.service_number || '',
        enlistment_date: editingEntry.enlistment_date || '',
        enlistment_place: editingEntry.enlistment_place || '',
        discharge_date: editingEntry.discharge_date || '',
      });
    } else if (isOpen && !editingEntry) {
      setSelectedType(null);
      setIsCurrent(false);
      setFormData({});
    }
  }, [isOpen, editingEntry]);

  const handleInputChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (selectedType === 'formal') {
      if (!formData.organization_name) newErrors.organization_name = 'Organization name is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.from_date) newErrors.from_date = 'Start date is required';
      if (!formData.position) newErrors.position = 'Position is required';
      if (!formData.duties_description) newErrors.duties_description = 'Duties description is required';
    } else if (selectedType === 'self_employed') {
      if (!formData.business_name) newErrors.business_name = 'Business name is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.from_date) newErrors.from_date = 'Start date is required';
      if (!formData.position) newErrors.position = 'Position/Role is required';
      if (!formData.nature_of_business) newErrors.nature_of_business = 'Nature of business is required';
      if (!formData.duties_description) newErrors.duties_description = 'Duties description is required';
    } else if (selectedType === 'national_service') {
      if (!formData.organization_name) newErrors.organization_name = 'Service organization is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.service_year) newErrors.service_year = 'Service year is required';
      if (!formData.position) newErrors.position = 'Role/Position is required';
      if (!formData.duties_description) newErrors.duties_description = 'Duties description is required';
    } else if (selectedType === 'apprenticeship') {
      if (!formData.organization_name) newErrors.organization_name = 'Training organization is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.from_date) newErrors.from_date = 'Start date is required';
      if (!formData.to_date) newErrors.to_date = 'End date is required';
      if (!formData.trade_skill) newErrors.trade_skill = 'Trade/Skill is required';
      if (!formData.duties_description) newErrors.duties_description = 'Training description is required';
    } else if (selectedType === 'unemployed') {
      if (!formData.from_date) newErrors.from_date = 'Start date is required';
      if (!formData.to_date) newErrors.to_date = 'End date is required';
      if (!formData.explanation) newErrors.explanation = 'Explanation is required';
    } else if (selectedType === 'security') {
      if (!formData.branch_unit) newErrors.branch_unit = 'Branch/Unit is required';
      if (!formData.address) newErrors.address = 'Address is required';
      if (!formData.rank_position) newErrors.rank_position = 'Rank/Position is required';
      if (!formData.service_number) newErrors.service_number = 'Service number is required';
      if (!formData.enlistment_date) newErrors.enlistment_date = 'Date of enlistment is required';
      if (!formData.enlistment_place) newErrors.enlistment_place = 'Place of enlistment is required';
      if (!formData.reason_for_leaving) newErrors.reason_for_leaving = 'Reason for leaving is required';
      if (!formData.duties_description) newErrors.duties_description = 'Description of duties is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = () => {
    if (!selectedType) {
      alert('Please select employment type');
      return;
    }
    
    if (!validateForm()) return;
    
    const newEntry: any = {
      id: editingEntry?.id || Date.now().toString(),
      type: selectedType,
      is_current: isCurrent,
      address: formData.address || '',
      from_date: formData.from_date || '',
      to_date: isCurrent ? '' : formData.to_date,
      duties_description: formData.duties_description || '',
    };
    
    if (selectedType === 'formal') {
      newEntry.organization_name = formData.organization_name;
      newEntry.position = formData.position;
      newEntry.employee_number = formData.employee_number;
      newEntry.reason_for_leaving = formData.reason_for_leaving;
    } else if (selectedType === 'self_employed') {
      newEntry.business_name = formData.business_name;
      newEntry.position = formData.position;
      newEntry.nature_of_business = formData.nature_of_business;
      newEntry.reason_for_leaving = formData.reason_for_leaving;
    } else if (selectedType === 'national_service') {
      newEntry.organization_name = formData.organization_name;
      newEntry.service_year = formData.service_year;
      newEntry.position = formData.position;
    } else if (selectedType === 'apprenticeship') {
      newEntry.organization_name = formData.organization_name;
      newEntry.trade_skill = formData.trade_skill;
      newEntry.to_date = formData.to_date;
    } else if (selectedType === 'unemployed') {
      newEntry.explanation = formData.explanation;
      newEntry.activities_during_period = formData.activities_during_period;
      newEntry.to_date = formData.to_date;
    } else if (selectedType === 'security') {
      newEntry.branch_unit = formData.branch_unit;
      newEntry.rank_position = formData.rank_position;
      newEntry.service_number = formData.service_number;
      newEntry.enlistment_date = formData.enlistment_date;
      newEntry.enlistment_place = formData.enlistment_place;
      newEntry.discharge_date = formData.discharge_date;
      newEntry.reason_for_leaving = formData.reason_for_leaving;
    }
    
    onSave(newEntry);
    onClose();
  };

  const employmentTypes = [
    { value: 'formal', label: 'Formal Employment' },
    { value: 'self_employed', label: 'Self-Employment' },
    { value: 'national_service', label: 'National Service' },
    { value: 'apprenticeship', label: 'Apprenticeship/Training' },
    { value: 'unemployed', label: 'Unemployment Period' },
    { value: 'security', label: 'Security Service' },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingEntry ? 'Edit Employment' : 'Add Employment'}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Dropdown for Employment Type */}
          <div className="mb-6">
            <label className="form-label text-sm">
              Employment Type <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedType || ''}
              onChange={(e) => setSelectedType(e.target.value as EmploymentType)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500`}
            >
              <option value="">Select Employment Type</option>
              {employmentTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          {selectedType && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedType === 'formal' && (
                  <>
                    <div className="md:col-span-2">
                      <AutocompleteOrgInput 
                        label="Organization Name" 
                        value={formData.organization_name || ''}
                        onChange={(val: string) => handleInputChange('organization_name', val)}
                        placeholder="Start typing organization name..."
                        error={errors.organization_name}
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Address" 
                      value={formData.address || ''}
                      onChange={(e: any) => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      placeholder="e.g., Accra, Ghana"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Employee Number" 
                      value={formData.employee_number || ''}
                      onChange={(e: any) => handleInputChange('employee_number', e.target.value)}
                      placeholder="e.g., EMP-12345"
                      disabled={!canEdit}
                    />
                    <Input 
                      label="From Date" 
                      value={formData.from_date || ''}
                      onChange={(e: any) => handleInputChange('from_date', e.target.value)}
                      error={errors.from_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <div>
                      <Input 
                        label="To Date" 
                        value={isCurrent ? '' : (formData.to_date || '')}
                        onChange={(e: any) => handleInputChange('to_date', e.target.value)}
                        type="month"
                        disabled={!canEdit || isCurrent}
                      />
                      <Checkbox 
                        label="Currently employed here" 
                        checked={isCurrent}
                        onChange={(e: any) => {
                          setIsCurrent(e.target.checked);
                          if (e.target.checked) handleInputChange('to_date', '');
                        }}
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Position/Title" 
                      value={formData.position || ''}
                      onChange={(e: any) => handleInputChange('position', e.target.value)}
                      error={errors.position}
                      placeholder="e.g., Insurance Officer"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Description of Duties" 
                        value={formData.duties_description || ''}
                        onChange={(e: any) => handleInputChange('duties_description', e.target.value)}
                        error={errors.duties_description}
                        placeholder="e.g., Process insurance claims, Underwriting, Customer service"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Input 
                        label="Reason for Leaving" 
                        value={formData.reason_for_leaving || ''}
                        onChange={(e: any) => handleInputChange('reason_for_leaving', e.target.value)}
                        placeholder="e.g., Career advancement, Relocation"
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}

                {selectedType === 'self_employed' && (
                  <>
                    <div className="md:col-span-2">
                      <AutocompleteOrgInput 
                        label="Business Name" 
                        value={formData.business_name || ''}
                        onChange={(val: string) => handleInputChange('business_name', val)}
                        placeholder="Start typing business name..."
                        error={errors.business_name}
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Address" 
                      value={formData.address || ''}
                      onChange={(e: any) => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      placeholder="e.g., Accra, Ghana"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="From Date" 
                      value={formData.from_date || ''}
                      onChange={(e: any) => handleInputChange('from_date', e.target.value)}
                      error={errors.from_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <div>
                      <Input 
                        label="To Date" 
                        value={isCurrent ? '' : (formData.to_date || '')}
                        onChange={(e: any) => handleInputChange('to_date', e.target.value)}
                        type="month"
                        disabled={!canEdit || isCurrent}
                      />
                      <Checkbox 
                        label="Currently operating" 
                        checked={isCurrent}
                        onChange={(e: any) => {
                          setIsCurrent(e.target.checked);
                          if (e.target.checked) handleInputChange('to_date', '');
                        }}
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Position/Role" 
                      value={formData.position || ''}
                      onChange={(e: any) => handleInputChange('position', e.target.value)}
                      error={errors.position}
                      placeholder="e.g., Owner, Director"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Nature of Business" 
                      value={formData.nature_of_business || ''}
                      onChange={(e: any) => handleInputChange('nature_of_business', e.target.value)}
                      error={errors.nature_of_business}
                      placeholder="e.g., Retail, Consulting"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Description of Duties" 
                        value={formData.duties_description || ''}
                        onChange={(e: any) => handleInputChange('duties_description', e.target.value)}
                        error={errors.duties_description}
                        placeholder="e.g., Managing operations, Client relations"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Input 
                        label="Reason for Closure/Change" 
                        value={formData.reason_for_leaving || ''}
                        onChange={(e: any) => handleInputChange('reason_for_leaving', e.target.value)}
                        placeholder="e.g., Business sold, Retired"
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}

                {selectedType === 'national_service' && (
                  <>
                    <div className="md:col-span-2">
                      <AutocompleteOrgInput 
                        label="Service Organization" 
                        value={formData.organization_name || ''}
                        onChange={(val: string) => handleInputChange('organization_name', val)}
                        placeholder="Start typing organization name..."
                        error={errors.organization_name}
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Address" 
                      value={formData.address || ''}
                      onChange={(e: any) => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      placeholder="e.g., Accra, Ghana"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Service Year" 
                      value={formData.service_year || ''}
                      onChange={(e: any) => handleInputChange('service_year', e.target.value)}
                      error={errors.service_year}
                      placeholder="e.g., 2023-2024"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Role/Position" 
                      value={formData.position || ''}
                      onChange={(e: any) => handleInputChange('position', e.target.value)}
                      error={errors.position}
                      placeholder="e.g., Teaching Assistant"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Description of Duties" 
                        value={formData.duties_description || ''}
                        onChange={(e: any) => handleInputChange('duties_description', e.target.value)}
                        error={errors.duties_description}
                        placeholder="e.g., Assisted in teaching, Administrative work"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}

                {selectedType === 'apprenticeship' && (
                  <>
                    <div className="md:col-span-2">
                      <AutocompleteOrgInput 
                        label="Training Organization" 
                        value={formData.organization_name || ''}
                        onChange={(val: string) => handleInputChange('organization_name', val)}
                        placeholder="Start typing organization name..."
                        error={errors.organization_name}
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <Input 
                      label="Address" 
                      value={formData.address || ''}
                      onChange={(e: any) => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      placeholder="e.g., Accra, Ghana"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="From Date" 
                      value={formData.from_date || ''}
                      onChange={(e: any) => handleInputChange('from_date', e.target.value)}
                      error={errors.from_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="To Date" 
                      value={formData.to_date || ''}
                      onChange={(e: any) => handleInputChange('to_date', e.target.value)}
                      error={errors.to_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Trade/Skill Learned" 
                      value={formData.trade_skill || ''}
                      onChange={(e: any) => handleInputChange('trade_skill', e.target.value)}
                      error={errors.trade_skill}
                      placeholder="e.g., Electrical Installation"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Training Description" 
                        value={formData.duties_description || ''}
                        onChange={(e: any) => handleInputChange('duties_description', e.target.value)}
                        error={errors.duties_description}
                        placeholder="e.g., Learned wiring, circuit installation"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}

                {selectedType === 'unemployed' && (
                  <>
                    <Input 
                      label="From Date" 
                      value={formData.from_date || ''}
                      onChange={(e: any) => handleInputChange('from_date', e.target.value)}
                      error={errors.from_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="To Date" 
                      value={formData.to_date || ''}
                      onChange={(e: any) => handleInputChange('to_date', e.target.value)}
                      error={errors.to_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Explanation/Reason" 
                        value={formData.explanation || ''}
                        onChange={(e: any) => handleInputChange('explanation', e.target.value)}
                        error={errors.explanation}
                        placeholder="e.g., Looking for job, Further studies"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Activities During Period" 
                        value={formData.activities_during_period || ''}
                        onChange={(e: any) => handleInputChange('activities_during_period', e.target.value)}
                        placeholder="e.g., Skills training, Volunteering"
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}

                {selectedType === 'security' && (
                  <>
                    <Input 
                      label="Branch/Unit" 
                      value={formData.branch_unit || ''}
                      onChange={(e: any) => handleInputChange('branch_unit', e.target.value)}
                      error={errors.branch_unit}
                      placeholder="e.g., Ghana Armed Forces - Army"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Address" 
                      value={formData.address || ''}
                      onChange={(e: any) => handleInputChange('address', e.target.value)}
                      error={errors.address}
                      placeholder="e.g., Accra, Ghana"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Rank/Position" 
                      value={formData.rank_position || ''}
                      onChange={(e: any) => handleInputChange('rank_position', e.target.value)}
                      error={errors.rank_position}
                      placeholder="e.g., Lieutenant"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Service Number" 
                      value={formData.service_number || ''}
                      onChange={(e: any) => handleInputChange('service_number', e.target.value)}
                      error={errors.service_number}
                      placeholder="e.g., GAF-12345"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Date of Enlistment" 
                      value={formData.enlistment_date || ''}
                      onChange={(e: any) => handleInputChange('enlistment_date', e.target.value)}
                      error={errors.enlistment_date}
                      type="month"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Place of Enlistment" 
                      value={formData.enlistment_place || ''}
                      onChange={(e: any) => handleInputChange('enlistment_place', e.target.value)}
                      error={errors.enlistment_place}
                      placeholder="e.g., Accra"
                      required 
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Date of Discharge" 
                      value={formData.discharge_date || ''}
                      onChange={(e: any) => handleInputChange('discharge_date', e.target.value)}
                      type="month"
                      disabled={!canEdit}
                    />
                    <Input 
                      label="Reason for Leaving" 
                      value={formData.reason_for_leaving || ''}
                      onChange={(e: any) => handleInputChange('reason_for_leaving', e.target.value)}
                      error={errors.reason_for_leaving}
                      placeholder="e.g., Retirement, Resignation"
                      required 
                      disabled={!canEdit}
                    />
                    <div className="md:col-span-2">
                      <Textarea 
                        label="Description of Duties" 
                        value={formData.duties_description || ''}
                        onChange={(e: any) => handleInputChange('duties_description', e.target.value)}
                        error={errors.duties_description}
                        placeholder="e.g., Security operations, Patrol duties"
                        required 
                        disabled={!canEdit}
                      />
                    </div>
                  </>
                )}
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
                    onClick={onSubmit}
                    className="bg-purple-600 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-700"
                  >
                    Save Employment
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Main Employment Page Component
const Employment: React.FC = () => {
  const navigate = useNavigate();
  const [employmentEntries, setEmploymentEntries] = useState<EmploymentEntry[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EmploymentEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');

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

  // Load saved data from API
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const result = await api.getEmployment();
        if (result.data && result.data.employment_data) {
          setEmploymentEntries(result.data.employment_data);
        }
      } catch (error) {
        console.error('Error loading employment data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, []);

  // Save data to API
  const saveToBackend = async (entries: EmploymentEntry[]) => {
    try {
      await api.saveEmployment({ employment_data: entries });
    } catch (error) {
      console.error('Error saving employment:', error);
      throw error;
    }
  };

  // Add or update entry
  const handleSaveEntry = async (entry: EmploymentEntry) => {
    if (!canEdit) {
      alert('You cannot make changes because your application is ' + applicationStatus);
      return;
    }
    
    const existingIndex = employmentEntries.findIndex(e => e.id === entry.id);
    let newEntries;
    
    if (existingIndex >= 0) {
      newEntries = [...employmentEntries];
      newEntries[existingIndex] = entry;
    } else {
      newEntries = [...employmentEntries, entry];
    }
    
    setEmploymentEntries(newEntries);
    await saveToBackend(newEntries);
    alert('Employment saved successfully!');
  };

  // Delete entry
  const handleDeleteEntry = async (id: string) => {
    if (!canEdit) {
      alert('You cannot delete entries because your application is ' + applicationStatus);
      return;
    }
    
    if (confirm('Are you sure you want to delete this employment entry?')) {
      const newEntries = employmentEntries.filter(e => e.id !== id);
      setEmploymentEntries(newEntries);
      await saveToBackend(newEntries);
      alert('Employment entry deleted successfully!');
    }
  };

  // Open modal for adding
  const openAddModal = () => {
    if (!canEdit) {
      alert('You cannot add entries because your application is ' + applicationStatus);
      return;
    }
    setEditingEntry(null);
    setIsModalOpen(true);
  };

  // Open modal for editing
  const openEditModal = (entry: EmploymentEntry) => {
    if (!canEdit) {
      alert('You cannot edit entries because your application is ' + applicationStatus);
      return;
    }
    setEditingEntry(entry);
    setIsModalOpen(true);
  };

  const getTypeText = (type: EmploymentType) => {
    switch (type) {
      case 'formal': return 'Formal Employment';
      case 'self_employed': return 'Self-Employment';
      case 'national_service': return 'National Service';
      case 'apprenticeship': return 'Apprenticeship';
      case 'unemployed': return 'Unemployed';
      case 'security': return 'Security Service';
      default: return '';
    }
  };

  const getOrgName = (entry: EmploymentEntry) => {
    if (entry.type === 'self_employed') return entry.business_name;
    if (entry.type === 'unemployed') return 'Unemployed Period';
    return entry.organization_name;
  };

  const getPosition = (entry: EmploymentEntry) => {
    if (entry.type === 'unemployed') return 'Not Applicable';
    if (entry.type === 'security') return entry.rank_position;
    if (entry.type === 'apprenticeship') return entry.trade_skill;
    if (entry.type === 'national_service') return entry.position;
    return entry.position;
  };

  const getDateRange = (entry: EmploymentEntry) => {
    if (entry.type === 'national_service') return entry.service_year;
    if (entry.is_current) return `${entry.from_date} - Present`;
    return `${entry.from_date} - ${entry.to_date || ''}`;
  };

  // Save and continue to next page
  const handleSaveAndContinue = async () => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      return;
    }
    
    if (employmentEntries.length === 0) {
      const confirm = window.confirm('You have not added any employment entries. Are you sure you want to continue?');
      if (!confirm) return;
    }
    
    try {
      await saveToBackend(employmentEntries);
      navigate('/economic-status');
    } catch (error) {
      console.error('Error saving before navigation:', error);
      alert('Error saving data. Please try again.');
    }
  };
  
  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-purple-900">Employment History</h1>
          <p className="text-gray-600 mt-1">All fields marked with <span className="text-red-500">*</span> are required</p>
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

        {/* Main Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="text-left p-3 font-semibold text-gray-700">Organization/Business</th>
                <th className="text-left p-3 font-semibold text-gray-700">Period</th>
                <th className="text-left p-3 font-semibold text-gray-700">Position/Role</th>
                <th className="text-left p-3 font-semibold text-gray-700">Duties Description</th>
                <th className="text-center p-3 font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {employmentEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center p-8 text-gray-500">
                    No employment entries yet. Click "Add Employment" below to get started.
                   </td>
                </tr>
              ) : (
                employmentEntries.map((entry) => (
                  <tr key={entry.id} className="border-b hover:bg-gray-50">
                    <td className="p-3">
                      <div className="font-medium">{getOrgName(entry)}</div>
                      <div className="text-xs text-gray-500 mt-1">{getTypeText(entry.type)}</div>
                    </td>
                    <td className="p-3">{getDateRange(entry)}</td>
                    <td className="p-3">{getPosition(entry)}</td>
                    <td className="p-3 max-w-md">
                      <div className="truncate">{entry.duties_description}</div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => openEditModal(entry)}
                          disabled={!canEdit}
                          className={`text-purple-600 hover:text-purple-800 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteEntry(entry.id)}
                          disabled={!canEdit}
                          className={`text-red-600 hover:text-red-800 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Add Button */}
        <div className="mt-4">
          <button
            onClick={openAddModal}
            disabled={!canEdit}
            className={`bg-purple-700 text-white px-4 py-2 rounded-lg hover:bg-purple-800 flex items-center gap-2 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Plus className="w-4 h-4" />
            Add Employment
          </button>
        </div>

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-8 mt-8 border-t">
          <button 
            type="button" 
            onClick={() => navigate('/education')} 
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            ← Back
          </button>
          <button 
            type="button" 
            onClick={handleSaveAndContinue}
            disabled={!canEdit}
            className={`bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            Save & Continue →
          </button>
        </div>
      </div>

      {/* Modal */}
      <EmploymentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveEntry}
        editingEntry={editingEntry}
        canEdit={canEdit}
      />
    </div>
  );
};

export default Employment;
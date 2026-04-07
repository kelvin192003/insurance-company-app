import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X, Upload, File, Eye, Download } from 'lucide-react';
import { allSchools, secondarySchools, tertiaryInstitutions } from '../data/schools';
import { api } from '../services/api';

// Types
type EducationLevel = 'secondary' | 'tertiary' | 'informal' | null;

interface EducationEntry {
  id: string;
  level: EducationLevel;
  institution_name: string;
  address: string;
  from_date: string;
  to_date: string;
  qualification?: string;
  student_id?: string;
  programme?: string;
  study_type?: 'full-time' | 'part-time';
  skills_acquired?: string;
  certificate_name?: string;
  certificate_path?: string;
  certificate_file?: File | null;
}

// Validation schema for the form (stored entries)
const educationSchema = z.object({
  education_entries: z.array(z.any()).optional(),
});

type EducationForm = z.infer<typeof educationSchema>;

// Input Component for Modal with disabled support
const ModalInput = ({ label, value, onChange, error, placeholder, type = "text", required = false, disabled = false }: any) => (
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
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      }`}
      placeholder={placeholder || ''}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

// Textarea Component for Modal with disabled support
const ModalTextarea = ({ label, value, onChange, error, placeholder, required = false, rows = 3, disabled = false }: any) => (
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
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      }`}
      placeholder={placeholder || ''}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

// Radio Group Component for Modal with disabled support
const ModalRadioGroup = ({ label, value, onChange, options, error, required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <div className="flex gap-4 mt-1">
      {options && options.map((opt: any) => (
        <label key={opt.value} className={`flex items-center gap-2 ${disabled ? 'opacity-50' : ''}`}>
          <input
            type="radio"
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            disabled={disabled}
          />
          <span className="text-sm">{opt.label}</span>
        </label>
      ))}
    </div>
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

// Autocomplete Input Component for Schools with disabled support
const AutocompleteSchoolInput = ({ 
  value, 
  onChange, 
  placeholder, 
  label, 
  error, 
  required = false,
  onLevelDetect,
  disabled = false
}: any) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSchools, setFilteredSchools] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState(value || '');
  
  useEffect(() => {
    setInputValue(value || '');
  }, [value]);
  
  const schoolsList = Array.isArray(allSchools) ? allSchools : [];
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);
    
    if (newValue.length > 1 && schoolsList.length > 0) {
      const filtered = schoolsList.filter((school: string) => 
        school && typeof school === 'string' && school.toLowerCase().includes(newValue.toLowerCase())
      );
      setFilteredSchools(filtered.slice(0, 15));
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };
  
  const handleSelectSchool = (school: string) => {
    setInputValue(school);
    onChange(school);
    setShowSuggestions(false);
    if (onLevelDetect && school) {
      if (secondarySchools && secondarySchools.includes(school)) {
        onLevelDetect('secondary');
      } else if (tertiaryInstitutions && tertiaryInstitutions.includes(school)) {
        onLevelDetect('tertiary');
      }
    }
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
          className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${
            error ? 'border-red-500' : 'border-gray-300'
          }`}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        />
        {showSuggestions && filteredSchools.length > 0 && !disabled && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredSchools.map((school, idx) => (
              <div
                key={idx}
                className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                onClick={() => handleSelectSchool(school)}
              >
                {school}
              </div>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
    </div>
  );
};

// Enhanced File Upload Component for Modal with disabled support
const ModalFileUpload = ({ 
  label, 
  onFileSelect, 
  fileName, 
  filePath, 
  onRemove, 
  required = false, 
  error,
  disabled = false
}: any) => {
  const [localFileName, setLocalFileName] = useState<string | null>(fileName || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isImage = fileName ? /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName) : false;
  
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  useEffect(() => {
    setLocalFileName(fileName || null);
    if (filePath && isImage) {
      const fullUrl = `http://localhost:5000${filePath}`;
      setPreviewUrl(fullUrl);
    }
  }, [fileName, filePath, isImage]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const file = e.target.files?.[0];
    if (file) {
      setLocalFileName(file.name);
      setFileSize(file.size);
      
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreviewUrl(reader.result as string);
        };
        reader.readAsDataURL(file);
      }
      
      onFileSelect(file);
    }
  };

  const removeFile = () => {
    if (disabled) return;
    setLocalFileName(null);
    setPreviewUrl(null);
    setFileSize(null);
    onRemove();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleViewFile = () => {
    if (previewUrl) {
      if (isImage) {
        setIsPreviewOpen(true);
      } else {
        window.open(previewUrl, '_blank');
      }
    } else if (filePath) {
      const fullUrl = `http://localhost:5000${filePath}`;
      if (isImage) {
        setPreviewUrl(fullUrl);
        setIsPreviewOpen(true);
      } else {
        window.open(fullUrl, '_blank');
      }
    }
  };

  const handleDownload = () => {
    if (filePath) {
      const fullUrl = `http://localhost:5000${filePath}`;
      const link = document.createElement('a');
      link.href = fullUrl;
      link.download = fileName || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <>
      <div>
        <label className="form-label text-sm">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
        
        <div className={`border-2 border-dashed rounded-lg p-3 transition-colors ${
          error ? 'border-red-500 bg-red-50' : 'border-gray-300 hover:border-purple-500'
        }`}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            onChange={handleFileChange}
            disabled={disabled}
            className="hidden"
            id={`certificate-upload-${label.replace(/\s/g, '')}`}
          />
          {!disabled && (
            <label 
              htmlFor={`certificate-upload-${label.replace(/\s/g, '')}`} 
              className="flex flex-col items-center cursor-pointer"
            >
              <Upload className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-600">Click to upload certificate</span>
              <span className="text-xs text-gray-400 mt-1">PDF, JPG, PNG, DOC (Max 5MB)</span>
            </label>
          )}
          {disabled && (
            <div className="flex flex-col items-center">
              <Upload className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-500">Upload disabled - Application locked</span>
            </div>
          )}
        </div>
        
        {localFileName && (
          <div className="mt-3 bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
            <div className="p-3 flex items-center justify-between">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  {isImage && previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="w-8 h-8 object-cover rounded" />
                  ) : (
                    <File className="w-5 h-5 text-purple-600" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="font-medium text-sm text-gray-800 truncate max-w-[200px]">
                    {localFileName}
                  </div>
                  {fileSize && (
                    <div className="text-xs text-gray-500 mt-0.5">
                      {formatFileSize(fileSize)}
                    </div>
                  )}
                  {filePath && !fileSize && (
                    <div className="text-xs text-green-600 mt-0.5">
                      ✓ Previously uploaded
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {(previewUrl || filePath) && (
                  <>
                    <button
                      type="button"
                      onClick={handleViewFile}
                      className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                      title="View"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </>
                )}
                {!disabled && (
                  <button
                    type="button"
                    onClick={removeFile}
                    className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
      </div>

      {isPreviewOpen && previewUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white border-b p-3 flex justify-between items-center">
              <h3 className="font-semibold text-gray-800">Certificate Preview</h3>
              <button onClick={() => setIsPreviewOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex justify-center">
              {isImage ? (
                <img src={previewUrl} alt="Preview" className="max-w-full max-h-[70vh] object-contain" />
              ) : (
                <div className="text-center py-8">
                  <File className="w-16 h-16 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">Preview not available for this file type</p>
                  <button onClick={handleDownload} className="mt-4 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700">
                    Download File
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Education Modal Component with disabled support
const EducationModal = ({ isOpen, onClose, onSave, editingEntry, canEdit = true }: any) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>(editingEntry?.level || null);
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [certificatePath, setCertificatePath] = useState<string>(editingEntry?.certificate_path || '');
  const [certificateName, setCertificateName] = useState<string>(editingEntry?.certificate_name || '');
  const [institutionName, setInstitutionName] = useState<string>(editingEntry?.institution_name || '');
  const [formData, setFormData] = useState<any>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (isOpen && editingEntry) {
      setSelectedLevel(editingEntry.level);
      setInstitutionName(editingEntry.institution_name || '');
      setCertificatePath(editingEntry.certificate_path || '');
      setCertificateName(editingEntry.certificate_name || '');
      setCertificateFile(null);
      setFormData({
        address: editingEntry.address || '',
        from_date: editingEntry.from_date || '',
        to_date: editingEntry.to_date || '',
        qualification: editingEntry.qualification || '',
        student_id: editingEntry.student_id || '',
        programme: editingEntry.programme || '',
        study_type: editingEntry.study_type || 'full-time',
        skills_acquired: editingEntry.skills_acquired || '',
      });
      setErrors({});
    } else if (isOpen && !editingEntry) {
      setSelectedLevel(null);
      setInstitutionName('');
      setCertificateFile(null);
      setCertificatePath('');
      setCertificateName('');
      setFormData({});
      setErrors({});
    }
  }, [isOpen, editingEntry]);

  const handleCertificateSelect = (file: File | null) => {
    setCertificateFile(file);
    if (file) {
      setCertificateName(file.name);
      if (errors.certificate) {
        setErrors({ ...errors, certificate: '' });
      }
    } else {
      setCertificateName('');
    }
  };

  const handleCertificateRemove = () => {
    setCertificateFile(null);
    setCertificatePath('');
    setCertificateName('');
  };

  const handleInstitutionChange = (value: string) => {
    setInstitutionName(value);
  };

  const handleLevelDetect = (level: EducationLevel) => {
    setSelectedLevel(level);
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!institutionName || institutionName.trim() === '') {
      newErrors.institution_name = 'Institution name is required';
    }
    
    if (!formData.address) newErrors.address = 'Address is required';
    if (!formData.from_date) newErrors.from_date = 'From date is required';
    if (!formData.to_date) newErrors.to_date = 'To date is required';
    
    if (selectedLevel === 'secondary') {
      if (!formData.qualification) newErrors.qualification = 'Qualification is required';
      if (!formData.student_id) newErrors.student_id = 'Student ID is required';
    } else if (selectedLevel === 'tertiary') {
      if (!formData.programme) newErrors.programme = 'Programme is required';
      if (!formData.qualification) newErrors.qualification = 'Qualification is required';
      if (!formData.student_id) newErrors.student_id = 'Student ID is required';
      if (!formData.study_type) newErrors.study_type = 'Study type is required';
    } else if (selectedLevel === 'informal') {
      if (!formData.skills_acquired) newErrors.skills_acquired = 'Skills acquired is required';
    }
    
    if (!certificateFile && !certificatePath && !certificateName) {
      newErrors.certificate = 'Certificate is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = () => {
    if (!validateForm()) return;
    
    const formatDate = (date: string | undefined) => {
      if (!date) return '';
      if (date.includes('T')) {
        return date.substring(0, 7);
      }
      return date;
    };
    
    const newEntry: any = {
      id: editingEntry?.id || Date.now().toString(),
      level: selectedLevel,
      institution_name: institutionName,
      address: formData.address || '',
      from_date: formatDate(formData.from_date),
      to_date: formatDate(formData.to_date),
      certificate_file: certificateFile,
      certificate_path: certificatePath,
      certificate_name: certificateFile?.name || certificateName,
    };
    
    if (selectedLevel === 'secondary') {
      newEntry.qualification = formData.qualification || '';
      newEntry.student_id = formData.student_id || '';
    } else if (selectedLevel === 'tertiary') {
      newEntry.programme = formData.programme || '';
      newEntry.qualification = formData.qualification || '';
      newEntry.student_id = formData.student_id || '';
      newEntry.study_type = formData.study_type || 'full-time';
    } else if (selectedLevel === 'informal') {
      newEntry.skills_acquired = formData.skills_acquired || '';
    }
    
    console.log('Saving new entry:', newEntry);
    onSave(newEntry);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-purple-900">
            {editingEntry ? 'Edit Education' : 'Add Education'}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Dropdown for Education Level */}
          <div className="mb-6">
            <label className="form-label text-sm">
              Education Level <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedLevel || ''}
              onChange={(e) => setSelectedLevel(e.target.value as EducationLevel)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500`}
            >
              <option value="">Select Education Level</option>
              <option value="secondary">Secondary School/College</option>
              <option value="tertiary">University/Higher/Professional/Vocational</option>
              <option value="informal">Informal Education/Training</option>
            </select>
          </div>

          {selectedLevel && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <AutocompleteSchoolInput 
                    label="Institution/Training Provider Name" 
                    value={institutionName}
                    onChange={handleInstitutionChange}
                    onLevelDetect={handleLevelDetect}
                    placeholder="Start typing school name..."
                    error={errors.institution_name}
                    required 
                    disabled={!canEdit}
                  />
                </div>
                
                <ModalInput 
                  label="Address" 
                  value={formData.address || ''}
                  onChange={(e: any) => handleInputChange('address', e.target.value)}
                  error={errors.address}
                  placeholder="e.g., Accra, Ghana"
                  required 
                  disabled={!canEdit}
                />
                
                <ModalInput 
                  label="From Date" 
                  value={formData.from_date || ''}
                  onChange={(e: any) => handleInputChange('from_date', e.target.value)}
                  error={errors.from_date}
                  type="month"
                  required 
                  disabled={!canEdit}
                />
                
                <ModalInput 
                  label="To Date" 
                  value={formData.to_date || ''}
                  onChange={(e: any) => handleInputChange('to_date', e.target.value)}
                  error={errors.to_date}
                  type="month"
                  required 
                  disabled={!canEdit}
                />
                
                {selectedLevel === 'secondary' && (
                  <>
                    <ModalInput 
                      label="Qualification" 
                      value={formData.qualification || ''}
                      onChange={(e: any) => handleInputChange('qualification', e.target.value)}
                      error={errors.qualification}
                      placeholder="e.g., WASSCE, IGCSE"
                      required 
                      disabled={!canEdit}
                    />
                    <ModalInput 
                      label="Student ID" 
                      value={formData.student_id || ''}
                      onChange={(e: any) => handleInputChange('student_id', e.target.value)}
                      error={errors.student_id}
                      placeholder="e.g., 123456"
                      required 
                      disabled={!canEdit}
                    />
                  </>
                )}
                
                {selectedLevel === 'tertiary' && (
                  <>
                    <ModalInput 
                      label="Programme Studied" 
                      value={formData.programme || ''}
                      onChange={(e: any) => handleInputChange('programme', e.target.value)}
                      error={errors.programme}
                      placeholder="e.g., Business Administration"
                      required 
                      disabled={!canEdit}
                    />
                    <ModalInput 
                      label="Qualification" 
                      value={formData.qualification || ''}
                      onChange={(e: any) => handleInputChange('qualification', e.target.value)}
                      error={errors.qualification}
                      placeholder="e.g., Bachelor of Science"
                      required 
                      disabled={!canEdit}
                    />
                    <ModalInput 
                      label="Student ID/PIN" 
                      value={formData.student_id || ''}
                      onChange={(e: any) => handleInputChange('student_id', e.target.value)}
                      error={errors.student_id}
                      placeholder="e.g., 12345678"
                      required 
                      disabled={!canEdit}
                    />
                    <ModalRadioGroup 
                      label="Study Type" 
                      value={formData.study_type || 'full-time'}
                      onChange={(val: string) => handleInputChange('study_type', val)}
                      error={errors.study_type}
                      options={[
                        { value: 'full-time', label: 'Full-time' },
                        { value: 'part-time', label: 'Part-time' }
                      ]}
                      required 
                      disabled={!canEdit}
                    />
                  </>
                )}
                
                {selectedLevel === 'informal' && (
                  <div className="md:col-span-2">
                    <ModalTextarea 
                      label="Specialised Skills/Training Acquired" 
                      value={formData.skills_acquired || ''}
                      onChange={(e: any) => handleInputChange('skills_acquired', e.target.value)}
                      error={errors.skills_acquired}
                      placeholder="e.g., Web Development, Project Management"
                      required 
                      rows={3}
                      disabled={!canEdit}
                    />
                  </div>
                )}
                
                <div className="md:col-span-2">
                  <ModalFileUpload 
                    label="Certificate" 
                    onFileSelect={handleCertificateSelect}
                    fileName={certificateFile?.name || certificateName}
                    filePath={certificatePath}
                    onRemove={handleCertificateRemove}
                    required={true}
                    error={errors.certificate}
                    disabled={!canEdit}
                  />
                </div>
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
                    Save Education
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

// Main Education Page Component
const Education: React.FC = () => {
  const navigate = useNavigate();
  const [educationEntries, setEducationEntries] = useState<EducationEntry[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<EducationEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const {
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<EducationForm>({
    resolver: zodResolver(educationSchema),
    defaultValues: {
      education_entries: [],
    }
  });

  // Check application status for edit permissions
  useEffect(() => {
    const checkEditPermission = async () => {
      try {
        const status = await api.getApplicationStatus();
        setApplicationStatus(status.status);
        
        // Can edit only if: draft, submitted, or pending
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
        console.log('Loading education data...');
        const result = await api.getEducation();
        console.log('API getEducation result:', result);
        
        if (result.data) {
          const secondary = result.data.secondary_education || [];
          const tertiary = result.data.tertiary_education || [];
          const informal = result.data.informal_education || [];
          
          const allEntries = [...secondary, ...tertiary, ...informal];
          
          console.log('Total entries loaded:', allEntries.length);
          
          setEducationEntries(allEntries);
          setValue('education_entries', allEntries);
        } else {
          setEducationEntries([]);
        }
      } catch (error) {
        console.error('Error loading education data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  // Save data to API
  const saveToBackend = async (entries: EducationEntry[]) => {
    try {
      const formData = new FormData();
      
      const secondaryEntries = entries.filter(e => e.level === 'secondary').map(e => ({
        id: e.id,
        institution_name: e.institution_name,
        address: e.address,
        from_date: e.from_date,
        to_date: e.to_date,
        qualification: e.qualification,
        student_id: e.student_id,
        certificate_name: e.certificate_name,
        certificate_path: e.certificate_path
      }));
      
      const tertiaryEntries = entries.filter(e => e.level === 'tertiary').map(e => ({
        id: e.id,
        institution_name: e.institution_name,
        address: e.address,
        from_date: e.from_date,
        to_date: e.to_date,
        programme: e.programme,
        qualification: e.qualification,
        student_id: e.student_id,
        study_type: e.study_type,
        certificate_name: e.certificate_name,
        certificate_path: e.certificate_path
      }));
      
      const informalEntries = entries.filter(e => e.level === 'informal').map(e => ({
        id: e.id,
        institution_name: e.institution_name,
        address: e.address,
        from_date: e.from_date,
        to_date: e.to_date,
        skills_acquired: e.skills_acquired,
        certificate_name: e.certificate_name,
        certificate_path: e.certificate_path
      }));
      
      formData.append('secondary_education', JSON.stringify(secondaryEntries));
      formData.append('tertiary_education', JSON.stringify(tertiaryEntries));
      formData.append('informal_education', JSON.stringify(informalEntries));
      
      const certificatesData: any[] = [];
      
      entries.forEach((entry, index) => {
        if (entry.certificate_file) {
          formData.append(`certificates`, entry.certificate_file);
          certificatesData.push({
            entryId: entry.id,
            entryIndex: index,
            fileName: entry.certificate_file.name,
            fileType: entry.certificate_file.type
          });
        }
      });
      
      if (certificatesData.length > 0) {
        formData.append('certificates_metadata', JSON.stringify(certificatesData));
      }
      
      console.log('Saving education with files...');
      const result = await api.saveEducation(formData);
      console.log('Backend response:', result);
      setValue('education_entries', entries);
      return result;
    } catch (error) {
      console.error('Error saving education:', error);
      throw error;
    }
  };

  // Add or update entry
  const handleSaveEntry = async (entry: EducationEntry) => {
    if (!canEdit) {
      alert('You cannot make changes because your application is ' + applicationStatus);
      return;
    }
    
    const existingIndex = educationEntries.findIndex(e => e.id === entry.id);
    let newEntries;
    
    if (existingIndex >= 0) {
      newEntries = [...educationEntries];
      newEntries[existingIndex] = entry;
    } else {
      newEntries = [...educationEntries, entry];
    }
    
    setEducationEntries(newEntries);
    await saveToBackend(newEntries);
    alert('Education saved successfully!');
  };

  // Delete entry
  const handleDeleteEntry = async (id: string) => {
    if (!canEdit) {
      alert('You cannot delete entries because your application is ' + applicationStatus);
      return;
    }
    
    if (confirm('Are you sure you want to delete this education entry?')) {
      const newEntries = educationEntries.filter(e => e.id !== id);
      setEducationEntries(newEntries);
      await saveToBackend(newEntries);
      alert('Education entry deleted successfully!');
    }
  };

  const openAddModal = () => {
    if (!canEdit) {
      alert('You cannot add entries because your application is ' + applicationStatus);
      return;
    }
    setEditingEntry(null);
    setIsModalOpen(true);
  };

  const openEditModal = (entry: EducationEntry) => {
    if (!canEdit) {
      alert('You cannot edit entries because your application is ' + applicationStatus);
      return;
    }
    setEditingEntry(entry);
    setIsModalOpen(true);
  };

  const getLevelText = (level: EducationLevel) => {
    switch (level) {
      case 'secondary': return 'Secondary School';
      case 'tertiary': return 'University/Professional';
      case 'informal': return 'Training/Certificate';
      default: return '';
    }
  };

  const getQualificationText = (entry: EducationEntry) => {
    if (entry.level === 'secondary') return entry.qualification || '';
    if (entry.level === 'tertiary') return entry.qualification || '';
    if (entry.level === 'informal') return entry.skills_acquired || '';
    return '';
  };

  const onSubmit = async () => {
    if (!canEdit) {
      alert('You cannot save changes because your application is ' + applicationStatus);
      return;
    }
    
    try {
      await saveToBackend(educationEntries);
      alert('Education saved successfully!');
      navigate('/employment');
    } catch (error) {
      console.error('Error saving education:', error);
      alert('Error saving education. Please try again.');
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
          <h1 className="text-2xl font-bold text-purple-900">Education History</h1>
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

        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Main Table */}
          {/* Main Table */}
<div className="overflow-x-auto">
  <table className="w-full border-collapse">
    <thead>
      <tr className="bg-gray-100 border-b">
        <th className="text-left p-3 font-semibold text-gray-700">Institution Name</th>
        <th className="text-left p-3 font-semibold text-gray-700">Date Attended/Acquired</th>
        <th className="text-left p-3 font-semibold text-gray-700">Address</th>
        <th className="text-left p-3 font-semibold text-gray-700">Qualification/Specialised Skills</th>
        <th className="text-center p-3 font-semibold text-gray-700">Certificate</th>
        <th className="text-center p-3 font-semibold text-gray-700">Actions</th>
      </tr>
    </thead>
    <tbody>
      {educationEntries.length === 0 ? (
        <tr>
          <td colSpan={6} className="text-center p-8 text-gray-500">
            No education entries yet. Click "Add Education" below to get started.
          </td>
        </tr>
      ) : (
        educationEntries.map((entry) => (
          <tr key={entry.id} className="border-b hover:bg-gray-50">
            <td className="p-3">
              <div className="font-medium">{entry.institution_name}</div>
              <div className="text-xs text-gray-500 mt-1">{getLevelText(entry.level)}</div>
            </td>
            <td className="p-3">
              {entry.from_date} - {entry.to_date}
            </td>
            <td className="p-3">{entry.address}</td>
            <td className="p-3">{getQualificationText(entry)}</td>
            <td className="p-3 text-center">
              {entry.certificate_name ? (
                <span className="text-xs text-green-600">✓ Uploaded</span>
              ) : (
                <span className="text-xs text-gray-400">No file</span>
              )}
            </td>
            <td className="p-3 text-center">
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(entry)}
                  disabled={!canEdit}
                  className={`text-purple-600 hover:text-purple-800 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                  title="Edit"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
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
              type="button"
              onClick={openAddModal}
              disabled={!canEdit}
              className={`bg-purple-700 text-white px-4 py-2 rounded-lg hover:bg-purple-800 flex items-center gap-2 ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Plus className="w-4 h-4" />
              Add Education
            </button>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/contact-info')} 
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              ← Back
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting || !canEdit} 
              className={`bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 disabled:opacity-50 ${!canEdit ? 'cursor-not-allowed' : ''}`}
            >
              {isSubmitting ? 'Saving...' : 'Save & Continue →'}
            </button>
          </div>
        </form>
      </div>

      {/* Modal - pass canEdit to disable form fields */}
      <EducationModal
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

export default Education;
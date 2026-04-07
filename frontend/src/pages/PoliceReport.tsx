import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Upload, File, Eye, Download, X } from 'lucide-react';
import { api } from '../services/api';

// Validation Schema
const policeReportSchema = z.object({
  applicant_full_name: z.string().min(1, 'Applicant full name is required'),
  position_to_be_held: z.string().min(1, 'Position to be held is required'),
  report_date: z.string().min(1, 'Report date is required'),
  applied_to_cid: z.enum(['yes', 'no']),
  application_date: z.string().optional(),
  application_reference: z.string().optional(),
});

type PoliceReportForm = z.infer<typeof policeReportSchema>;

// File Upload Component with Preview and disabled support
const FileUpload = ({ label, onFileSelect, fileName, filePath, onRemoveFile, required = false, error, disabled = false }: any) => {
  const [localFileName, setLocalFileName] = useState<string | null>(fileName || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayFileName = localFileName || fileName;
  const isImage = displayFileName ? /\.(jpg|jpeg|png|gif|webp)$/i.test(displayFileName) : false;
  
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
    } else {
      setPreviewUrl(null);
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
    onRemoveFile();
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

  const hasFile = localFileName || filePath;

  return (
    <>
      <div>
        <label className="form-label text-sm">
          {label}
          {required && <span className="text-red-600 ml-1">*</span>}
        </label>
        <div className={`border-2 border-dashed rounded-lg p-3 transition-colors ${
          error ? 'border-red-600 bg-red-50' : 'border-gray-300 hover:border-purple-600'
        }`}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleFileChange}
            disabled={disabled}
            className="hidden"
            id={`file-${label.replace(/\s/g, '')}`}
          />
          {!disabled && (
            <label
              htmlFor={`file-${label.replace(/\s/g, '')}`}
              className="flex flex-col items-center cursor-pointer"
            >
              <Upload className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-600">Click to upload police report</span>
              <span className="text-xs text-gray-400 mt-1">PDF, JPG, PNG (Max 5MB)</span>
            </label>
          )}
          {disabled && (
            <div className="flex flex-col items-center">
              <Upload className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-500">Upload disabled - Application locked</span>
            </div>
          )}
        </div>
        
        {hasFile && (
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
                    {localFileName || fileName || 'Uploaded file'}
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
        {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
      </div>

      {isPreviewOpen && previewUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white border-b p-3 flex justify-between items-center">
              <h3 className="font-semibold text-gray-800">Police Report Preview</h3>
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

// Input Component with disabled support
const Input = ({ label, register, error, placeholder, type = "text", required = false, name, disabled = false }: any) => (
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

// Main Component
const PoliceReport: React.FC = () => {
  const navigate = useNavigate();
  const [policeReportFile, setPoliceReportFile] = useState<File | null>(null);
  const [policeReportName, setPoliceReportName] = useState<string>('');
  const [policeReportPath, setPoliceReportPath] = useState<string>('');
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
  } = useForm<PoliceReportForm>({
    resolver: zodResolver(policeReportSchema),
    defaultValues: {
      applicant_full_name: '',
      position_to_be_held: '',
      report_date: '',
      applied_to_cid: 'no',
      application_date: '',
      application_reference: '',
    }
  });

  const appliedToCid = watch('applied_to_cid');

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
        const result = await api.getPoliceReport();
        if (result.data) {
          const data = result.data;
          
          setValue('applicant_full_name', data.applicant_full_name || '');
          setValue('position_to_be_held', data.position_to_be_held || '');
          setValue('report_date', data.report_date || '');
          setValue('applied_to_cid', data.applied_to_cid || 'no');
          setValue('application_date', data.application_date || '');
          setValue('application_reference', data.application_reference || '');
          
          setPoliceReportName(data.police_report_name || '');
          setPoliceReportPath(data.police_report_path || '');
          setPoliceReportFile(null);
        }
      } catch (error) {
        console.error('Error loading police report data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  // File handlers
  const handlePoliceReportUpload = (file: File | null) => {
    if (file) {
      setPoliceReportFile(file);
      setPoliceReportName(file.name);
      setPoliceReportPath('');
    } else {
      setPoliceReportFile(null);
      setPoliceReportName('');
      setPoliceReportPath('');
    }
  };

  const handlePoliceReportRemove = () => {
    setPoliceReportFile(null);
    setPoliceReportName('');
    setPoliceReportPath('');
  };

  const onSubmit = async (data: PoliceReportForm) => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      return;
    }
    
    try {
      console.log('Form data before save:', data);
      console.log('Police report file:', policeReportFile ? policeReportFile.name : null);
      
      const formDataToSend = new FormData();
      
      const allData = {
        ...data,
        police_report_name: policeReportFile?.name || policeReportName,
        police_report_path: policeReportFile ? null : (policeReportPath || null),
      };
      
      console.log('All data to send:', allData);
      
      formDataToSend.append('data', JSON.stringify(allData));
      
      if (policeReportFile) {
        formDataToSend.append('police_report', policeReportFile);
        console.log('Appending police report file:', policeReportFile.name);
      }
      
      console.log('FormData entries:');
      for (let pair of formDataToSend.entries()) {
        const [key, value] = pair;
        if (typeof value === 'object' && 'name' in value) {
          console.log(`  ${key}: [FILE] ${value.name}`);
        } else {
          console.log(`  ${key}: ${value}`);
        }
      }
      
      const result = await api.savePoliceReport(formDataToSend);
      console.log('Save result:', result);
      
      if (result.message) {
        alert('Police report saved successfully!');
        navigate('/declaration');
      } else {
        alert('Error saving police report. Please try again.');
      }
    } catch (error) {
      console.error('Error saving police report:', error);
      alert('Error saving police report. Please try again.');
    }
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
          <h1 className="text-2xl font-bold text-purple-900">Police Report</h1>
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Applicant Information */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Applicant Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="form-label text-sm">
                  Applicant Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  {...register('applicant_full_name')}
                  disabled={!canEdit}
                  className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
                    errors.applicant_full_name ? 'border-red-600' : 'border-gray-300'
                  }`}
                  placeholder="e.g., John Doe"
                />
                {errors.applicant_full_name && <p className="text-red-600 text-xs mt-1">{errors.applicant_full_name.message}</p>}
              </div>
              
              <div>
                <label className="form-label text-sm">
                  Position to be Held <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  {...register('position_to_be_held')}
                  disabled={!canEdit}
                  className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
                    errors.position_to_be_held ? 'border-red-600' : 'border-gray-300'
                  }`}
                  placeholder="e.g., Director, CEO"
                />
                {errors.position_to_be_held && <p className="text-red-600 text-xs mt-1">{errors.position_to_be_held.message}</p>}
              </div>
              
              <div>
                <label className="form-label text-sm">
                  Report Date <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  {...register('report_date')}
                  disabled={!canEdit}
                  className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
                    errors.report_date ? 'border-red-600' : 'border-gray-300'
                  }`}
                />
                {errors.report_date && <p className="text-red-600 text-xs mt-1">{errors.report_date.message}</p>}
              </div>
            </div>
          </div>

          {/* Police Report Upload Section */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Police Clearance Report</h2>
            <div className="grid grid-cols-1 gap-5">
              <FileUpload 
                label="Police Clearance Certificate"
                onFileSelect={handlePoliceReportUpload}
                fileName={policeReportName}
                filePath={policeReportPath}
                onRemoveFile={handlePoliceReportRemove}
                required={true}
                disabled={!canEdit}
              />
            </div>
          </div>

          {/* Application to CID Section */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Application to CID</h2>
            <div className="space-y-4">
              <div>
                <label className="form-label text-sm">
                  Have you applied to the Criminal Investigations Department (CID)? <span className="text-red-600">*</span>
                </label>
                <div className="flex gap-4 mt-1">
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('applied_to_cid')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('applied_to_cid')} disabled={!canEdit} />
                    <span>No</span>
                  </label>
                </div>
                {errors.applied_to_cid && <p className="text-red-600 text-xs mt-1">{errors.applied_to_cid.message}</p>}
              </div>
              
              {appliedToCid === 'yes' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4">
                  <div>
                    <label className="form-label text-sm">Application Date</label>
                    <input
                      type="date"
                      {...register('application_date')}
                      disabled={!canEdit}
                      className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
                    />
                  </div>
                  <div>
                    <label className="form-label text-sm">Application Reference Number</label>
                    <input
                      type="text"
                      {...register('application_reference')}
                      disabled={!canEdit}
                      className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
                      placeholder="e.g., CID/REF/2024/001"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/compliance-governance')} 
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
    </div>
  );
};

export default PoliceReport;
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X, Home, Building, Landmark, Upload, File, Eye, Download } from 'lucide-react';
import { api } from '../services/api';

// Types
interface Asset {
  id: string;
  type: 'residential' | 'commercial' | 'land';
  location: string;
  how_obtained: 'purchase' | 'inheritance' | 'gift';
  year_acquired: string;
  estimated_value: number;
  documentation_available: boolean;
}

interface TaxDetail {
  id: string;
  tax_type: string;
  certificate_number: string;
  date_issued: string;
}

// Validation schemas
const assetSchema = z.object({
  type: z.enum(['residential', 'commercial', 'land'], { message: 'Property type is required' }),
  location: z.string().min(1, 'Location is required'),
  how_obtained: z.enum(['purchase', 'inheritance', 'gift'], { message: 'How obtained is required' }),
  year_acquired: z.string().min(1, 'Year acquired is required').regex(/^\d{4}$/, 'Enter valid year (YYYY)'),
  estimated_value: z.number().min(0, 'Estimated value is required'),
  documentation_available: z.boolean(),
});

const taxDetailSchema = z.object({
  tax_type: z.string().min(1, 'Tax type is required'),
  certificate_number: z.string().min(1, 'Certificate number is required'),
  date_issued: z.string().min(1, 'Date issued is required'),
});

const economicStatusSchema = z.object({
  ghana_card_tin: z.string().min(1, 'Ghana Card/TIN number is required'),
  tax_details: z.array(taxDetailSchema).optional(),
  owns_assets: z.enum(['yes', 'no']),
  assets: z.array(assetSchema).optional(),
  cash_on_hand: z.number().optional(),
  current_account: z.number().optional(),
  savings_account: z.number().optional(),
  fixed_deposits: z.number().optional(),
  loans_to_others: z.number().optional(),
  prepayments: z.number().optional(),
  investment_shares: z.number().optional(),
  unit_trusts: z.number().optional(),
  treasury_bills: z.number().optional(),
  other_securities: z.number().optional(),
  buildings: z.number().optional(),
  vehicles: z.number().optional(),
  furniture: z.number().optional(),
  equipment: z.number().optional(),
  jewellery: z.number().optional(),
  other_personal_property: z.number().optional(),
  land: z.number().optional(),
  home_car_insurance: z.number().optional(),
  accrued_rent_rates: z.number().optional(),
  accrued_taxes: z.number().optional(),
  other_accruals: z.number().optional(),
  car_loan: z.number().optional(),
  housing_loan: z.number().optional(),
  bank_loans_overdrafts: z.number().optional(),
  personal_loans: z.number().optional(),
  other_loans: z.number().optional(),
}).superRefine((data, ctx) => {
  if (data.owns_assets === 'yes') {
    if (!data.assets || data.assets.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['assets'],
        message: 'Please add at least one asset',
      });
    }
  }
});

type EconomicStatusForm = z.infer<typeof economicStatusSchema>;

// Format currency
const formatCurrency = (value: any): string => {
  if (value === null || value === undefined || value === '') return '0.00';
  let numValue: number;
  if (typeof value === 'string') {
    numValue = parseFloat(value);
  } else if (typeof value === 'number') {
    numValue = value;
  } else {
    return '0.00';
  }
  if (isNaN(numValue)) return '0.00';
  return numValue.toFixed(2);
};

// Currency Input Component with disabled support
const CurrencyInput = ({ label, value, onChange, error, disabled = false }: any) => {
  const getNumericValue = (val: any): number => {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'string') {
      const parsed = parseFloat(val);
      return isNaN(parsed) ? 0 : parsed;
    }
    return typeof val === 'number' ? val : 0;
  };
  
  const [displayValue, setDisplayValue] = useState(formatCurrency(getNumericValue(value)));
  
  useEffect(() => {
    setDisplayValue(formatCurrency(getNumericValue(value)));
  }, [value]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const rawValue = e.target.value.replace(/,/g, '');
    const numValue = parseFloat(rawValue);
    
    if (!isNaN(numValue)) {
      const roundedValue = Math.round(numValue * 100) / 100;
      setDisplayValue(roundedValue.toFixed(2));
      onChange(roundedValue);
    } else if (rawValue === '' || rawValue === '-') {
      setDisplayValue('0.00');
      onChange(0);
    } else {
      setDisplayValue(rawValue);
    }
  };

  const handleBlur = () => {
    const numValue = parseFloat(displayValue);
    if (!isNaN(numValue)) {
      const formattedValue = Math.round(numValue * 100) / 100;
      setDisplayValue(formattedValue.toFixed(2));
      onChange(formattedValue);
    } else {
      setDisplayValue('0.00');
      onChange(0);
    }
  };
  
  return (
    <div>
      <label className="form-label text-sm">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-600 text-sm">GHS</span>
        <input
          type="text"
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={disabled}
          className={`w-full pl-12 pr-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600 ${
            error ? 'border-red-600' : 'border-gray-300'
          }`}
          placeholder="0.00"
        />
      </div>
      {error && <p className="text-red-600 text-xs mt-1">{error.message}</p>}
    </div>
  );
};

// Regular Input Component with disabled support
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

// File Upload Component with Preview and disabled support
const FileUpload = ({ label, onFileSelect, fileName, filePath, onRemoveFile, required = false, error, disabled = false }: any) => {
  const [localFileName, setLocalFileName] = useState<string | null>(fileName || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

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
              <span className="text-xs text-gray-600">Click to upload</span>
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
              <h3 className="font-semibold text-gray-800">Document Preview</h3>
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

// Tax Details Modal with disabled support
const TaxDetailModal = ({ isOpen, onClose, onSave, editingTax, canEdit = true }: any) => {
  const [taxType, setTaxType] = useState<string>(editingTax?.tax_type || '');
  const [certificateNumber, setCertificateNumber] = useState<string>(editingTax?.certificate_number || '');
  const [dateIssued, setDateIssued] = useState<string>(editingTax?.date_issued || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const taxTypes = [
    'Income Tax',
    'Property Tax',
    'Corporate Tax',
    'Value Added Tax (VAT)',
    'Withholding Tax',
    'Capital Gains Tax',
    'Pay As You Earn (PAYE)',
    'Other'
  ];

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!taxType) newErrors.tax_type = 'Tax type is required';
    if (!certificateNumber) newErrors.certificate_number = 'Certificate number is required';
    if (!dateIssued) newErrors.date_issued = 'Date issued is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingTax?.id || Date.now().toString(),
      tax_type: taxType,
      certificate_number: certificateNumber,
      date_issued: dateIssued,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingTax ? 'Edit Tax Detail' : 'Add Tax Detail'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Tax Type <span className="text-red-600">*</span></label>
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
            >
              <option value="">Select Tax Type</option>
              {taxTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
            {errors.tax_type && <p className="text-red-600 text-xs mt-1">{errors.tax_type}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Certificate Number <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={certificateNumber}
              onChange={(e) => setCertificateNumber(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
              placeholder="e.g., TAX-2024-12345"
            />
            {errors.certificate_number && <p className="text-red-600 text-xs mt-1">{errors.certificate_number}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Date Issued <span className="text-red-600">*</span></label>
            <input
              type="date"
              value={dateIssued}
              onChange={(e) => setDateIssued(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
            />
            {errors.date_issued && <p className="text-red-600 text-xs mt-1">{errors.date_issued}</p>}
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
                Save Tax Detail
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Asset Modal Component with disabled support
const AssetModal = ({ isOpen, onClose, onSave, editingAsset, canEdit = true }: any) => {
  const [assetType, setAssetType] = useState<string>(editingAsset?.type || 'residential');
  const [howObtained, setHowObtained] = useState<string>(editingAsset?.how_obtained || 'purchase');
  const [location, setLocation] = useState<string>(editingAsset?.location || '');
  const [yearAcquired, setYearAcquired] = useState<string>(editingAsset?.year_acquired || '');
  const [estimatedValue, setEstimatedValue] = useState<string>(editingAsset?.estimated_value?.toString() || '');
  const [documentationAvailable, setDocumentationAvailable] = useState<boolean>(editingAsset?.documentation_available || false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!assetType) newErrors.type = 'Property type is required';
    if (!location) newErrors.location = 'Location is required';
    if (!howObtained) newErrors.how_obtained = 'How obtained is required';
    if (!yearAcquired) newErrors.year_acquired = 'Year acquired is required';
    else if (!/^\d{4}$/.test(yearAcquired)) newErrors.year_acquired = 'Enter valid year (YYYY)';
    if (!estimatedValue) newErrors.estimated_value = 'Estimated value is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingAsset?.id || Date.now().toString(),
      type: assetType,
      location,
      how_obtained: howObtained,
      year_acquired: yearAcquired,
      estimated_value: parseFloat(estimatedValue.replace(/,/g, '')) || 0,
      documentation_available: documentationAvailable,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingAsset ? 'Edit Asset' : 'Add Asset'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Property Type <span className="text-red-600">*</span></label>
            <div className="grid grid-cols-3 gap-2 mt-1">
              <button
                type="button"
                onClick={() => setAssetType('residential')}
                disabled={!canEdit}
                className={`p-2 text-sm border rounded-lg text-center transition-all flex flex-col items-center gap-1 ${
                  assetType === 'residential'
                    ? 'border-purple-600 bg-purple-50 text-purple-700'
                    : 'border-gray-300 hover:border-purple-300'
                } ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Home className="w-4 h-4" />
                <span className="text-xs">Residential</span>
              </button>
              <button
                type="button"
                onClick={() => setAssetType('commercial')}
                disabled={!canEdit}
                className={`p-2 text-sm border rounded-lg text-center transition-all flex flex-col items-center gap-1 ${
                  assetType === 'commercial'
                    ? 'border-purple-600 bg-purple-50 text-purple-700'
                    : 'border-gray-300 hover:border-purple-300'
                } ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Building className="w-4 h-4" />
                <span className="text-xs">Commercial</span>
              </button>
              <button
                type="button"
                onClick={() => setAssetType('land')}
                disabled={!canEdit}
                className={`p-2 text-sm border rounded-lg text-center transition-all flex flex-col items-center gap-1 ${
                  assetType === 'land'
                    ? 'border-purple-600 bg-purple-50 text-purple-700'
                    : 'border-gray-300 hover:border-purple-300'
                } ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Landmark className="w-4 h-4" />
                <span className="text-xs">Land</span>
              </button>
            </div>
            {errors.type && <p className="text-red-600 text-xs mt-1">{errors.type}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Location/Address <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
              placeholder="e.g., House No. 123, East Legon, Accra"
            />
            {errors.location && <p className="text-red-600 text-xs mt-1">{errors.location}</p>}
          </div>

          <div>
            <label className="form-label text-sm">How Obtained <span className="text-red-600">*</span></label>
            <select
              value={howObtained}
              onChange={(e) => setHowObtained(e.target.value)}
              disabled={!canEdit}
              className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
            >
              <option value="purchase">Purchase</option>
              <option value="inheritance">Inheritance</option>
              <option value="gift">Gift</option>
            </select>
            {errors.how_obtained && <p className="text-red-600 text-xs mt-1">{errors.how_obtained}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label text-sm">Year Acquired <span className="text-red-600">*</span></label>
              <input
                type="text"
                value={yearAcquired}
                onChange={(e) => setYearAcquired(e.target.value)}
                disabled={!canEdit}
                className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
                placeholder="e.g., 2020"
                maxLength={4}
              />
              {errors.year_acquired && <p className="text-red-600 text-xs mt-1">{errors.year_acquired}</p>}
            </div>
            <div>
              <label className="form-label text-sm">Estimated Value (GHS) <span className="text-red-600">*</span></label>
              <input
                type="text"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                disabled={!canEdit}
                className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-600`}
                placeholder="e.g., 600,000"
              />
              {errors.estimated_value && <p className="text-red-600 text-xs mt-1">{errors.estimated_value}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="documentation"
              checked={documentationAvailable}
              onChange={(e) => setDocumentationAvailable(e.target.checked)}
              disabled={!canEdit}
              className="w-4 h-4 disabled:opacity-50"
            />
            <label htmlFor="documentation" className="form-label text-sm mb-0">
              Documentation available (title deed, lease agreement, etc.)
            </label>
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
                Save Asset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Economic Status Page Component
const EconomicStatus: React.FC = () => {
  const navigate = useNavigate();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [taxDetails, setTaxDetails] = useState<TaxDetail[]>([]);
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editingTax, setEditingTax] = useState<TaxDetail | null>(null);
  const [taxClearanceFile, setTaxClearanceFile] = useState<File | null>(null);
  const [propertyTaxFile, setPropertyTaxFile] = useState<File | null>(null);
  const [taxCertificateName, setTaxCertificateName] = useState<string>('');
  const [taxCertificatePath, setTaxCertificatePath] = useState<string>('');
  const [propertyTaxName, setPropertyTaxName] = useState<string>('');
  const [propertyTaxPath, setPropertyTaxPath] = useState<string>('');
  const [taxCertificateError, setTaxCertificateError] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');
  
  const [currentAssetsTotal, setCurrentAssetsTotal] = useState<number>(0);
  const [marketableSecuritiesTotal, setMarketableSecuritiesTotal] = useState<number>(0);
  const [propertyTotal, setPropertyTotal] = useState<number>(0);
  const [totalAssets, setTotalAssets] = useState<number>(0);
  const [currentLiabilitiesTotal, setCurrentLiabilitiesTotal] = useState<number>(0);
  const [outstandingLoansTotal, setOutstandingLoansTotal] = useState<number>(0);
  const [totalLiabilities, setTotalLiabilities] = useState<number>(0);
  const [excessAssets, setExcessAssets] = useState<number>(0);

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

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EconomicStatusForm>({
    resolver: zodResolver(economicStatusSchema),
    defaultValues: {
      owns_assets: 'no',
      ghana_card_tin: '',
      cash_on_hand: 0,
      current_account: 0,
      savings_account: 0,
      fixed_deposits: 0,
      loans_to_others: 0,
      prepayments: 0,
      investment_shares: 0,
      unit_trusts: 0,
      treasury_bills: 0,
      other_securities: 0,
      buildings: 0,
      vehicles: 0,
      furniture: 0,
      equipment: 0,
      jewellery: 0,
      other_personal_property: 0,
      land: 0,
      home_car_insurance: 0,
      accrued_rent_rates: 0,
      accrued_taxes: 0,
      other_accruals: 0,
      car_loan: 0,
      housing_loan: 0,
      bank_loans_overdrafts: 0,
      personal_loans: 0,
      other_loans: 0,
    }
  });

  const watchedValues = watch();

  useEffect(() => {
    const currentAssets = Math.round(((watchedValues.cash_on_hand || 0) +
      (watchedValues.current_account || 0) +
      (watchedValues.savings_account || 0) +
      (watchedValues.fixed_deposits || 0) +
      (watchedValues.loans_to_others || 0) +
      (watchedValues.prepayments || 0)) * 100) / 100;
    setCurrentAssetsTotal(currentAssets);

    const securities = Math.round(((watchedValues.investment_shares || 0) +
      (watchedValues.unit_trusts || 0) +
      (watchedValues.treasury_bills || 0) +
      (watchedValues.other_securities || 0)) * 100) / 100;
    setMarketableSecuritiesTotal(securities);

    const property = Math.round(((watchedValues.buildings || 0) +
      (watchedValues.vehicles || 0) +
      (watchedValues.furniture || 0) +
      (watchedValues.equipment || 0) +
      (watchedValues.jewellery || 0) +
      (watchedValues.other_personal_property || 0) +
      (watchedValues.land || 0)) * 100) / 100;
    setPropertyTotal(property);

    const total = Math.round((currentAssets + securities + property) * 100) / 100;
    setTotalAssets(total);

    const currentLiabilities = Math.round(((watchedValues.home_car_insurance || 0) +
      (watchedValues.accrued_rent_rates || 0) +
      (watchedValues.accrued_taxes || 0) +
      (watchedValues.other_accruals || 0)) * 100) / 100;
    setCurrentLiabilitiesTotal(currentLiabilities);

    const loans = Math.round(((watchedValues.car_loan || 0) +
      (watchedValues.housing_loan || 0) +
      (watchedValues.bank_loans_overdrafts || 0) +
      (watchedValues.personal_loans || 0) +
      (watchedValues.other_loans || 0)) * 100) / 100;
    setOutstandingLoansTotal(loans);

    const liabilities = Math.round((currentLiabilities + loans) * 100) / 100;
    setTotalLiabilities(liabilities);

    const excess = Math.round((total - liabilities) * 100) / 100;
    setExcessAssets(excess);
  }, [watchedValues]);

  // Load saved data from API
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const result = await api.getEconomicStatus();
        if (result.data) {
          const data = result.data;
          
          setAssets(data.assets || []);
          setTaxDetails(data.tax_details || []);
          setValue('owns_assets', data.owns_assets || 'no');
          setValue('assets', data.assets || []);
          setValue('tax_details', data.tax_details || []);
          setValue('ghana_card_tin', data.ghana_card_tin || '');
          
          setTaxCertificateName(data.tax_certificate_name || '');
          setTaxCertificatePath(data.tax_clearance_path || '');
          setPropertyTaxName(data.property_tax_name || '');
          setPropertyTaxPath(data.property_tax_path || '');
          
          setTaxClearanceFile(null);
          setPropertyTaxFile(null);
          
          setValue('cash_on_hand', typeof data.cash_on_hand === 'number' ? data.cash_on_hand : parseFloat(data.cash_on_hand) || 0);
          setValue('current_account', typeof data.current_account === 'number' ? data.current_account : parseFloat(data.current_account) || 0);
          setValue('savings_account', typeof data.savings_account === 'number' ? data.savings_account : parseFloat(data.savings_account) || 0);
          setValue('fixed_deposits', typeof data.fixed_deposits === 'number' ? data.fixed_deposits : parseFloat(data.fixed_deposits) || 0);
          setValue('loans_to_others', typeof data.loans_to_others === 'number' ? data.loans_to_others : parseFloat(data.loans_to_others) || 0);
          setValue('prepayments', typeof data.prepayments === 'number' ? data.prepayments : parseFloat(data.prepayments) || 0);
          setValue('investment_shares', typeof data.investment_shares === 'number' ? data.investment_shares : parseFloat(data.investment_shares) || 0);
          setValue('unit_trusts', typeof data.unit_trusts === 'number' ? data.unit_trusts : parseFloat(data.unit_trusts) || 0);
          setValue('treasury_bills', typeof data.treasury_bills === 'number' ? data.treasury_bills : parseFloat(data.treasury_bills) || 0);
          setValue('other_securities', typeof data.other_securities === 'number' ? data.other_securities : parseFloat(data.other_securities) || 0);
          setValue('buildings', typeof data.buildings === 'number' ? data.buildings : parseFloat(data.buildings) || 0);
          setValue('vehicles', typeof data.vehicles === 'number' ? data.vehicles : parseFloat(data.vehicles) || 0);
          setValue('furniture', typeof data.furniture === 'number' ? data.furniture : parseFloat(data.furniture) || 0);
          setValue('equipment', typeof data.equipment === 'number' ? data.equipment : parseFloat(data.equipment) || 0);
          setValue('jewellery', typeof data.jewellery === 'number' ? data.jewellery : parseFloat(data.jewellery) || 0);
          setValue('other_personal_property', typeof data.other_personal_property === 'number' ? data.other_personal_property : parseFloat(data.other_personal_property) || 0);
          setValue('land', typeof data.land === 'number' ? data.land : parseFloat(data.land) || 0);
          setValue('home_car_insurance', typeof data.home_car_insurance === 'number' ? data.home_car_insurance : parseFloat(data.home_car_insurance) || 0);
          setValue('accrued_rent_rates', typeof data.accrued_rent_rates === 'number' ? data.accrued_rent_rates : parseFloat(data.accrued_rent_rates) || 0);
          setValue('accrued_taxes', typeof data.accrued_taxes === 'number' ? data.accrued_taxes : parseFloat(data.accrued_taxes) || 0);
          setValue('other_accruals', typeof data.other_accruals === 'number' ? data.other_accruals : parseFloat(data.other_accruals) || 0);
          setValue('car_loan', typeof data.car_loan === 'number' ? data.car_loan : parseFloat(data.car_loan) || 0);
          setValue('housing_loan', typeof data.housing_loan === 'number' ? data.housing_loan : parseFloat(data.housing_loan) || 0);
          setValue('bank_loans_overdrafts', typeof data.bank_loans_overdrafts === 'number' ? data.bank_loans_overdrafts : parseFloat(data.bank_loans_overdrafts) || 0);
          setValue('personal_loans', typeof data.personal_loans === 'number' ? data.personal_loans : parseFloat(data.personal_loans) || 0);
          setValue('other_loans', typeof data.other_loans === 'number' ? data.other_loans : parseFloat(data.other_loans) || 0);
        }
      } catch (error) {
        console.error('Error loading economic status data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  const saveToBackend = async (data: any) => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      throw new Error('Cannot save - application locked');
    }
    
    try {
      if (data instanceof FormData) {
        return await api.saveEconomicStatus(data);
      }
      return await api.saveEconomicStatus(data);
    } catch (error) {
      console.error('Error saving economic status:', error);
      throw error;
    }
  };

  const handleAddAsset = async (asset: Asset) => {
    if (!canEdit) return;
    
    const existingIndex = assets.findIndex(a => a.id === asset.id);
    let newAssets;
    if (existingIndex >= 0) {
      newAssets = [...assets];
      newAssets[existingIndex] = asset;
    } else {
      newAssets = [...assets, asset];
    }
    setAssets(newAssets);
    setValue('assets', newAssets);
    await saveToBackend({ ...watchedValues, assets: newAssets, tax_details: taxDetails, ghana_card_tin: watchedValues.ghana_card_tin });
  };

  const handleDeleteAsset = async (id: string) => {
    if (!canEdit) return;
    if (confirm('Are you sure you want to delete this asset?')) {
      const newAssets = assets.filter(a => a.id !== id);
      setAssets(newAssets);
      setValue('assets', newAssets);
      await saveToBackend({ ...watchedValues, assets: newAssets, tax_details: taxDetails, ghana_card_tin: watchedValues.ghana_card_tin });
    }
  };

  const handleAddTaxDetail = async (tax: TaxDetail) => {
    if (!canEdit) return;
    
    const existingIndex = taxDetails.findIndex(t => t.id === tax.id);
    let newTaxDetails;
    if (existingIndex >= 0) {
      newTaxDetails = [...taxDetails];
      newTaxDetails[existingIndex] = tax;
    } else {
      newTaxDetails = [...taxDetails, tax];
    }
    setTaxDetails(newTaxDetails);
    setValue('tax_details', newTaxDetails);
    await saveToBackend({ ...watchedValues, assets: assets, tax_details: newTaxDetails, ghana_card_tin: watchedValues.ghana_card_tin });
  };

  const handleDeleteTaxDetail = async (id: string) => {
    if (!canEdit) return;
    if (confirm('Are you sure you want to delete this tax detail?')) {
      const newTaxDetails = taxDetails.filter(t => t.id !== id);
      setTaxDetails(newTaxDetails);
      setValue('tax_details', newTaxDetails);
      await saveToBackend({ ...watchedValues, assets: assets, tax_details: newTaxDetails, ghana_card_tin: watchedValues.ghana_card_tin });
    }
  };

  const handleTaxCertificateUpload = (file: File | null) => {
    if (file) {
      setTaxClearanceFile(file);
      setTaxCertificateName(file.name);
      setTaxCertificatePath('');
      setTaxCertificateError('');
    } else {
      setTaxClearanceFile(null);
      setTaxCertificateName('');
      setTaxCertificatePath('');
      setTaxCertificateError('Tax clearance certificate is required');
    }
  };

  const handleTaxCertificateRemove = () => {
    setTaxClearanceFile(null);
    setTaxCertificateName('');
    setTaxCertificatePath('');
    setTaxCertificateError('Tax clearance certificate is required');
  };

  const handlePropertyTaxUpload = (file: File | null) => {
    if (file) {
      setPropertyTaxFile(file);
      setPropertyTaxName(file.name);
      setPropertyTaxPath('');
    } else {
      setPropertyTaxFile(null);
      setPropertyTaxName('');
      setPropertyTaxPath('');
    }
  };

  const handlePropertyTaxRemove = () => {
    setPropertyTaxFile(null);
    setPropertyTaxName('');
    setPropertyTaxPath('');
  };

  const onSubmit = async (data: EconomicStatusForm) => {
    if (!canEdit) {
      alert('You cannot save because your application is ' + applicationStatus);
      return;
    }
    
    if (!taxCertificateName && !taxCertificatePath && !taxClearanceFile) {
      setTaxCertificateError('Tax clearance certificate is required');
      alert('Please upload the Tax Clearance Certificate');
      return;
    }
    
    const formDataToSend = new FormData();
    
    const allData = {
      ...data,
      assets: assets,
      tax_details: taxDetails,
      tax_certificate_name: taxClearanceFile?.name || taxCertificateName,
      property_tax_name: propertyTaxFile?.name || propertyTaxName,
      tax_clearance_path: taxClearanceFile ? null : (taxCertificatePath || null),
      property_tax_path: propertyTaxFile ? null : (propertyTaxPath || null),
    };
    
    formDataToSend.append('data', JSON.stringify(allData));
    
    if (taxClearanceFile) {
      formDataToSend.append('tax_clearance', taxClearanceFile);
    }
    if (propertyTaxFile) {
      formDataToSend.append('property_tax', propertyTaxFile);
    }
    
    try {
      await saveToBackend(formDataToSend);
      alert('Economic status saved successfully!');
      navigate('/insurance-profile');
    } catch (error) {
      console.error('Error saving economic status:', error);
      alert('Error saving economic status. Please try again.');
    }
  };

  const CurrencyDisplay = ({ value }: { value: any }) => {
    const getNumericValue = (val: any): number => {
      if (val === null || val === undefined || val === '') return 0;
      const num = typeof val === 'string' ? parseFloat(val) : val;
      return isNaN(num) ? 0 : num;
    };
    const numValue = getNumericValue(value);
    return <span className="font-mono">GHS {numValue.toFixed(2)}</span>;
  };

  const ownsAssetsValue = watch('owns_assets');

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
          <h1 className="text-2xl font-bold text-purple-900">Economic Status</h1>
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
          {/* Section 4.9: Tax Details */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Section 4.9 - Tax Details</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-1">
                <Input 
                  label="Ghana Card / TIN Number" 
                  name="ghana_card_tin" 
                  register={register} 
                  error={errors.ghana_card_tin} 
                  placeholder="e.g., GHA-123456789-1" 
                  required 
                  disabled={!canEdit}
                />
              </div>
            </div>

            <div className="mt-4">
              <div className="flex justify-between items-center mb-3">
                <label className="form-label font-medium">Tax Certificates</label>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTax(null);
                      setIsTaxModalOpen(true);
                    }}
                    className="text-purple-600 text-sm hover:text-purple-800 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Add Tax Detail
                  </button>
                )}
              </div>

              {taxDetails.length === 0 ? (
                <p className="text-gray-600 text-sm text-center py-4 bg-gray-50 rounded-lg">
                  No tax details added. Click "Add Tax Detail" to add your tax certificates.
                </p>
              ) : (
                <div className="space-y-2">
                  {taxDetails.map((tax) => (
                    <div key={tax.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium">{tax.tax_type}</div>
                        <div className="text-sm text-gray-600">Certificate: {tax.certificate_number}</div>
                        <div className="text-xs text-gray-600">Issued: {tax.date_issued}</div>
                      </div>
                      <div className="flex gap-2">
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTax(tax);
                                setIsTaxModalOpen(true);
                              }}
                              className="text-purple-600 hover:text-purple-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTaxDetail(tax.id)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tax Documents Upload Section */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Tax Documents</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FileUpload 
                label="Latest Tax Clearance Certificate"
                onFileSelect={handleTaxCertificateUpload}
                fileName={taxCertificateName}
                filePath={taxCertificatePath}
                onRemoveFile={handleTaxCertificateRemove}
                required={true}
                error={taxCertificateError}
                disabled={!canEdit}
              />
              <FileUpload 
                label="Property Tax Receipt (if any)"
                onFileSelect={handlePropertyTaxUpload}
                fileName={propertyTaxName}
                filePath={propertyTaxPath}
                onRemoveFile={handlePropertyTaxRemove}
                required={false}
                disabled={!canEdit}
              />
            </div>
          </div>

          {/* Asset Declaration Section */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Asset Declaration</h2>
            
            <div className="mb-4">
              <label className="form-label text-sm">
                Do you own any assets (immovable property)? <span className="text-red-600">*</span>
              </label>
              <div className="flex gap-4 mt-1">
                <label className="flex items-center gap-2">
                  <input 
                    type="radio" 
                    value="yes" 
                    {...register('owns_assets')}
                    disabled={!canEdit}
                    onChange={() => {
                      setValue('owns_assets', 'yes');
                    }}
                  />
                  <span className="text-sm">Yes</span>
                </label>
                <label className="flex items-center gap-2">
                  <input 
                    type="radio" 
                    value="no" 
                    {...register('owns_assets')}
                    disabled={!canEdit}
                    onChange={() => {
                      setValue('owns_assets', 'no');
                      setAssets([]);
                      setValue('assets', []);
                    }}
                  />
                  <span className="text-sm">No</span>
                </label>
              </div>
              {errors.owns_assets && <p className="text-red-600 text-xs mt-1">{errors.owns_assets.message}</p>}
            </div>

            {ownsAssetsValue === 'yes' && (
              <div className="mt-4">
                <div className="flex justify-between items-center mb-3">
                  <label className="form-label text-sm font-medium">Assets List</label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAsset(null);
                        setIsAssetModalOpen(true);
                      }}
                      className="text-purple-600 text-sm hover:text-purple-800 flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Add Asset
                    </button>
                  )}
                </div>

                {assets.length === 0 ? (
                  <p className="text-gray-600 text-sm text-center py-4 bg-gray-50 rounded-lg">
                    No assets added. Click "Add Asset" to add your properties.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {assets.map((asset) => (
                      <div key={asset.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <div className="font-medium">
                            {asset.type === 'residential' && <Home className="w-4 h-4 inline mr-1" />}
                            {asset.type === 'commercial' && <Building className="w-4 h-4 inline mr-1" />}
                            {asset.type === 'land' && <Landmark className="w-4 h-4 inline mr-1" />}
                            {asset.type.charAt(0).toUpperCase() + asset.type.slice(1)} Property
                          </div>
                          <div className="text-sm text-gray-600">{asset.location}</div>
                          <div className="text-xs text-gray-600">
                            Obtained: {asset.how_obtained} | Year: {asset.year_acquired} | Value: GHS {formatCurrency(asset.estimated_value)}
                          </div>
                        </div>
                        {canEdit && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAsset(asset);
                                setIsAssetModalOpen(true);
                              }}
                              className="text-purple-600 hover:text-purple-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAsset(asset.id)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {errors.assets && <p className="text-red-600 text-xs mt-1">{errors.assets.message}</p>}
              </div>
            )}
          </div>

          {/* Statement of Affairs - Assets */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Statement of Affairs - Assets</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <h3 className="md:col-span-2 text-md font-medium text-gray-700 mb-2">Current Assets</h3>
              <CurrencyInput label="Cash on Hand" value={watchedValues.cash_on_hand || 0} onChange={(val: number) => setValue('cash_on_hand', val)} error={errors.cash_on_hand} disabled={!canEdit} />
              <CurrencyInput label="Current Account" value={watchedValues.current_account || 0} onChange={(val: number) => setValue('current_account', val)} error={errors.current_account} disabled={!canEdit} />
              <CurrencyInput label="Savings Account" value={watchedValues.savings_account || 0} onChange={(val: number) => setValue('savings_account', val)} error={errors.savings_account} disabled={!canEdit} />
              <CurrencyInput label="Fixed Deposits" value={watchedValues.fixed_deposits || 0} onChange={(val: number) => setValue('fixed_deposits', val)} error={errors.fixed_deposits} disabled={!canEdit} />
              <CurrencyInput label="Loans to Others" value={watchedValues.loans_to_others || 0} onChange={(val: number) => setValue('loans_to_others', val)} error={errors.loans_to_others} disabled={!canEdit} />
              <CurrencyInput label="Prepayments" value={watchedValues.prepayments || 0} onChange={(val: number) => setValue('prepayments', val)} error={errors.prepayments} disabled={!canEdit} />
            </div>
            <div className="mt-4 p-3 bg-purple-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Current Assets Total:</span>
                <span className="font-bold text-purple-800"><CurrencyDisplay value={currentAssetsTotal} /></span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
              <h3 className="md:col-span-2 text-md font-medium text-gray-700 mb-2">Marketable Securities</h3>
              <CurrencyInput label="Investment in Shares" value={watchedValues.investment_shares || 0} onChange={(val: number) => setValue('investment_shares', val)} error={errors.investment_shares} disabled={!canEdit} />
              <CurrencyInput label="Investment in Unit Trusts" value={watchedValues.unit_trusts || 0} onChange={(val: number) => setValue('unit_trusts', val)} error={errors.unit_trusts} disabled={!canEdit} />
              <CurrencyInput label="Treasury Bills" value={watchedValues.treasury_bills || 0} onChange={(val: number) => setValue('treasury_bills', val)} error={errors.treasury_bills} disabled={!canEdit} />
              <CurrencyInput label="Other Securities" value={watchedValues.other_securities || 0} onChange={(val: number) => setValue('other_securities', val)} error={errors.other_securities} disabled={!canEdit} />
            </div>
            <div className="mt-4 p-3 bg-purple-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Marketable Securities Total:</span>
                <span className="font-bold text-purple-800"><CurrencyDisplay value={marketableSecuritiesTotal} /></span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
              <h3 className="md:col-span-2 text-md font-medium text-gray-700 mb-2">Property (Monetary Values)</h3>
              <CurrencyInput label="Buildings" value={watchedValues.buildings || 0} onChange={(val: number) => setValue('buildings', val)} error={errors.buildings} disabled={!canEdit} />
              <CurrencyInput label="Vehicles" value={watchedValues.vehicles || 0} onChange={(val: number) => setValue('vehicles', val)} error={errors.vehicles} disabled={!canEdit} />
              <CurrencyInput label="Furniture" value={watchedValues.furniture || 0} onChange={(val: number) => setValue('furniture', val)} error={errors.furniture} disabled={!canEdit} />
              <CurrencyInput label="Equipment/Appliances" value={watchedValues.equipment || 0} onChange={(val: number) => setValue('equipment', val)} error={errors.equipment} disabled={!canEdit} />
              <CurrencyInput label="Jewellery, Valuables" value={watchedValues.jewellery || 0} onChange={(val: number) => setValue('jewellery', val)} error={errors.jewellery} disabled={!canEdit} />
              <CurrencyInput label="Other Personal Property" value={watchedValues.other_personal_property || 0} onChange={(val: number) => setValue('other_personal_property', val)} error={errors.other_personal_property} disabled={!canEdit} />
              <CurrencyInput label="Land" value={watchedValues.land || 0} onChange={(val: number) => setValue('land', val)} error={errors.land} disabled={!canEdit} />
            </div>
            <div className="mt-4 p-3 bg-purple-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Property Total:</span>
                <span className="font-bold text-purple-800"><CurrencyDisplay value={propertyTotal} /></span>
              </div>
            </div>
            <div className="mt-4 p-3 bg-green-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-lg">TOTAL ASSETS:</span>
                <span className="font-bold text-green-800 text-lg"><CurrencyDisplay value={totalAssets} /></span>
              </div>
            </div>
          </div>

          {/* Statement of Affairs - Liabilities */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Statement of Affairs - Liabilities</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <h3 className="md:col-span-2 text-md font-medium text-gray-700 mb-2">Current Liabilities</h3>
              <CurrencyInput label="Home/Car Insurance" value={watchedValues.home_car_insurance || 0} onChange={(val: number) => setValue('home_car_insurance', val)} error={errors.home_car_insurance} disabled={!canEdit} />
              <CurrencyInput label="Accrued Rent & Rates" value={watchedValues.accrued_rent_rates || 0} onChange={(val: number) => setValue('accrued_rent_rates', val)} error={errors.accrued_rent_rates} disabled={!canEdit} />
              <CurrencyInput label="Accrued Taxes" value={watchedValues.accrued_taxes || 0} onChange={(val: number) => setValue('accrued_taxes', val)} error={errors.accrued_taxes} disabled={!canEdit} />
              <CurrencyInput label="Other Accruals" value={watchedValues.other_accruals || 0} onChange={(val: number) => setValue('other_accruals', val)} error={errors.other_accruals} disabled={!canEdit} />
            </div>
            <div className="mt-4 p-3 bg-red-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Current Liabilities Total:</span>
                <span className="font-bold text-red-800"><CurrencyDisplay value={currentLiabilitiesTotal} /></span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
              <h3 className="md:col-span-2 text-md font-medium text-gray-700 mb-2">Outstanding Loans</h3>
              <CurrencyInput label="Car Loan" value={watchedValues.car_loan || 0} onChange={(val: number) => setValue('car_loan', val)} error={errors.car_loan} disabled={!canEdit} />
              <CurrencyInput label="Housing Loan" value={watchedValues.housing_loan || 0} onChange={(val: number) => setValue('housing_loan', val)} error={errors.housing_loan} disabled={!canEdit} />
              <CurrencyInput label="Bank Loans/Overdrafts" value={watchedValues.bank_loans_overdrafts || 0} onChange={(val: number) => setValue('bank_loans_overdrafts', val)} error={errors.bank_loans_overdrafts} disabled={!canEdit} />
              <CurrencyInput label="Personal Loans" value={watchedValues.personal_loans || 0} onChange={(val: number) => setValue('personal_loans', val)} error={errors.personal_loans} disabled={!canEdit} />
              <CurrencyInput label="Other Loans" value={watchedValues.other_loans || 0} onChange={(val: number) => setValue('other_loans', val)} error={errors.other_loans} disabled={!canEdit} />
            </div>
            <div className="mt-4 p-3 bg-red-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Outstanding Loans Total:</span>
                <span className="font-bold text-red-800"><CurrencyDisplay value={outstandingLoansTotal} /></span>
              </div>
            </div>
            <div className="mt-4 p-3 bg-orange-50 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-lg">TOTAL LIABILITIES:</span>
                <span className="font-bold text-orange-800 text-lg"><CurrencyDisplay value={totalLiabilities} /></span>
              </div>
            </div>
          </div>

          {/* Summary Section */}
          <div className="border rounded-lg p-5 bg-gradient-to-r from-purple-50 to-green-50">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Financial Summary</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Total Assets:</span>
                  <span className="font-bold text-green-700 text-lg"><CurrencyDisplay value={totalAssets} /></span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Total Liabilities:</span>
                  <span className="font-bold text-red-700 text-lg"><CurrencyDisplay value={totalLiabilities} /></span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-semibold">Excess (Assets over Liabilities):</span>
                  <span className={`font-bold ${excessAssets >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                    <CurrencyDisplay value={excessAssets} />
                  </span>
                </div>
              </div>
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <p className="text-sm text-gray-600 mb-2">Note:</p>
                <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
                  <li>All values are in Ghana Cedis (GHS)</li>
                  <li>Property values represent current market value, not number of properties</li>
                  <li>Assets include both personal and business assets</li>
                  <li>Liabilities include all outstanding debts and obligations</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button type="button" onClick={() => navigate('/employment')} className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              ← Back
            </button>
            <button type="submit" disabled={isSubmitting || !canEdit} className="bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 disabled:opacity-50">
              {isSubmitting ? 'Saving...' : 'Save & Continue →'}
            </button>
          </div>
        </form>
      </div>

      {/* Modals */}
      <TaxDetailModal isOpen={isTaxModalOpen} onClose={() => { setIsTaxModalOpen(false); setEditingTax(null); }} onSave={handleAddTaxDetail} editingTax={editingTax} canEdit={canEdit} />
      <AssetModal isOpen={isAssetModalOpen} onClose={() => { setIsAssetModalOpen(false); setEditingAsset(null); }} onSave={handleAddAsset} editingAsset={editingAsset} canEdit={canEdit} />
    </div>
  );
};

export default EconomicStatus;
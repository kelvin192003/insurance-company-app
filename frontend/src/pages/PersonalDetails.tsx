import React, { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { getNames } from 'country-list';
import { api } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Upload, X, File, Eye, Download } from 'lucide-react';

// Create a mapping of country names to nationalities
const getNationality = (countryName: string): string => {
  const nationalityMap: { [key: string]: string } = {
    'Afghanistan': 'Afghan', 'Albania': 'Albanian', 'Algeria': 'Algerian',
    'Argentina': 'Argentinian', 'Australia': 'Australian', 'Austria': 'Austrian',
    'Bangladesh': 'Bangladeshi', 'Belgium': 'Belgian', 'Brazil': 'Brazilian',
    'Canada': 'Canadian', 'Chile': 'Chilean', 'China': 'Chinese', 'Colombia': 'Colombian',
    'Croatia': 'Croatian', 'Cuba': 'Cuban', 'Czechia': 'Czech', 'Denmark': 'Danish',
    'Egypt': 'Egyptian', 'Ethiopia': 'Ethiopian', 'Finland': 'Finnish', 'France': 'French',
    'Germany': 'German', 'Ghana': 'Ghanaian', 'Greece': 'Greek', 'Hungary': 'Hungarian',
    'Iceland': 'Icelandic', 'India': 'Indian', 'Indonesia': 'Indonesian', 'Iran': 'Iranian',
    'Iraq': 'Iraqi', 'Ireland': 'Irish', 'Israel': 'Israeli', 'Italy': 'Italian',
    'Jamaica': 'Jamaican', 'Japan': 'Japanese', 'Kenya': 'Kenyan', 'Malaysia': 'Malaysian',
    'Mexico': 'Mexican', 'Morocco': 'Moroccan', 'Netherlands': 'Dutch', 'New Zealand': 'New Zealander',
    'Nigeria': 'Nigerian', 'Norway': 'Norwegian', 'Pakistan': 'Pakistani', 'Peru': 'Peruvian',
    'Philippines': 'Filipino', 'Poland': 'Polish', 'Portugal': 'Portuguese', 'Romania': 'Romanian',
    'Russia': 'Russian', 'Saudi Arabia': 'Saudi', 'Senegal': 'Senegalese', 'Singapore': 'Singaporean',
    'South Africa': 'South African', 'South Korea': 'South Korean', 'Spain': 'Spanish',
    'Sri Lanka': 'Sri Lankan', 'Sweden': 'Swedish', 'Switzerland': 'Swiss', 'Tanzania': 'Tanzanian',
    'Thailand': 'Thai', 'Turkey': 'Turkish', 'Uganda': 'Ugandan', 'Ukraine': 'Ukrainian',
    'United Arab Emirates': 'Emirati', 'United Kingdom': 'British', 'United States': 'American',
    'Vietnam': 'Vietnamese', 'Zambia': 'Zambian', 'Zimbabwe': 'Zimbabwean',
  };
  return nationalityMap[countryName] || countryName;
};

const countryList = getNames();
const nationalitiesList = countryList.map(country => getNationality(country));
const uniqueNationalities = [...new Set(nationalitiesList)].sort();

const idTypes = [
  { value: 'ghana_card', label: 'Ghana Card' },
  { value: 'driving_license', label: 'Driving License' },
  { value: 'nhis', label: 'NHIS' },
  { value: 'passport', label: 'Passport' },
  { value: 'voters_id', label: "Voter's ID" },
  { value: 'others', label: 'Others' },
];

const personalDetailsSchema = z.object({
  surname: z.string().min(1, 'Surname is required'),
  first_name: z.string().min(1, 'First name is required'),
  middle_name: z.string().optional(),
  has_previous_name: z.enum(['yes', 'no']),
  previous_names: z.string().optional(),
  reason_for_name_change: z.string().optional(),
  date_of_birth: z.string().min(1, 'Date of birth is required'),
  place_of_birth: z.string().min(1, 'Place of birth is required'),
  hometown: z.string().min(1, 'Hometown is required'),
  nationality: z.string().min(1, 'Nationality is required'),
  previous_nationality: z.string().optional(),
  id_type: z.string().min(1, 'ID Type is required'),
  id_number: z.string().min(1, 'ID Number is required'),
  id_issue_place: z.string().min(1, 'Place of issue is required'),
  id_issue_date: z.string().min(1, 'Date of issue is required'),
  id_expiry_date: z.string().min(1, 'Expiry date is required'),
  travel_history: z.string().optional(),
  occupation: z.string().min(1, 'Occupation is required'),
  father_surname: z.string().min(1, 'Father surname is required'),
  father_first_name: z.string().min(1, 'Father first name is required'),
  father_middle_name: z.string().optional(),
  father_hometown: z.string().min(1, 'Father hometown is required'),
  father_date_of_birth: z.string().min(1, 'Father date of birth is required'),
  father_place_of_birth: z.string().min(1, 'Father place of birth is required'),
  father_nationality: z.string().min(1, 'Father nationality is required'),
  father_occupation: z.string().min(1, 'Father occupation is required'),
  father_residential_address: z.string().min(1, 'Father residential address is required'),
  father_business_address: z.string().optional(),
  father_is_deceased: z.enum(['yes', 'no']),
  father_date_of_death: z.string().optional(),
  mother_surname: z.string().min(1, 'Mother surname is required'),
  mother_first_name: z.string().min(1, 'Mother first name is required'),
  mother_middle_name: z.string().optional(),
  mother_hometown: z.string().min(1, 'Mother hometown is required'),
  mother_date_of_birth: z.string().min(1, 'Mother date of birth is required'),
  mother_place_of_birth: z.string().min(1, 'Mother place of birth is required'),
  mother_nationality: z.string().min(1, 'Mother nationality is required'),
  mother_occupation: z.string().min(1, 'Mother occupation is required'),
  mother_residential_address: z.string().min(1, 'Mother residential address is required'),
  mother_business_address: z.string().optional(),
  mother_is_deceased: z.enum(['yes', 'no']),
  mother_date_of_death: z.string().optional(),
  organizations: z.string().optional(),
  marital_status: z.enum(['single', 'married', 'widowed', 'separated', 'divorced']),
  marriage_type: z.string().optional(),
  marriage_date: z.string().optional(),
  marriage_place: z.string().optional(),
  marriage_license_number: z.string().optional(),
  witness_name: z.string().optional(),
  witness_address: z.string().optional(),
  spouse_full_name: z.string().optional(),
  spouse_date_of_birth: z.string().optional(),
  spouse_place_of_birth: z.string().optional(),
  spouse_residential_address: z.string().optional(),
  spouse_business_address: z.string().optional(),
  spouse_occupation: z.string().optional(),
  is_former_spouse: z.enum(['yes', 'no']).optional(),
  children_with_current: z.array(z.object({
    name: z.string().min(1, 'Child name is required'),
    age: z.number().min(0, 'Valid age is required')
  })).optional(),
  children_with_former: z.array(z.object({
    name: z.string().min(1, 'Child name is required'),
    age: z.number().min(0, 'Valid age is required')
  })).optional(),
}).superRefine((data, ctx) => {
  if (data.has_previous_name === 'yes') {
    if (!data.previous_names) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['previous_names'], message: 'Please enter your previous names' });
    if (!data.reason_for_name_change) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['reason_for_name_change'], message: 'Please state reason for name change' });
  }
  if (data.father_is_deceased === 'yes' && !data.father_date_of_death) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['father_date_of_death'], message: 'Please enter father\'s date of death' });
  }
  if (data.mother_is_deceased === 'yes' && !data.mother_date_of_death) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['mother_date_of_death'], message: 'Please enter mother\'s date of death' });
  }
  if (data.marital_status !== 'single') {
    if (!data.marriage_date) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['marriage_date'], message: 'Marriage date is required' });
    if (!data.spouse_full_name) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['spouse_full_name'], message: 'Spouse name is required' });
  }
});

type PersonalDetailsForm = z.infer<typeof personalDetailsSchema>;

// Input Component
const Input = ({ label, name, register, error, placeholder, type = "text", required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <input
      type={type}
      {...register(name)}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
  </div>
);

// Enhanced File Upload Component with Preview
const FileUpload = ({ 
  label, 
  onFileSelect, 
  fileName, 
  filePath, 
  onRemove, 
  required = false, 
  accept = "image/jpeg,image/png,image/jpg",
  showPreview = true,
  disabled = false
}: any) => {
  const [localFileName, setLocalFileName] = useState<string | null>(fileName || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const isImage = accept.includes('image') || (fileName && /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName));
  
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  useEffect(() => {
    setLocalFileName(fileName || null);
    if (filePath && isImage && showPreview) {
      const fullUrl = `http://localhost:5000${filePath}`;
      setPreviewUrl(fullUrl);
    }
  }, [fileName, filePath, isImage, showPreview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const file = e.target.files?.[0];
    if (file) {
      setLocalFileName(file.name);
      setFileSize(file.size);
      
      if (file.type.startsWith('image/') && showPreview) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreviewUrl(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setPreviewUrl(null);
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
        
        <div className={`border-2 border-dashed border-gray-300 rounded-lg p-3 ${!disabled ? 'hover:border-purple-500' : 'opacity-50'} transition-colors`}>
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            onChange={handleFileChange}
            disabled={disabled}
            className="hidden"
            id={`file-${label.replace(/\s/g, '')}`}
          />
          {!disabled && (
            <label htmlFor={`file-${label.replace(/\s/g, '')}`} className="flex flex-col items-center cursor-pointer">
              <Upload className="w-6 h-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-600">Click to upload or drag and drop</span>
              <span className="text-xs text-gray-400 mt-1">{accept.replace(/image\//g, '').toUpperCase()} (Max 5MB)</span>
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
      </div>

      {isPreviewOpen && previewUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl max-h-[90vh] overflow-auto">
            <div className="sticky top-0 bg-white border-b p-3 flex justify-between items-center">
              <h3 className="font-semibold text-gray-800">File Preview</h3>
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

const Textarea = ({ label, name, register, error, placeholder, required = false, rows = 3, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <textarea
      {...register(name)}
      rows={rows}
      disabled={disabled}
      className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${
        error ? 'border-red-500' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
  </div>
);

const AutocompleteInput = ({ value, onChange, options, placeholder, label, error, required = false, disabled = false }: any) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredOptions, setFilteredOptions] = useState<string[]>([]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const inputValue = e.target.value;
    onChange(inputValue);
    if (inputValue.length > 0) {
      const filtered = options.filter((opt: string) => opt.toLowerCase().includes(inputValue.toLowerCase()));
      setFilteredOptions(filtered.slice(0, 10));
      setShowSuggestions(true);
    } else setShowSuggestions(false);
  };
  
  return (
    <div>
      <label className="form-label text-sm">{label}{required && <span className="text-red-500 ml-1">*</span>}</label>
      <div className="relative">
        <input
          value={value || ''}
          onChange={handleInputChange}
          disabled={disabled}
          placeholder={placeholder}
          className={`w-full px-4 py-2 text-sm border rounded-lg ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${error ? 'border-red-500' : 'border-gray-300'}`}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        />
        {showSuggestions && filteredOptions.length > 0 && !disabled && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
            {filteredOptions.map((option, idx) => (
              <div key={idx} className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm" onClick={() => { onChange(option); setShowSuggestions(false); }}>
                {option}
              </div>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
    </div>
  );
};

const RadioGroup = ({ label, name, options, register, error, required = false, disabled = false }: any) => (
  <div>
    <label className="form-label text-sm">{label}{required && <span className="text-red-500 ml-1">*</span>}</label>
    <div className="flex flex-wrap gap-4 mt-1">
      {options.map((opt: any) => (
        <label key={opt.value} className={`flex items-center gap-2 ${disabled ? 'opacity-50' : ''}`}>
          <input type="radio" value={opt.value} {...register(name)} disabled={disabled} />
          <span className="text-sm">{opt.label}</span>
        </label>
      ))}
    </div>
    {error && <p className="text-red-500 text-xs mt-1">{error.message}</p>}
  </div>
);

const ChildInput = ({ value, onChange, onRemove, disabled = false }: any) => (
  <div className="grid grid-cols-2 gap-3 items-start">
    <div>
      <input type="text" placeholder="Child's name" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })}
        disabled={disabled}
        className={`w-full px-3 py-2 text-sm border border-gray-300 rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500`} />
    </div>
    <div className="flex gap-2">
      <input type="number" placeholder="Age (years)" value={value.age} onChange={(e) => onChange({ ...value, age: parseInt(e.target.value) || 0 })}
        disabled={disabled}
        className={`flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500`} />
      {!disabled && (
        <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-700 px-2 text-sm">Remove</button>
      )}
    </div>
  </div>
);

const PersonalDetails: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'personal' | 'parent' | 'marital'>('personal');
  const [passportFile, setPassportFile] = useState<File | null>(null);
  const [passportFileName, setPassportFileName] = useState<string>('');
  const [passportFilePath, setPassportFilePath] = useState<string>('');
  const [travelAnnexureFile, setTravelAnnexureFile] = useState<File | null>(null);
  const [travelAnnexureName, setTravelAnnexureName] = useState<string>('');
  const [travelAnnexurePath, setTravelAnnexurePath] = useState<string>('');
  const navigate = useNavigate();
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const { register, handleSubmit, watch, setValue, control, formState: { errors, isSubmitting } } = useForm<PersonalDetailsForm>({
    resolver: zodResolver(personalDetailsSchema),
    defaultValues: {
      marital_status: 'single', has_previous_name: 'no', father_is_deceased: 'no', mother_is_deceased: 'no',
      is_former_spouse: 'no', children_with_current: [], children_with_former: [],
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
  
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        console.log('Loading personal details...');
        const result = await api.getPersonalDetails();
        console.log('API result:', result);
        
        if (result.data) {
          const savedData = result.data;
          
          const formattedData = { ...savedData };
          const dateFields = [
            'date_of_birth', 'id_issue_date', 'id_expiry_date',
            'father_date_of_birth', 'father_date_of_death',
            'mother_date_of_birth', 'mother_date_of_death',
            'marriage_date', 'spouse_date_of_birth'
          ];
          
          dateFields.forEach(field => {
            if (formattedData[field]) {
              if (typeof formattedData[field] === 'string' && formattedData[field].includes('T')) {
                formattedData[field] = formattedData[field].split('T')[0];
              }
            }
          });
          
          Object.keys(formattedData).forEach(key => {
            if (formattedData[key] !== null && formattedData[key] !== undefined) {
              setValue(key as any, formattedData[key]);
            }
          });
          
          if (savedData.passport_picture_path) {
            const fileName = savedData.passport_picture_path.split('/').pop();
            setPassportFileName(fileName || '');
            setPassportFilePath(savedData.passport_picture_path);
          }
          if (savedData.travel_annexure_path) {
            const fileName = savedData.travel_annexure_path.split('/').pop();
            setTravelAnnexureName(fileName || '');
            setTravelAnnexurePath(savedData.travel_annexure_path);
          }
        }
      } catch (error) {
        console.error('Error loading saved data:', error);
      }
    };
    loadSavedData();
  }, [setValue]);

  const hasPreviousName = watch('has_previous_name');
  const maritalStatus = watch('marital_status');
  const fatherIsDeceased = watch('father_is_deceased');
  const motherIsDeceased = watch('mother_is_deceased');
  const selectedIdType = watch('id_type');
  
  const getIdFieldLabel = () => { const idType = idTypes.find(t => t.value === selectedIdType); return idType ? `${idType.label} Number` : 'ID Number'; };
  const getIdFieldPlaceholder = () => {
    const idType = idTypes.find(t => t.value === selectedIdType);
    if (idType?.value === 'ghana_card') return 'GHA-123456789-1';
    if (idType?.value === 'driving_license') return 'D-123456789';
    if (idType?.value === 'nhis') return 'NHIS-123456789';
    if (idType?.value === 'passport') return 'G1234567';
    if (idType?.value === 'voters_id') return '1234567890';
    return 'Enter your ID number';
  };
  
  const { fields: currentChildren, append: appendCurrent, remove: removeCurrent } = useFieldArray({ control, name: 'children_with_current' });
  const { fields: formerChildren, append: appendFormer, remove: removeFormer } = useFieldArray({ control, name: 'children_with_former' });
  
  const handlePassportUpload = (file: File | null) => { 
    if (file) {
      setPassportFile(file);
      setPassportFileName(file.name);
      setPassportFilePath('');
    } else {
      setPassportFile(null);
      setPassportFileName('');
      setPassportFilePath('');
    }
  };
  
  const handleTravelAnnexureUpload = (file: File | null) => { 
    if (file) {
      setTravelAnnexureFile(file);
      setTravelAnnexureName(file.name);
      setTravelAnnexurePath('');
    } else {
      setTravelAnnexureFile(null);
      setTravelAnnexureName('');
      setTravelAnnexurePath('');
    }
  };
  
  const onSubmit = async (data: PersonalDetailsForm) => {
    if (!canEdit) {
      alert('You cannot edit this form because your application is ' + applicationStatus);
      return;
    }
    
    try {
      const formData = new FormData();
      formData.append('data', JSON.stringify(data));
      
      if (passportFile) {
        formData.append('passport_picture', passportFile);
      }
      if (travelAnnexureFile) {
        formData.append('travel_annexure', travelAnnexureFile);
      }
      
      const response = await api.savePersonalDetails(formData);
      console.log('Response from server:', response);
      
      if (response.message) {
        alert(response.message);
        navigate('/contact-info');
      } else {
        alert('Error: ' + (response.message || 'Failed to save'));
      }
    } catch (error) {
      console.error('Error saving data:', error);
      alert('Error saving data. Please try again.');
    }
  };
  
  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-purple-900">Personal Details</h1>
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
        
        <div className="flex border-b mb-6">
          <button type="button" onClick={() => setActiveTab('personal')} className={`px-6 py-3 font-medium transition-colors ${activeTab === 'personal' ? 'text-purple-700 border-b-2 border-purple-700' : 'text-gray-500 hover:text-gray-700'}`}>1. Personal Information</button>
          <button type="button" onClick={() => setActiveTab('parent')} className={`px-6 py-3 font-medium transition-colors ${activeTab === 'parent' ? 'text-purple-700 border-b-2 border-purple-700' : 'text-gray-500 hover:text-gray-700'}`}>2. Parentage</button>
          <button type="button" onClick={() => setActiveTab('marital')} className={`px-6 py-3 font-medium transition-colors ${activeTab === 'marital' ? 'text-purple-700 border-b-2 border-purple-700' : 'text-gray-500 hover:text-gray-700'}`}>3. Marital Status</button>
        </div>
        
        <form onSubmit={handleSubmit(onSubmit)}>
          {activeTab === 'personal' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input label="Surname" name="surname" register={register} error={errors.surname} placeholder="Ntori" required disabled={!canEdit} />
              <Input label="First Name" name="first_name" register={register} error={errors.first_name} placeholder="Kelvin" required disabled={!canEdit} />
              <Input label="Middle Name" name="middle_name" register={register} error={errors.middle_name} placeholder="Jones" disabled={!canEdit} />
              <RadioGroup label="Have you had a previous name?" name="has_previous_name" register={register} error={errors.has_previous_name} options={[{value:'yes',label:'Yes'},{value:'no',label:'No'}]} required disabled={!canEdit} />
              {hasPreviousName === 'yes' && (<>
                <Input label="Previous Names" name="previous_names" register={register} error={errors.previous_names} placeholder="Adjei, Osei" required disabled={!canEdit} />
                <Input label="Reason for Name Change" name="reason_for_name_change" register={register} error={errors.reason_for_name_change} placeholder="Marriage, Correction" required disabled={!canEdit} />
              </>)}
              <Input label="Date of Birth" name="date_of_birth" register={register} error={errors.date_of_birth} type="date" required disabled={!canEdit} />
              <Input label="Place of Birth" name="place_of_birth" register={register} error={errors.place_of_birth} placeholder="Accra, Ghana" required disabled={!canEdit} />
              <Input label="Hometown" name="hometown" register={register} error={errors.hometown} placeholder="Kumasi" required disabled={!canEdit} />
              <AutocompleteInput label="Nationality" name="nationality" value={watch('nationality') || ''} onChange={(val: string) => setValue('nationality', val)} options={uniqueNationalities} placeholder="e.g., Ghanaian" error={errors.nationality} required disabled={!canEdit} />
              <AutocompleteInput label="Previous Nationality" name="previous_nationality" value={watch('previous_nationality') || ''} onChange={(val: string) => setValue('previous_nationality', val)} options={uniqueNationalities} placeholder="e.g., Nigerian" disabled={!canEdit} />
              <div><label className="form-label text-sm">ID Type <span className="text-red-500">*</span></label>
                <select {...register('id_type')} disabled={!canEdit} className={`w-full px-4 py-2 text-sm border rounded-lg ${!canEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50'} focus:outline-none focus:border-purple-500 ${errors.id_type ? 'border-red-500' : 'border-gray-300'}`}>
                  <option value="">Select ID Type</option>{idTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>{errors.id_type && <p className="text-red-500 text-xs mt-1">{errors.id_type.message}</p>}
              </div>
              <Input label={getIdFieldLabel()} name="id_number" register={register} error={errors.id_number} placeholder={getIdFieldPlaceholder()} required disabled={!canEdit} />
              <Input label="Place of Issue" name="id_issue_place" register={register} error={errors.id_issue_place} placeholder="Accra, Ghana" required disabled={!canEdit} />
              <Input label="Date of Issue" name="id_issue_date" register={register} error={errors.id_issue_date} type="date" required disabled={!canEdit} />
              <Input label="Expiry Date" name="id_expiry_date" register={register} error={errors.id_expiry_date} type="date" required disabled={!canEdit} />
              <Input label="Travel History (include dates) " name="travel_history" register={register} error={errors.travel_history} placeholder="2020: USA, 2021: UK, 2022: Canada" disabled={!canEdit} />
              <Input label="Occupation" name="occupation" register={register} error={errors.occupation} placeholder="Insurance Broker" required disabled={!canEdit} />
              <div className="md:col-span-2"><Textarea label="List all professional, social, political parties, charitable organization to which you belong(ed) or contribute(ed) or with which you work (have worked) " name="organizations" register={register} error={errors.organizations} placeholder="Ghana Insurance Association, Rotary Club, National Democratic Congress " rows={3} disabled={!canEdit} /></div>
              <div className="md:col-span-2 mt-2"><h3 className="text-md font-medium text-gray-700 mb-3">Document Uploads</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <FileUpload 
                    label="Passport Picture" 
                    onFileSelect={handlePassportUpload}
                    fileName={passportFileName}
                    filePath={passportFilePath}
                    onRemove={() => handlePassportUpload(null)}
                    required={true}
                    accept="image/jpeg,image/png,image/jpg"
                    showPreview={true}
                    disabled={!canEdit}
                  />
                  <FileUpload 
                    label="Travel History Annexure (if any)" 
                    onFileSelect={handleTravelAnnexureUpload}
                    fileName={travelAnnexureName}
                    filePath={travelAnnexurePath}
                    onRemove={() => handleTravelAnnexureUpload(null)}
                    required={false}
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    showPreview={true}
                    disabled={!canEdit}
                  />
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'parent' && (
            <div className="space-y-6">
              <div className="border rounded-lg p-5">
                <h3 className="text-lg font-semibold text-purple-900 mb-4">Father's Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Input label="Surname" name="father_surname" register={register} error={errors.father_surname} placeholder="Mensah" required disabled={!canEdit} />
                  <Input label="First Name" name="father_first_name" register={register} error={errors.father_first_name} placeholder="Kwame" required disabled={!canEdit} />
                  <Input label="Middle Name" name="father_middle_name" register={register} error={errors.father_middle_name} placeholder="Kofi" disabled={!canEdit} />
                  <Input label="Hometown" name="father_hometown" register={register} error={errors.father_hometown} placeholder="Kumasi" required disabled={!canEdit} />
                  <Input label="Date of Birth" name="father_date_of_birth" register={register} error={errors.father_date_of_birth} type="date" required disabled={!canEdit} />
                  <Input label="Place of Birth" name="father_place_of_birth" register={register} error={errors.father_place_of_birth} placeholder="Accra, Ghana" required disabled={!canEdit} />
                  <AutocompleteInput label="Nationality" name="father_nationality" value={watch('father_nationality') || ''} onChange={(val: string) => setValue('father_nationality', val)} options={uniqueNationalities} placeholder="e.g., Ghanaian" error={errors.father_nationality} required disabled={!canEdit} />
                  <Input label="Occupation" name="father_occupation" register={register} error={errors.father_occupation} placeholder="Farmer" required disabled={!canEdit} />
                  <Input label="Residential Address" name="father_residential_address" register={register} error={errors.father_residential_address} placeholder="House No. 123, Spintex Road, Accra" required disabled={!canEdit} />
                  <Input label="Business Address (if any)" name="father_business_address" register={register} error={errors.father_business_address} placeholder="Shop No. 45, Makola Market" disabled={!canEdit} />
                  <RadioGroup label="Is father deceased?" name="father_is_deceased" register={register} error={errors.father_is_deceased} options={[{value:'yes',label:'Yes'},{value:'no',label:'No'}]} required disabled={!canEdit} />
                  {fatherIsDeceased === 'yes' && <Input label="Date of Death" name="father_date_of_death" register={register} error={errors.father_date_of_death} type="date" required disabled={!canEdit} />}
                </div>
              </div>
              <div className="border rounded-lg p-5 ">
                <h3 className="text-lg font-semibold text-purple-900 mb-4">Mother's Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Input label="Surname" name="mother_surname" register={register} error={errors.mother_surname} placeholder="Mensah" required disabled={!canEdit} />
                  <Input label="First Name" name="mother_first_name" register={register} error={errors.mother_first_name} placeholder="Ama" required disabled={!canEdit} />
                  <Input label="Middle Name" name="mother_middle_name" register={register} error={errors.mother_middle_name} placeholder="Serwaa" disabled={!canEdit} />
                  <Input label="Hometown" name="mother_hometown" register={register} error={errors.mother_hometown} placeholder="Kumasi" required disabled={!canEdit} />
                  <Input label="Date of Birth" name="mother_date_of_birth" register={register} error={errors.mother_date_of_birth} type="date" required disabled={!canEdit} />
                  <Input label="Place of Birth" name="mother_place_of_birth" register={register} error={errors.mother_place_of_birth} placeholder="Accra, Ghana" required disabled={!canEdit} />
                  <AutocompleteInput label="Nationality" name="mother_nationality" value={watch('mother_nationality') || ''} onChange={(val: string) => setValue('mother_nationality', val)} options={uniqueNationalities} placeholder="e.g., Ghanaian" error={errors.mother_nationality} required disabled={!canEdit} />
                  <Input label="Occupation" name="mother_occupation" register={register} error={errors.mother_occupation} placeholder="Trader" required disabled={!canEdit} />
                  <Input label="Residential Address" name="mother_residential_address" register={register} error={errors.mother_residential_address} placeholder="House No. 123, Spintex Road, Accra" required disabled={!canEdit} />
                  <Input label="Business Address (if any)" name="mother_business_address" register={register} error={errors.mother_business_address} placeholder="Shop No. 45, Makola Market" disabled={!canEdit} />
                  <RadioGroup label="Is mother deceased?" name="mother_is_deceased" register={register} error={errors.mother_is_deceased} options={[{value:'yes',label:'Yes'},{value:'no',label:'No'}]} required disabled={!canEdit} />
                  {motherIsDeceased === 'yes' && <Input label="Date of Death" name="mother_date_of_death" register={register} error={errors.mother_date_of_death} type="date" required disabled={!canEdit} />}
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'marital' && (
            <div className="space-y-6">
              <RadioGroup label="Marital Status" name="marital_status" register={register} error={errors.marital_status} options={[
                {value:'single',label:'Single'},{value:'married',label:'Married'},{value:'widowed',label:'Widowed'},
                {value:'separated',label:'Separated'},{value:'divorced',label:'Divorced'}
              ]} required disabled={!canEdit} />
              {maritalStatus !== 'single' && (<>
                <RadioGroup label="Type of Marriage" name="marriage_type" register={register} error={errors.marriage_type} options={[
                  {value:'customary',label:'Customary'},{value:'church',label:'Church'},{value:'ordinance',label:'Ordinance'},
                  {value:'islamic',label:'Islamic'},{value:'registration',label:'Registration'}
                ]} disabled={!canEdit} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Input label="Date of Marriage" name="marriage_date" register={register} error={errors.marriage_date} type="date" required disabled={!canEdit} />
                  <Input label="Place of Marriage" name="marriage_place" register={register} error={errors.marriage_place} placeholder="Accra, Ghana" disabled={!canEdit} />
                  <Input label="Marriage License Number" name="marriage_license_number" register={register} error={errors.marriage_license_number} placeholder="ML-123456" disabled={!canEdit} />
                  <Input label="Name of Key Witness" name="witness_name" register={register} error={errors.witness_name} placeholder="John Doe" disabled={!canEdit} />
                  <Input label="Address of Key Witness" name="witness_address" register={register} error={errors.witness_address} placeholder="House No. 45, Osu, Accra" disabled={!canEdit} />
                </div>
                <div className="border-t pt-5"><h3 className="text-lg font-semibold text-purple-900 mb-4">Spouse/Partner Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Input label="Full Name" name="spouse_full_name" register={register} error={errors.spouse_full_name} placeholder="Abena Mensah" required disabled={!canEdit} />
                    <Input label="Date of Birth" name="spouse_date_of_birth" register={register} error={errors.spouse_date_of_birth} type="date" disabled={!canEdit} />
                    <Input label="Place of Birth" name="spouse_place_of_birth" register={register} error={errors.spouse_place_of_birth} placeholder="Kumasi, Ghana" disabled={!canEdit} />
                    <Input label="Occupation" name="spouse_occupation" register={register} error={errors.spouse_occupation} placeholder="Teacher" disabled={!canEdit} />
                    <Input label="Residential Address" name="spouse_residential_address" register={register} error={errors.spouse_residential_address} placeholder="House No. 123, Spintex Road, Accra" disabled={!canEdit} />
                    <Input label="Business Address" name="spouse_business_address" register={register} error={errors.spouse_business_address} placeholder="Shop No. 45, Makola Market" disabled={!canEdit} />
                    <RadioGroup label="Is this a former spouse?" name="is_former_spouse" register={register} error={errors.is_former_spouse} options={[{value:'yes',label:'Yes'},{value:'no',label:'No'}]} disabled={!canEdit} />
                  </div>
                </div>
                <div className="border-t pt-5"><h3 className="text-lg font-semibold text-purple-900 mb-4">Names and ages of child(ren) with present spouse(s)/partner(s) (whether biological/ adopted) </h3>
                  {currentChildren.map((field, index) => (
                    <div key={field.id} className="mb-3"><ChildInput value={watch(`children_with_current.${index}`) || { name: '', age: 0 }} onChange={(val: any) => setValue(`children_with_current.${index}`, val)} onRemove={() => removeCurrent(index)} disabled={!canEdit} /></div>
                  ))}
                  {canEdit && (
                    <button type="button" onClick={() => appendCurrent({ name: '', age: 0 })} className="text-purple-600 text-sm hover:text-purple-700">+ Add Child</button>
                  )}
                </div>
                <div className="border-t pt-5"><h3 className="text-lg font-semibold text-purple-900 mb-4">Names and ages of other child(ren) with former spouse(s)/partner(s) (whether biological/adopted)</h3>
                  {formerChildren.map((field, index) => (
                    <div key={field.id} className="mb-3"><ChildInput value={watch(`children_with_former.${index}`) || { name: '', age: 0 }} onChange={(val: any) => setValue(`children_with_former.${index}`, val)} onRemove={() => removeFormer(index)} disabled={!canEdit} /></div>
                  ))}
                  {canEdit && (
                    <button type="button" onClick={() => appendFormer({ name: '', age: 0 })} className="text-purple-600 text-sm hover:text-purple-700">+ Add Child</button>
                  )}
                </div>
              </>)}
            </div>
          )}
          
          <div className="flex justify-between pt-8 mt-8 border-t">
            {activeTab !== 'personal' ? <button type="button" onClick={() => setActiveTab(activeTab === 'parent' ? 'personal' : 'parent')} className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">← Back</button> : <div></div>}
            <div className="flex gap-4">
              {activeTab !== 'marital' && <button type="button" onClick={() => setActiveTab(activeTab === 'personal' ? 'parent' : 'marital')} className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">Next Section →</button>}
              {activeTab === 'marital' && <button type="submit" disabled={isSubmitting || !canEdit} className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50">{isSubmitting ? 'Saving...' : 'Save & Continue'}</button>}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PersonalDetails;
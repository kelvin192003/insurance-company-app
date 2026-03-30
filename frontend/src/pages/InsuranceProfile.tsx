import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { api } from '../services/api';

// Types
interface Banker {
  id: string;
  name: string;
  address: string;
}

interface Auditor {
  id: string;
  name: string;
  address: string;
}

interface Director {
  id: string;
  name: string;
  address: string;
}

// Validation schemas - ALL FIELDS REQUIRED
const bankerSchema = z.object({
  name: z.string().min(1, 'Bank name is required'),
  address: z.string().min(1, 'Bank address is required'),
});

const auditorSchema = z.object({
  name: z.string().min(1, 'Auditor name is required'),
  address: z.string().min(1, 'Auditor address is required'),
});

const directorSchema = z.object({
  name: z.string().min(1, 'Director name is required'),
  address: z.string().min(1, 'Director address is required'),
});

const insuranceProfileSchema = z.object({
  // Section 5.0 - ALL REQUIRED
  entity_name: z.string().min(1, 'Entity name is required'),
  entity_address: z.string().min(1, 'Address is required'),
  entity_digital_address: z.string().min(1, 'Digital address is required'),
  popular_spot: z.string().min(1, 'Popular spot is required'),
  
  // Section 5.1 - ALL REQUIRED
  incorporation_date: z.string().min(1, 'Date of incorporation is required'),
  registration_number: z.string().min(1, 'Registration number is required'),
  
  // Section 5.2 - Bankers (at least one required)
  bankers: z.array(bankerSchema).min(1, 'At least one banker is required'),
  
  // Section 5.3 - Auditors (at least one required)
  auditors: z.array(auditorSchema).min(1, 'At least one auditor is required'),
  
  // Section 5.4 - Directors (at least one required)
  directors: z.array(directorSchema).min(1, 'At least one director is required'),
  
  // Section 5.5 - ALL REQUIRED
  reason_for_establishing: z.string().min(1, 'Reason for establishing is required'),
});

type InsuranceProfileForm = z.infer<typeof insuranceProfileSchema>;

// Input Component
const Input = ({ label, name, register, error, placeholder, type = "text", required = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <input
      type={type}
      {...register(name)}
      className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error.message}</p>}
  </div>
);

// Textarea Component
const Textarea = ({ label, name, register, error, placeholder, required = false, rows = 4 }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
    <textarea
      {...register(name)}
      rows={rows}
      className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600 ${
        error ? 'border-red-600' : 'border-gray-300'
      }`}
      placeholder={placeholder}
    />
    {error && <p className="text-red-600 text-xs mt-1">{error.message}</p>}
  </div>
);

// Banker Modal
const BankerModal = ({ isOpen, onClose, onSave, editingBanker }: any) => {
  const [name, setName] = useState(editingBanker?.name || '');
  const [address, setAddress] = useState(editingBanker?.address || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!name) newErrors.name = 'Bank name is required';
    if (!address) newErrors.address = 'Bank address is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingBanker?.id || Date.now().toString(),
      name,
      address,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingBanker ? 'Edit Banker' : 'Add Banker'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Bank Name <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., Ecobank Ghana"
            />
            {errors.name && <p className="text-red-600 text-xs mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Bank Address <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., Independence Avenue, Accra"
            />
            {errors.address && <p className="text-red-600 text-xs mt-1">{errors.address}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="bg-purple-800 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-900"
            >
              Save Banker
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Auditor Modal
const AuditorModal = ({ isOpen, onClose, onSave, editingAuditor }: any) => {
  const [name, setName] = useState(editingAuditor?.name || '');
  const [address, setAddress] = useState(editingAuditor?.address || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!name) newErrors.name = 'Auditor name is required';
    if (!address) newErrors.address = 'Auditor address is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingAuditor?.id || Date.now().toString(),
      name,
      address,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingAuditor ? 'Edit Auditor' : 'Add Auditor'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Auditor/Firm Name <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., Deloitte Ghana"
            />
            {errors.name && <p className="text-red-600 text-xs mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Auditor Address <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., 123 Independence Avenue, Accra"
            />
            {errors.address && <p className="text-red-600 text-xs mt-1">{errors.address}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="bg-purple-800 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-900"
            >
              Save Auditor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Director Modal
const DirectorModal = ({ isOpen, onClose, onSave, editingDirector }: any) => {
  const [name, setName] = useState(editingDirector?.name || '');
  const [address, setAddress] = useState(editingDirector?.address || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!name) newErrors.name = 'Director name is required';
    if (!address) newErrors.address = 'Director address is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    onSave({
      id: editingDirector?.id || Date.now().toString(),
      name,
      address,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="border-b p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-purple-900">
            {editingDirector ? 'Edit Director' : 'Add Director'}
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="form-label text-sm">Director Name <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., John Mensah"
            />
            {errors.name && <p className="text-red-600 text-xs mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="form-label text-sm">Director Address <span className="text-red-600">*</span></label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-600"
              placeholder="e.g., House No. 123, East Legon, Accra"
            />
            {errors.address && <p className="text-red-600 text-xs mt-1">{errors.address}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="bg-purple-800 text-white px-6 py-2 text-sm rounded-lg hover:bg-purple-900"
            >
              Save Director
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Insurance Profile Component
const InsuranceProfile: React.FC = () => {
  const navigate = useNavigate();
  const [bankers, setBankers] = useState<Banker[]>([]);
  const [auditors, setAuditors] = useState<Auditor[]>([]);
  const [directors, setDirectors] = useState<Director[]>([]);
  const [isBankerModalOpen, setIsBankerModalOpen] = useState(false);
  const [isAuditorModalOpen, setIsAuditorModalOpen] = useState(false);
  const [isDirectorModalOpen, setIsDirectorModalOpen] = useState(false);
  const [editingBanker, setEditingBanker] = useState<Banker | null>(null);
  const [editingAuditor, setEditingAuditor] = useState<Auditor | null>(null);
  const [editingDirector, setEditingDirector] = useState<Director | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<InsuranceProfileForm>({
    resolver: zodResolver(insuranceProfileSchema),
    defaultValues: {
      bankers: [],
      auditors: [],
      directors: [],
    }
  });

  // Load saved data from API
  // Load saved data from API
useEffect(() => {
  const loadSavedData = async () => {
    try {
      const result = await api.getInsuranceProfile();
      if (result.data) {
        // Set state variables
        const loadedBankers = result.data.bankers || [];
        const loadedAuditors = result.data.auditors || [];
        const loadedDirectors = result.data.directors || [];
        
        setBankers(loadedBankers);
        setAuditors(loadedAuditors);
        setDirectors(loadedDirectors);
        
        // Set all form values including the arrays
        Object.keys(result.data).forEach(key => {
          setValue(key as any, result.data[key]);
        });
        
        // IMPORTANT: Explicitly set the array fields in the form
        setValue('bankers', loadedBankers as any);
        setValue('auditors', loadedAuditors as any);
        setValue('directors', loadedDirectors as any);
      }
    } catch (error) {
      console.error('Error loading insurance profile data:', error);
    } finally {
      setIsLoading(false);
    }
  };
  loadSavedData();
}, [setValue]);

  // Save data to API
 // Save data to API
const saveToBackend = async (data: any) => {
  try {
    // Ensure we're saving the latest state
    const dataToSave = {
      ...data,
      bankers: bankers,
      auditors: auditors,
      directors: directors,
    };
    await api.saveInsuranceProfile(dataToSave);
  } catch (error) {
    console.error('Error saving insurance profile:', error);
    throw error;
  }
};


  const handleAddBanker = async (banker: Banker) => {
    const existingIndex = bankers.findIndex(b => b.id === banker.id);
    let newBankers;
    if (existingIndex >= 0) {
      newBankers = [...bankers];
      newBankers[existingIndex] = banker;
    } else {
      newBankers = [...bankers, banker];
    }
    setBankers(newBankers);
    setValue('bankers', newBankers as any);
    await saveToBackend({ ...watch(), bankers: newBankers, auditors, directors });
  };

  const handleDeleteBanker = async (id: string) => {
    if (confirm('Are you sure you want to delete this banker?')) {
      const newBankers = bankers.filter(b => b.id !== id);
      setBankers(newBankers);
      setValue('bankers', newBankers as any);
      await saveToBackend({ ...watch(), bankers: newBankers, auditors, directors });
    }
  };

  const handleAddAuditor = async (auditor: Auditor) => {
    const existingIndex = auditors.findIndex(a => a.id === auditor.id);
    let newAuditors;
    if (existingIndex >= 0) {
      newAuditors = [...auditors];
      newAuditors[existingIndex] = auditor;
    } else {
      newAuditors = [...auditors, auditor];
    }
    setAuditors(newAuditors);
    setValue('auditors', newAuditors as any);
    await saveToBackend({ ...watch(), bankers, auditors: newAuditors, directors });
  };

  const handleDeleteAuditor = async (id: string) => {
    if (confirm('Are you sure you want to delete this auditor?')) {
      const newAuditors = auditors.filter(a => a.id !== id);
      setAuditors(newAuditors);
      setValue('auditors', newAuditors as any);
      await saveToBackend({ ...watch(), bankers, auditors: newAuditors, directors });
    }
  };

  const handleAddDirector = async (director: Director) => {
    const existingIndex = directors.findIndex(d => d.id === director.id);
    let newDirectors;
    if (existingIndex >= 0) {
      newDirectors = [...directors];
      newDirectors[existingIndex] = director;
    } else {
      newDirectors = [...directors, director];
    }
    setDirectors(newDirectors);
    setValue('directors', newDirectors as any);
    await saveToBackend({ ...watch(), bankers, auditors, directors: newDirectors });
  };

  const handleDeleteDirector = async (id: string) => {
    if (confirm('Are you sure you want to delete this director?')) {
      const newDirectors = directors.filter(d => d.id !== id);
      setDirectors(newDirectors);
      setValue('directors', newDirectors as any);
      await saveToBackend({ ...watch(), bankers, auditors, directors: newDirectors });
    }
  };

  const onSubmit = async (data: InsuranceProfileForm) => {
    const allData = {
      ...data,
      bankers,
      auditors,
      directors,
    };
    await saveToBackend(allData);
    alert('Insurance profile saved successfully!');
    navigate('/compliance-governance');
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-purple-900">Insurance Entity Profile</h1>
          <p className="text-gray-600 mt-1">All fields marked with <span className="text-red-600">*</span> are required</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Section 5.0 - Entity Details */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">5.0 Insurance Entity Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <Input 
                  label="Name of Insurance Entity" 
                  name="entity_name" 
                  register={register} 
                  error={errors.entity_name} 
                  placeholder="e.g., ABC Insurance Company Limited" 
                  required 
                />
              </div>
              <div className="md:col-span-2">
                <Input 
                  label="Address (include house #, street name, town & any close popular spot)" 
                  name="entity_address" 
                  register={register} 
                  error={errors.entity_address} 
                  placeholder="e.g., House No. 123, Independence Avenue, Accra (Near Marina Mall)" 
                  required 
                />
              </div>
              <Input 
                label="Digital Address (GPS)" 
                name="entity_digital_address" 
                register={register} 
                error={errors.entity_digital_address} 
                placeholder="e.g., GA-123-4567" 
                required 
              />
              <Input 
                label="Popular Spot Near Location" 
                name="popular_spot" 
                register={register} 
                error={errors.popular_spot} 
                placeholder="e.g., Near Marina Mall" 
                required 
              />
            </div>
          </div>

          {/* Section 5.1 - Incorporation Details */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">5.1 Incorporation Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input 
                label="Date of Incorporation" 
                name="incorporation_date" 
                register={register} 
                error={errors.incorporation_date} 
                type="date" 
                required 
              />
              <Input 
                label="Registration Number" 
                name="registration_number" 
                register={register} 
                error={errors.registration_number} 
                placeholder="e.g., BN-123456789" 
                required 
              />
            </div>
          </div>

          {/* Section 5.2 - Bankers */}
          <div className="border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-purple-900">5.2 Name and Address of Bankers <span className="text-red-600">*</span></h2>
              <button
                type="button"
                onClick={() => {
                  setEditingBanker(null);
                  setIsBankerModalOpen(true);
                }}
                className="bg-purple-800 text-white px-3 py-1.5 text-sm rounded-lg hover:bg-purple-900 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add Banker
              </button>
            </div>

            {bankers.length === 0 ? (
              <div className="border-2 border-dashed border-red-300 bg-red-50 rounded-lg p-4 text-center">
                <p className="text-red-600 text-sm">⚠️ At least one banker is required. Click "Add Banker" to add bank details.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {bankers.map((banker) => (
                  <div key={banker.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium">{banker.name}</div>
                      <div className="text-sm text-gray-600">{banker.address}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBanker(banker);
                          setIsBankerModalOpen(true);
                        }}
                        className="text-purple-600 hover:text-purple-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanker(banker.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {errors.bankers && <p className="text-red-600 text-xs mt-2">{errors.bankers.message}</p>}
          </div>

          {/* Section 5.3 - Auditors */}
          <div className="border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-purple-900">5.3 Name and Address of Auditors <span className="text-red-600">*</span></h2>
              <button
                type="button"
                onClick={() => {
                  setEditingAuditor(null);
                  setIsAuditorModalOpen(true);
                }}
                className="bg-purple-800 text-white px-3 py-1.5 text-sm rounded-lg hover:bg-purple-900 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add Auditor
              </button>
            </div>

            {auditors.length === 0 ? (
              <div className="border-2 border-dashed border-red-300 bg-red-50 rounded-lg p-4 text-center">
                <p className="text-red-600 text-sm">⚠️ At least one auditor is required. Click "Add Auditor" to add auditor details.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {auditors.map((auditor) => (
                  <div key={auditor.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium">{auditor.name}</div>
                      <div className="text-sm text-gray-600">{auditor.address}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAuditor(auditor);
                          setIsAuditorModalOpen(true);
                        }}
                        className="text-purple-600 hover:text-purple-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAuditor(auditor.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {errors.auditors && <p className="text-red-600 text-xs mt-2">{errors.auditors.message}</p>}
          </div>

          {/* Section 5.4 - Other Directors */}
          <div className="border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-purple-900">5.4 Name and Address of other Director(s) of the Insurance Entity <span className="text-red-600">*</span></h2>
              <button
                type="button"
                onClick={() => {
                  setEditingDirector(null);
                  setIsDirectorModalOpen(true);
                }}
                className="bg-purple-800 text-white px-3 py-1.5 text-sm rounded-lg hover:bg-purple-900 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add Director
              </button>
            </div>

            {directors.length === 0 ? (
              <div className="border-2 border-dashed border-red-300 bg-red-50 rounded-lg p-4 text-center">
                <p className="text-red-600 text-sm">⚠️ At least one director is required. Click "Add Director" to add director details.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {directors.map((director) => (
                  <div key={director.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium">{director.name}</div>
                      <div className="text-sm text-gray-600">{director.address}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDirector(director);
                          setIsDirectorModalOpen(true);
                        }}
                        className="text-purple-600 hover:text-purple-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDirector(director.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {errors.directors && <p className="text-red-600 text-xs mt-2">{errors.directors.message}</p>}
          </div>

          {/* Section 5.5 - Reason for Establishing */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">5.5 Reasons for establishing the Insurance Entity <span className="text-red-600">*</span></h2>
            <Textarea 
              label="Reason for Establishing" 
              name="reason_for_establishing" 
              register={register} 
              error={errors.reason_for_establishing} 
              placeholder="Explain the reasons for establishing this insurance entity..." 
              required 
              rows={4}
            />
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/economic-status')} 
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              ← Back
            </button>
            <button 
  type="submit" 
  disabled={isSubmitting} 
  className="bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 disabled:opacity-50"
>
  {isSubmitting ? 'Saving...' : 'Save & Continue →'}
</button>
          </div>
        </form>
      </div>

      {/* Modals */}
      <BankerModal
        isOpen={isBankerModalOpen}
        onClose={() => {
          setIsBankerModalOpen(false);
          setEditingBanker(null);
        }}
        onSave={handleAddBanker}
        editingBanker={editingBanker}
      />

      <AuditorModal
        isOpen={isAuditorModalOpen}
        onClose={() => {
          setIsAuditorModalOpen(false);
          setEditingAuditor(null);
        }}
        onSave={handleAddAuditor}
        editingAuditor={editingAuditor}
      />

      <DirectorModal
        isOpen={isDirectorModalOpen}
        onClose={() => {
          setIsDirectorModalOpen(false);
          setEditingDirector(null);
        }}
        onSave={handleAddDirector}
        editingDirector={editingDirector}
      />
    </div>
  );
};

export default InsuranceProfile;
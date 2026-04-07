import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

// Validation schema - ALL FIELDS REQUIRED
const contactInfoSchema = z.object({
  // Current Address
  current_address: z.string().min(1, 'Current address is required'),
  popular_spot: z.string().min(1, 'Popular spot is required'),
  phone_number: z.string().min(1, 'Phone number is required'),
  email: z.string().email('Invalid email address').min(1, 'Email is required'),
  digital_address: z.string().min(1, 'Digital address is required'),
  postal_address: z.string().min(1, 'Postal address is required'),
  
  // Previous Address
  previous_address: z.string().min(1, 'Previous address is required'),
  
  // Hometown Address
  hometown_address: z.string().min(1, 'Hometown address is required'),
  
  // Employer Details
  employer_name: z.string().min(1, 'Employer name is required'),
  employer_address: z.string().min(1, 'Employer address is required'),
  employer_digital_address: z.string().min(1, 'Employer digital address is required'),
  employer_phone: z.string().min(1, 'Employer phone is required'),
  employer_fax_number: z.string().min(1, 'Employer fax number is required'),
  employer_email: z.string().email('Invalid email address').min(1, 'Employer email is required'),
});

type ContactInfoForm = z.infer<typeof contactInfoSchema>;

// Input Component with disabled support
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

const ContactInfo: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  
  // Status-based editing states
  const [canEdit, setCanEdit] = useState(true);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactInfoForm>({
    resolver: zodResolver(contactInfoSchema),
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
        const result = await api.getContactInfo();
        if (result.data) {
          const savedData = result.data;
          Object.keys(savedData).forEach(key => {
            if (savedData[key] !== null && savedData[key] !== undefined) {
              setValue(key as any, savedData[key]);
            }
          });
        }
      } catch (error) {
        console.error('Error loading saved data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  const onSubmit = async (data: ContactInfoForm) => {
    if (!canEdit) {
      alert('You cannot edit this form because your application is ' + applicationStatus);
      return;
    }
    
    try {
      const response = await api.saveContactInfo(data);
      if (response.message) {
        alert(response.message);
        navigate('/education');
      } else {
        alert('Error: ' + (response.message || 'Failed to save'));
      }
    } catch (error) {
      console.error('Error saving data:', error);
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
          <h1 className="text-2xl font-bold text-purple-900">Contact Information</h1>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            
            {/* ===== RESIDENTIAL ADDRESS SECTION ===== */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-semibold text-purple-900 mb-4 border-b pb-2">Residential Address</h3>
            </div>
            
            <div>
              <Input 
                label="Current Residential Address" 
                name="current_address" 
                register={register} 
                error={errors.current_address} 
                placeholder="House No. 123, Spintex Road, Accra" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Popular Spot Near Residence" 
                name="popular_spot" 
                register={register} 
                error={errors.popular_spot} 
                placeholder="e.g., Near Marina Mall" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Previous Residential Address (if moved within last 5 years)" 
                name="previous_address" 
                register={register} 
                error={errors.previous_address} 
                placeholder="Previous address if moved within last 5 years" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Hometown Address" 
                name="hometown_address" 
                register={register} 
                error={errors.hometown_address} 
                placeholder="House No. 45, Kumasi" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Phone Number" 
                name="phone_number" 
                register={register} 
                error={errors.phone_number} 
                placeholder="0244123456" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Email Address" 
                name="email" 
                register={register} 
                error={errors.email} 
                placeholder="john@example.com" 
                type="email"
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Digital Address (GPS)" 
                name="digital_address" 
                register={register} 
                error={errors.digital_address} 
                placeholder="GA-123-4567" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Postal Address" 
                name="postal_address" 
                register={register} 
                error={errors.postal_address} 
                placeholder="PMB 123, Accra" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            {/* ===== EMPLOYER DETAILS SECTION ===== */}
            <div className="md:col-span-2 mt-4">
              <h3 className="text-lg font-semibold text-purple-900 mb-4 border-b pb-2">Employer Details</h3>
            </div>
            
            <div>
              <Input 
                label="Employer Name" 
                name="employer_name" 
                register={register} 
                error={errors.employer_name} 
                placeholder="ABC Insurance Company" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Employer Address" 
                name="employer_address" 
                register={register} 
                error={errors.employer_address} 
                placeholder="123 Independence Avenue, Accra" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Employer Digital Address" 
                name="employer_digital_address" 
                register={register} 
                error={errors.employer_digital_address} 
                placeholder="GA-789-0123" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Employer Phone" 
                name="employer_phone" 
                register={register} 
                error={errors.employer_phone} 
                placeholder="0302123456" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Employer Fax Number" 
                name="employer_fax_number" 
                register={register} 
                error={errors.employer_fax_number} 
                placeholder="0302123457" 
                required 
                disabled={!canEdit}
              />
            </div>
            
            <div>
              <Input 
                label="Employer Email" 
                name="employer_email" 
                register={register} 
                error={errors.employer_email} 
                placeholder="hr@company.com" 
                type="email"
                required 
                disabled={!canEdit}
              />
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/personal-details')} 
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              ← Back
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting || !canEdit} 
              className={`bg-purple-500 text-white px-6 py-2 rounded-lg hover:bg-purple-900 disabled:opacity-50 ${
                !canEdit ? 'cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? 'Saving...' : 'Save & Continue →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ContactInfo;
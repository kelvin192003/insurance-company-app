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

// Input Component
const Input = ({ label, name, register, error, placeholder, type = "text", required = false }: any) => (
  <div>
    <label className="form-label text-sm">
      {label}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
    <input
      type={type}
      {...register(name)}
      className={`w-full px-4 py-2 text-sm border rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 ${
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

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactInfoForm>({
    resolver: zodResolver(contactInfoSchema),
  });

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
              disabled={isSubmitting} 
              className="bg-purple-500 text-white px-6 py-2 rounded-lg hover:bg-purple-900 disabled:opacity-50"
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
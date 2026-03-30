import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, FileCheck, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

// Validation Schema
const declarationSchema = z.object({
  applicant_full_name: z.string().min(1, 'Applicant full name is required'),
  applicant_date: z.string().min(1, 'Date is required'),
  auditor_required: z.enum(['yes', 'no']),
  auditor_name: z.string().optional(),
  auditor_date: z.string().optional(),
  auditor_identification_number: z.string().optional(),
  auditor_signature: z.string().optional(),
  declaration_confirmed: z.boolean().refine(val => val === true, {
    message: 'You must confirm that all information is true and correct',
  }),
});

type DeclarationForm = z.infer<typeof declarationSchema>;

// Input Component
const Input = ({ label, register, error, placeholder, type = "text", required = false, name }: any) => (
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
const Textarea = ({ label, name, register, error, placeholder, required = false, rows = 3 }: any) => (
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

// Main Component
const Declaration: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [declarationText, setDeclarationText] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [applicationStatus, setApplicationStatus] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DeclarationForm>({
    resolver: zodResolver(declarationSchema),
    defaultValues: {
      applicant_full_name: '',
      applicant_date: '',
      auditor_required: 'no',
      auditor_name: '',
      auditor_date: '',
      auditor_identification_number: '',
      auditor_signature: '',
      declaration_confirmed: false,
    }
  });

  const auditorRequired = watch('auditor_required');

  // Load saved data from API
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const result = await api.getDeclaration();
        const statusResult = await api.getApplicationStatus();
        
        setApplicationStatus(statusResult.status);
        
        if (result.data) {
          const data = result.data;
          setValue('applicant_full_name', data.applicant_full_name || '');
          setValue('applicant_date', data.applicant_date || '');
          setValue('auditor_required', data.auditor_required || 'no');
          setValue('auditor_name', data.auditor_name || '');
          setValue('auditor_date', data.auditor_date || '');
          setValue('auditor_identification_number', data.auditor_identification_number || '');
          setValue('auditor_signature', data.auditor_signature || '');
          setValue('declaration_confirmed', false);
          
          // Check if already submitted
          if (data.submitted === 'yes' || statusResult.status !== 'draft') {
            setIsSubmitted(true);
          }
        }
        
        setDeclarationText(`I, the undersigned, hereby declare that all the information provided in this application form is true, complete, and accurate to the best of my knowledge. I understand that providing false information may result in the rejection of my application or revocation of any license issued. I agree to notify the National Insurance Commission immediately of any changes to the information provided in this application.`);
      } catch (error) {
        console.error('Error loading declaration data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSavedData();
  }, [setValue]);

  // Save data to API
  const saveToBackend = async (data: any) => {
    try {
      await api.saveDeclaration(data);
    } catch (error) {
      console.error('Error saving declaration:', error);
      throw error;
    }
  };

  const onSubmit = async (data: DeclarationForm) => {
    // Prevent re-submission if already submitted
    if (isSubmitted || applicationStatus !== 'draft') {
      alert('Your application has already been submitted. You cannot submit again.');
      return;
    }
    
    try {
      const allData = {
        ...data,
        declaration_confirmed: data.declaration_confirmed ? 'yes' : 'no',
        submitted: true,
        submitted_at: new Date().toISOString(),
      };
      await saveToBackend(allData);
      
      // Update application status to 'submitted'
      await api.updateApplicationStatus('submitted');
      
      alert('Application submitted successfully!');
      navigate('/submission');
    } catch (error) {
      console.error('Error submitting application:', error);
      alert('Error submitting application. Please try again.');
    }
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

  // If already submitted, show a different view
  if (isSubmitted || (applicationStatus !== 'draft' && applicationStatus !== 'ready')) {
    const statusMessages = {
      submitted: 'Your application has been submitted and is awaiting review.',
      under_review: 'Your application is currently under review by the National Insurance Commission.',
      approved: 'Congratulations! Your application has been approved.',
      rejected: 'Your application has been rejected. Please check your email for details.',
      pending: 'Additional information is required to process your application.'
    };
    
    const message = statusMessages[applicationStatus as keyof typeof statusMessages] || 'Your application has been submitted.';
    
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="text-center py-12">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Application Already Submitted</h1>
            <p className="text-gray-600 mb-4">{message}</p>
            <div className="bg-gray-50 p-4 rounded-lg inline-block">
              <p className="text-sm text-gray-500">Status:</p>
              <p className="text-lg font-semibold capitalize">{applicationStatus.replace('_', ' ')}</p>
            </div>
            <button
              onClick={() => navigate('/submission')}
              className="mt-6 px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
            >
              View Submission
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <FileCheck className="w-8 h-8 text-purple-600" />
            <h1 className="text-2xl font-bold text-purple-900">Declaration</h1>
          </div>
          <p className="text-gray-600 mt-1">
            Please read the declaration carefully and confirm your agreement. All fields marked with <span className="text-red-600">*</span> are required.
          </p>
        </div>

        {/* Ready to Submit Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-blue-600 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="font-semibold text-blue-800">Ready to Submit</h3>
            <p className="text-sm text-blue-700">
              You have completed all sections. Please review the declaration below and submit your application.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Declaration Statement */}
          <div className="border rounded-lg p-6 bg-purple-50">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Declaration Statement</h2>
            <div className="bg-white p-5 rounded-lg border border-purple-200">
              <p className="text-gray-700 leading-relaxed text-sm">
                {declarationText}
              </p>
            </div>
          </div>

          {/* Applicant Information */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Applicant Declaration</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input 
                label="Applicant Full Name" 
                name="applicant_full_name"
                register={register}
                error={errors.applicant_full_name}
                placeholder="Enter your full name"
                required
              />
              <Input 
                label="Date" 
                name="applicant_date"
                register={register}
                error={errors.applicant_date}
                type="date"
                required
              />
            </div>
          </div>

          {/* Auditor Section */}
          <div className="border rounded-lg p-5">
            <h2 className="text-lg font-semibold text-purple-900 mb-4">Auditor Declaration</h2>
            <div className="space-y-4">
              <div>
                <label className="form-label text-sm">
                  Is an auditor required? <span className="text-red-600">*</span>
                </label>
                <div className="flex gap-4 mt-1">
                  <label className="flex items-center gap-2">
                    <input type="radio" value="yes" {...register('auditor_required')} />
                    <span>Yes</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" value="no" {...register('auditor_required')} />
                    <span>No</span>
                  </label>
                </div>
                {errors.auditor_required && <p className="text-red-600 text-xs mt-1">{errors.auditor_required.message}</p>}
              </div>
              
              {auditorRequired === 'yes' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4">
                  <Input 
                    label="Auditor Name" 
                    name="auditor_name"
                    register={register}
                    error={errors.auditor_name}
                    placeholder="Enter auditor's full name"
                  />
                  <Input 
                    label="Date" 
                    name="auditor_date"
                    register={register}
                    error={errors.auditor_date}
                    type="date"
                  />
                  <Input 
                    label="Identification Number" 
                    name="auditor_identification_number"
                    register={register}
                    error={errors.auditor_identification_number}
                    placeholder="e.g., ICAG-12345"
                  />
                  <Textarea 
                    label="Signature" 
                    name="auditor_signature"
                    register={register}
                    error={errors.auditor_signature}
                    placeholder="Electronic signature or name of signatory"
                    rows={2}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Confirmation Checkbox */}
          <div className="border rounded-lg p-5 bg-green-50">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                {...register('declaration_confirmed')}
                className="w-5 h-5 mt-0.5 text-purple-600 rounded border-gray-300 focus:ring-purple-500"
              />
              <div>
                <label className="form-label text-sm font-medium">
                  I confirm that all information provided in this application is true, complete, and accurate <span className="text-red-600">*</span>
                </label>
                <p className="text-xs text-gray-500 mt-1">
                  I understand that providing false information may result in the rejection of my application or revocation of any license issued.
                </p>
                {errors.declaration_confirmed && (
                  <p className="text-red-600 text-xs mt-1">{errors.declaration_confirmed.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-8 mt-8 border-t">
            <button 
              type="button" 
              onClick={() => navigate('/police-report')} 
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              ← Back
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting} 
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              {isSubmitting ? 'Submitting...' : 'Submit Application →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Declaration;
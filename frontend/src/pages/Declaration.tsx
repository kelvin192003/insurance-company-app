import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, FileCheck, AlertTriangle, Clock, XCircle } from 'lucide-react';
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

// Main Component
const Declaration: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [declarationText, setDeclarationText] = useState('');
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  
  // Status-based editing states - Declaration is only editable when status is 'draft'
  const [canEdit, setCanEdit] = useState(true);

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

  // Load saved data from API and check status
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const result = await api.getDeclaration();
        const statusResult = await api.getApplicationStatus();
        
        setApplicationStatus(statusResult.status);
        
        // Declaration is only editable when status is 'draft'
        const editable = statusResult.status === 'draft';
        setCanEdit(editable);
        
        // Set status message
        if (statusResult.status === 'submitted') {
          setStatusMessage('Your application has been submitted and is pending review.');
        } else if (statusResult.status === 'under_review') {
          setStatusMessage('Your application is currently under review by the commission.');
        } else if (statusResult.status === 'approved') {
          setStatusMessage('✅ Congratulations! Your application has been approved.');
        } else if (statusResult.status === 'rejected') {
          setStatusMessage('❌ Your application was rejected. Please contact support for details.');
        } else if (statusResult.status === 'pending') {
          setStatusMessage('Additional information is required. Please check your email.');
        } else if (statusResult.status === 'draft') {
          setStatusMessage('✓ Please review your application and submit when ready.');
        }
        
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

  const onSubmit = async (data: DeclarationForm) => {
    if (!canEdit) {
      alert('You cannot submit because your application is already ' + applicationStatus);
      return;
    }
    
    // Close modal and submit
    setShowConfirmModal(false);
    
    try {
      const allData = {
        ...data,
        declaration_confirmed: data.declaration_confirmed ? 'yes' : 'no',
        submitted: true,
        submitted_at: new Date().toISOString(),
      };
      
      // Save declaration - this will also update status to 'submitted' on backend
      await api.saveDeclaration(allData);
      
      alert('✅ Application submitted successfully! You will receive a confirmation email.');
      navigate('/submission');
    } catch (error) {
      console.error('Error submitting application:', error);
      alert('Failed to submit application. Please try again.');
    }
  };

  const handleConfirmSubmit = () => {
    // Validate checkbox before showing modal
    const isConfirmed = watch('declaration_confirmed');
    if (!isConfirmed) {
      alert('Please confirm the declaration before submitting');
      return;
    }
    setShowConfirmModal(true);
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

  // If already submitted or not in draft, show status page
  if (applicationStatus !== 'draft') {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          {/* Status Icon */}
          {applicationStatus === 'submitted' && (
            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="w-10 h-10 text-blue-600" />
            </div>
          )}
          {applicationStatus === 'under_review' && (
            <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="w-10 h-10 text-yellow-600" />
            </div>
          )}
          {applicationStatus === 'approved' && (
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
          )}
          {applicationStatus === 'rejected' && (
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-10 h-10 text-red-600" />
            </div>
          )}

          <h2 className="text-2xl font-bold text-gray-800 mb-2">
            {applicationStatus === 'approved' ? 'Application Approved!' : 
             applicationStatus === 'rejected' ? 'Application Status' :
             'Application Submitted'}
          </h2>
          
          <p className="text-gray-600 mb-6">{statusMessage}</p>

          <div className="flex gap-4 justify-center">
            <button
              onClick={() => navigate('/submission')}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
            >
              View Submission
            </button>
            
            {applicationStatus === 'rejected' && (
              <button
                onClick={() => navigate('/contact-support')}
                className="px-6 py-2 border border-purple-600 text-purple-600 rounded-lg hover:bg-purple-50"
              >
                Contact Support
              </button>
            )}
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

        {/* Status Banner - Only for draft status */}
        {statusMessage && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-800">{statusMessage}</p>
          </div>
        )}

        {/* Ready to Submit Banner - Only when draft */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="font-semibold text-green-800">Ready to Submit</h3>
            <p className="text-sm text-green-700">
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
                disabled={!canEdit}
              />
              <Input 
                label="Date" 
                name="applicant_date"
                register={register}
                error={errors.applicant_date}
                type="date"
                required
                disabled={!canEdit}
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
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="yes" {...register('auditor_required')} disabled={!canEdit} />
                    <span>Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${!canEdit ? 'opacity-50' : ''}`}>
                    <input type="radio" value="no" {...register('auditor_required')} disabled={!canEdit} />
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
                    disabled={!canEdit}
                  />
                  <Input 
                    label="Date" 
                    name="auditor_date"
                    register={register}
                    error={errors.auditor_date}
                    type="date"
                    disabled={!canEdit}
                  />
                  <Input 
                    label="Identification Number" 
                    name="auditor_identification_number"
                    register={register}
                    error={errors.auditor_identification_number}
                    placeholder="e.g., ICAG-12345"
                    disabled={!canEdit}
                  />
                  <Textarea 
                    label="Signature" 
                    name="auditor_signature"
                    register={register}
                    error={errors.auditor_signature}
                    placeholder="Electronic signature or name of signatory"
                    rows={1}
                    disabled={!canEdit}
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
                disabled={!canEdit}
                className="w-5 h-5 mt-0.5 text-purple-600 rounded border-gray-300 focus:ring-purple-500 disabled:opacity-50"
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
              type="button"
              onClick={handleConfirmSubmit}
              disabled={isSubmitting || !canEdit} 
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              {isSubmitting ? 'Submitting...' : 'Submit Application →'}
            </button>
          </div>
        </form>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-yellow-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-800">Confirm Submission</h2>
              </div>
              
              <p className="text-gray-600 mb-4">
                Are you sure you want to submit your application?
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
                <p className="text-sm text-red-700">
                  ⚠️ Once submitted, you cannot make any further changes. 
                  Please review all sections carefully before confirming.
                </p>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Review Application
                </button>
                <button
                  onClick={handleSubmit(onSubmit)}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Confirm Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Declaration;
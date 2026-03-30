import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Download, Printer, Home, LogOut } from 'lucide-react';
import { api, removeAuthToken } from '../services/api';

const Submission: React.FC = () => {
  const navigate = useNavigate();
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [submittedData, setSubmittedData] = useState<any>(null);
  const [applicationStatus, setApplicationStatus] = useState<string>('submitted');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadAllData = async () => {
      try {
        // Fetch all data from API
        const [
          personalDetails,
          contactInfo,
          education,
          employment,
          economicStatus,
          insuranceProfile,
          complianceGovernance,
          policeReport,
          declaration,
          status
        ] = await Promise.all([
          api.getPersonalDetails(),
          api.getContactInfo(),
          api.getEducation(),
          api.getEmployment(),
          api.getEconomicStatus(),
          api.getInsuranceProfile(),
          api.getComplianceGovernance(),
          api.getPoliceReport(),
          api.getDeclaration(),
          api.getApplicationStatus()
        ]);

        const allData = {
          submittedAt: new Date().toISOString(),
          personalDetails: personalDetails.data || null,
          contactInfo: contactInfo.data || null,
          education: education.data || null,
          employment: employment.data || null,
          economicStatus: economicStatus.data || null,
          insuranceProfile: insuranceProfile.data || null,
          complianceGovernance: complianceGovernance.data || null,
          policeReport: policeReport.data || null,
          declaration: declaration.data || null,
        };

        setSubmittedData(allData);
        setApplicationStatus(status?.status || 'submitted');
        
        // Generate reference number based on user ID and timestamp
        const user = await api.getMe();
        const refNum = `NIC-${user?.user?.id || 'APP'}-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}`;
        setReferenceNumber(refNum);
        
      } catch (error) {
        console.error('Error loading submission data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadAllData();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!submittedData) return;
    
    const dataStr = JSON.stringify(submittedData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `NIC_Application_${referenceNumber}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const handleLogout = () => {
    removeAuthToken();
    navigate('/login');
  };

  const handleReturnHome = () => {
    navigate('/');
  };

  // Status badge styling
  const getStatusBadge = () => {
    switch (applicationStatus) {
      case 'submitted':
        return { color: 'bg-green-500', text: 'Submitted', icon: '✓' };
      case 'under_review':
        return { color: 'bg-yellow-500', text: 'Under Review', icon: '🔄' };
      case 'approved':
        return { color: 'bg-green-500', text: 'Approved', icon: '✅' };
      case 'rejected':
        return { color: 'bg-red-500', text: 'Rejected', icon: '❌' };
      default:
        return { color: 'bg-green-500', text: 'Submitted', icon: '✓' };
    }
  };

  const status = getStatusBadge();

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <p className="text-gray-600">Loading your submission...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-8">
        {/* Success Icon */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center justify-center w-24 h-24 bg-green-100 rounded-full mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-green-700">Application Submitted Successfully!</h1>
          <p className="text-gray-600 mt-2">
            Thank you for completing your application. Your information has been received and is being processed.
          </p>
        </div>

        {/* Reference Number and Status Card */}
        <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-200">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm text-gray-500">Application Reference Number</p>
              <p className="text-xl font-bold text-purple-700 font-mono">{referenceNumber}</p>
            </div>
            <div className={`${status.color} text-white px-3 py-1.5 rounded-full text-sm flex items-center gap-1`}>
              <span>{status.icon}</span>
              <span>{status.text}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-4 justify-center mb-8">
          <button
            onClick={handlePrint}
            className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-2 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Summary
          </button>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Application
          </button>
          <button
            onClick={handleReturnHome}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            Return to Home
          </button>
          <button
            onClick={handleLogout}
            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>

        {/* Submission Details */}
        <div className="border-t pt-6 text-center">
          <p className="text-xs text-gray-500">
            Submitted on: {new Date().toLocaleString()}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Please save your reference number for future reference
          </p>
        </div>
      </div>
    </div>
  );
};

export default Submission;
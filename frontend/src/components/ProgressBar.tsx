import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle, ChevronRight } from 'lucide-react';
import { api } from '../services/api';

interface Step {
  name: string;
  path: string;
  number: number;
}

const steps: Step[] = [
  { name: 'Personal', path: '/personal-details', number: 1 },
  { name: 'Contact', path: '/contact-info', number: 2 },
  { name: 'Education', path: '/education', number: 3 },
  { name: 'Employment', path: '/employment', number: 4 },
  { name: 'Economic', path: '/economic-status', number: 5 },
  { name: 'Insurance', path: '/insurance-profile', number: 6 },
  { name: 'Compliance', path: '/compliance-governance', number: 7 },
  { name: 'Police', path: '/police-report', number: 8 },
  { name: 'Declaration', path: '/declaration', number: 9 },
];

const ProgressBar: React.FC = () => {
  const location = useLocation();
  const [completedPages, setCompletedPages] = useState<Set<string>>(new Set());
  const [currentStep, setCurrentStep] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Get current user ID
  useEffect(() => {
    const getUser = async () => {
      try {
        const result = await api.getMe();
        if (result.user) {
          setCurrentUserId(result.user.id.toString());
        }
      } catch (error) {
        console.error('Error getting user:', error);
      }
    };
    getUser();
  }, []);

  // Check which pages are completed for THIS user
  useEffect(() => {
    const checkCompleted = async () => {
      if (!currentUserId) return;
      
      const completed = new Set<string>();
      
      const pagesToCheck = [
        { path: '/personal-details', apiCall: api.getPersonalDetails, key: 'personalDetails' },
        { path: '/contact-info', apiCall: api.getContactInfo, key: 'contactInfo' },
        { path: '/education', apiCall: api.getEducation, key: 'education' },
        { path: '/employment', apiCall: api.getEmployment, key: 'employment' },
        { path: '/economic-status', apiCall: api.getEconomicStatus, key: 'economicStatus' },
        { path: '/insurance-profile', apiCall: api.getInsuranceProfile, key: 'insuranceProfile' },
        { path: '/compliance-governance', apiCall: api.getComplianceGovernance, key: 'complianceGovernance' },
        { path: '/police-report', apiCall: api.getPoliceReport, key: 'policeReport' },
        { path: '/declaration', apiCall: api.getDeclaration, key: 'declaration' },
      ];
      
      for (const page of pagesToCheck) {
        try {
          const result = await page.apiCall();
          if (result.data && Object.keys(result.data).length > 0) {
            const hasData = Object.values(result.data).some(value => 
              value !== null && value !== undefined && value !== '' && 
              !(Array.isArray(value) && value.length === 0)
            );
            if (hasData) {
              completed.add(page.path);
            }
          }
        } catch (error) {
          console.error(`Error checking ${page.key}:`, error);
        }
      }
      
      setCompletedPages(completed);
    };
    
    checkCompleted();
  }, [currentUserId, location.pathname]);

  // Find current step index
  useEffect(() => {
    const currentIndex = steps.findIndex(step => step.path === location.pathname);
    setCurrentStep(currentIndex >= 0 ? currentIndex : 0);
  }, [location.pathname]);

  const isStepCompleted = (step: Step): boolean => {
    return completedPages.has(step.path);
  };

  const completedCount = completedPages.size;
  const progress = (completedCount / 9) * 100;

  return (
    <div className="fixed top-16 left-0 right-0 z-40 bg-white border-b border-gray-200 shadow-sm">
      {/* Desktop Steps */}
      <div className="hidden md:block px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          {steps.map((step, index) => {
            const isCompleted = isStepCompleted(step);
            const isActive = currentStep === index;
            
            return (
              <React.Fragment key={step.path}>
                {/* Step Item */}
                <div className="flex items-center">
                  <div className="flex flex-col items-center">
                    {/* Circle Icon */}
                    <div
                      className={`
                        w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300
                        ${isCompleted 
                          ? 'bg-green-500 text-white' 
                          : isActive 
                            ? 'bg-purple-600 text-white ring-4 ring-purple-100' 
                            : 'bg-gray-200 text-gray-500'
                        }
                      `}
                    >
                      {isCompleted ? (
                        <CheckCircle className="w-5 h-5" />
                      ) : (
                        <span className="text-sm font-medium">{step.number}</span>
                      )}
                    </div>
                    {/* Step Name */}
                    <span
                      className={`
                        text-xs mt-2 font-medium transition-colors duration-200
                        ${isActive 
                          ? 'text-purple-700' 
                          : isCompleted 
                            ? 'text-green-600' 
                            : 'text-gray-500'
                        }
                      `}
                    >
                      {step.name}
                    </span>
                  </div>
                </div>
                
                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className="flex-1 mx-2">
                    <div
                      className={`
                        h-0.5 rounded-full transition-all duration-300
                        ${index < currentStep || isStepCompleted(step) 
                          ? 'bg-green-500' 
                          : 'bg-gray-200'
                        }
                      `}
                      style={{ width: '100%' }}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
      
      {/* Mobile View - Simple Progress Bar */}
      <div className="md:hidden px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">
            Application Progress
          </span>
          <span className="text-sm font-semibold text-purple-600">
            {completedCount}/9 Complete
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-purple-600 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between mt-2 text-xs text-gray-500">
          <span>Start</span>
          <span>{Math.round(progress)}%</span>
          <span>Complete</span>
        </div>
      </div>
      
      {/* Current Section Indicator - WITH PURPLE BACKGROUND */}
      <div className="bg-purple-50 px-6 py-2 border-t border-purple-100">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-purple-600 font-medium">Current Section:</span>
            <span className="text-gray-700 font-medium">{steps[currentStep]?.name || 'Personal'} Details</span>
            <ChevronRight className="w-4 h-4 text-purple-400" />
            <span className="text-gray-500">Step {currentStep + 1} of 9</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgressBar;
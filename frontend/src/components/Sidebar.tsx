import React, { useState, useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import {
  UserCircle,
  MapPin,
  GraduationCap,
  Briefcase,
   Scale,
  Building2,
  Shield,
  DollarSign,
  CheckSquare,
  CheckCircle,
  Circle,
  Clock,
  AlertCircle,
  XCircle,
  Send
} from 'lucide-react';
import { api } from '../services/api';

interface SidebarProps {
  isOpen: boolean;
  currentPath: string;
}

interface NavItem {
  path: string;
  name: string;
  icon: React.ElementType;
  section: number;
}

const navItems: NavItem[] = [
  { path: '/personal-details', name: 'Personal Details', icon: UserCircle, section: 1 },
  { path: '/contact-info', name: 'Contact Information', icon: MapPin, section: 2 },
  { path: '/education', name: 'Education', icon: GraduationCap, section: 3 },
  { path: '/employment', name: 'Employment', icon: Briefcase, section: 4 },
  { path: '/economic-status', name: 'Economic Status', icon: DollarSign, section: 5 },
  { path: '/insurance-profile', name: 'Insurance Profile', icon: Building2, section: 6 },
  { path: '/compliance-governance', name: 'Compliance & Governance', icon:  Scale, section: 7 },
  { path: '/police-report', name: 'Police Report', icon: Shield, section: 8 },
  { path: '/declaration', name: 'Declaration', icon: CheckSquare, section: 9 },
];

const Sidebar: React.FC<SidebarProps> = ({ isOpen, currentPath }) => {
  const [completedPages, setCompletedPages] = useState<Set<string>>(new Set());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const activeItemRef = useRef<HTMLAnchorElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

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

  // Check which pages have been completed for THIS user
  useEffect(() => {
    const checkCompletedPages = async () => {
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
    
    checkCompletedPages();
  }, [currentUserId, currentPath]);

  // Fetch application status
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const result = await api.getApplicationStatus();
        if (result) {
          setApplicationStatus(result.status);
          setStatusMessage(result.message || '');
        }
      } catch (error) {
        console.error('Error fetching status:', error);
      }
    };
    fetchStatus();
  }, []);

  // Auto-scroll to active item when it changes
  useEffect(() => {
    if (activeItemRef.current && sidebarRef.current) {
      setTimeout(() => {
        activeItemRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 100);
    }
  }, [currentPath]);

  const isPageCompleted = (path: string) => {
    return completedPages.has(path);
  };

  const getCompletedCount = () => {
    return completedPages.size;
  };

  const getStatusBadge = () => {
    switch (applicationStatus) {
      case 'submitted':
        return { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle, label: 'Submitted' };
      case 'under_review':
        return { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Under Review' };
      case 'approved':
        return { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Approved' };
      case 'rejected':
        return { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: 'Rejected' };
      case 'pending':
        return { bg: 'bg-orange-100', text: 'text-orange-800', icon: AlertCircle, label: 'Pending' };
      case 'ready':
        return { bg: 'bg-purple-100', text: 'text-purple-800', icon: Send, label: 'Ready to Submit' };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-800', icon: Clock, label: 'In Progress' };
    }
  };

  const status = getStatusBadge();
  const StatusIcon = status.icon;

  if (!isOpen) return null;

  return (
    <aside 
      ref={sidebarRef} 
      className="fixed left-0 top-[12rem] bottom-0 w-64 bg-white shadow-lg z-20 flex flex-col border-r border-gray-200"
    >
      <div className="flex-1 overflow-y-auto">
        <nav className="p-4">
          {/* Navigation Items */}
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPath === item.path;
              const isCompleted = isPageCompleted(item.path);
              
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  ref={isActive ? activeItemRef : null}
                  className={`
                    flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors group
                    ${isActive 
                      ? 'bg-purple-50 text-purple-700 border-r-4 border-purple-700' 
                      : 'text-gray-600 hover:bg-gray-50'
                    }
                  `}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-purple-700' : 'text-gray-500'}`} />
                  <span className="text-sm font-medium flex-1">{item.name}</span>
                  
                  {/* Completion Status Icon */}
                  {isCompleted ? (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  ) : (
                    <Circle className="w-4 h-4 text-gray-300" />
                  )}
                  
                  {/* Section Number */}
                  <span className={`text-xs ${isActive ? 'text-purple-600' : 'text-gray-400'}`}>
                    {item.section}/9
                  </span>
                </NavLink>
              );
            })}
          </div>

          {/* Divider */}
          <div className="border-t my-4"></div>

          {/* Application Status Section */}
          <div className="mt-2 px-2">
            <div className="mb-2">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Application Status</p>
            </div>
            <div className={`p-3 rounded-lg ${status.bg}`}>
              <div className="flex items-center gap-2">
                <StatusIcon className={`w-4 h-4 ${status.text}`} />
                <span className={`text-sm font-medium ${status.text}`}>{status.label}</span>
              </div>
              {statusMessage && (
                <p className="text-xs text-gray-600 mt-1">{statusMessage}</p>
              )}
              {applicationStatus === 'draft' && getCompletedCount() > 0 && (
                <p className="text-xs text-gray-600 mt-1">{getCompletedCount()}/9 sections completed</p>
              )}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default Sidebar;
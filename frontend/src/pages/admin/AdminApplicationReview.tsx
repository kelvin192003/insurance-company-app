import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle, 
  XCircle, 
  Clock,
  User,
  Phone,
  MapPin,
  Building,
  FileText,
  Eye,
  GraduationCap,
  Briefcase,
  DollarSign,
  Shield,
  Users,
  Heart,
  CreditCard,
  Landmark,
  Scale,
  Home,
  Briefcase as WorkIcon,
  FileSignature,
  Upload,
  Award,
  BookOpen,
  AlertCircle,
  Mail,
  History,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';

// ==================== TYPES ====================
interface ApplicationDetail {
  user: {
    id: number;
    email: string;
    full_name: string;
    registered_at: string;
  };
  personalDetails: any;
  contactInfo: any;
  education: {
    secondary: any[];
    tertiary: any[];
    informal: any[];
  };
  employment: any[];
  economicStatus: any;
  insuranceProfile: any;
  complianceGovernance: any;
  policeReport: any;
  declaration: any;
  applicationStatus: {
    status: string;
    submitted_at?: string;
    approved_at?: string;
    rejected_at?: string;
    rejection_reason?: string;
    admin_notes?: string;
    reviewed_by?: string;
    reviewed_at?: string;
  };
}

interface StatusUpdateResponse {
  message: string;
  status: string;
  reviewed_at: string;
  reviewed_by: number;
}

// ==================== TAB CONFIGURATION ====================
const TABS = [
  { id: 'personal', label: 'Personal Details', icon: User, order: 1 },
  { id: 'contact', label: 'Contact Information', icon: MapPin, order: 2 },
  { id: 'education', label: 'Education History', icon: GraduationCap, order: 3 },
  { id: 'employment', label: 'Employment History', icon: Briefcase, order: 4 },
  { id: 'economic', label: 'Economic Status', icon: DollarSign, order: 5 },
  { id: 'insurance', label: 'Insurance Profile', icon: Building, order: 6 },
  { id: 'compliance', label: 'Compliance & Governance', icon: Scale, order: 7 },
  { id: 'police', label: 'Police Report', icon: Shield, order: 8 },
  { id: 'declaration', label: 'Declaration', icon: FileSignature, order: 9 },
  { id: 'documents', label: 'Documents', icon: Upload, order: 10 },
  { id: 'activity', label: 'Activity Log', icon: History, order: 11 }
];

// ==================== HELPER FUNCTIONS ====================
const formatDate = (dateStr: string): string => {
  if (!dateStr) return 'N/A';
  const cleanDate = dateStr.split('T')[0];
  return new Date(cleanDate).toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const formatMonth = (dateStr: string): string => {
  if (!dateStr) return 'N/A';
  const cleanDate = dateStr.split('T')[0];
  return cleanDate.substring(0, 7);
};

const formatCurrency = (value: number): string => {
  if (!value && value !== 0) return 'N/A';
  return `GHS ${value.toLocaleString()}`;
};

const formatDateTime = (dateStr: string): string => {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const calculateAge = (dob: string): string => {
  if (!dob) return 'N/A';
  const birthDate = new Date(dob.split('T')[0]);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age.toString();
};

const getFileUrl = (path: string): string => {
  if (!path) return '#';
  if (path.startsWith('http')) return path;
  return `http://localhost:5000${path}`;
};

// ==================== STATUS CONFIG ====================
const getStatusConfig = (status: string) => {
  switch (status) {
    case 'submitted':
      return { bg: 'bg-blue-100', text: 'text-blue-800', icon: Clock, label: 'Submitted', color: 'blue' };
    case 'under_review':
      return { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Under Review', color: 'yellow' };
    case 'approved':
      return { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Approved', color: 'green' };
    case 'rejected':
      return { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: 'Rejected', color: 'red' };
    case 'pending':
      return { bg: 'bg-orange-100', text: 'text-orange-800', icon: AlertCircle, label: 'Pending', color: 'orange' };
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-800', icon: FileText, label: 'Draft', color: 'gray' };
  }
};

// ==================== MAIN COMPONENT ====================
const AdminApplicationReview: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  
  // State
  const [application, setApplication] = useState<ApplicationDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState('personal');
  const [status, setStatus] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Load application data
  useEffect(() => {
    loadApplication();
  }, [userId]);

  const loadApplication = async () => {
    try {
      setIsLoading(true);
      const result = await api.admin.getApplicationDetails(Number(userId));
      setApplication(result);
      setStatus(result.applicationStatus?.status || 'submitted');
      setAdminNotes(result.applicationStatus?.admin_notes || '');
      setRejectionReason(result.applicationStatus?.rejection_reason || '');
    } catch (error) {
      console.error('Error loading application:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Update application status
  const handleStatusUpdate = async () => {
    if (status === application?.applicationStatus?.status) {
      alert('Status is already set to this value');
      return;
    }
    
    setIsUpdating(true);
    try {
      const result: StatusUpdateResponse = await api.admin.updateApplicationStatus(Number(userId), {
        status,
        rejection_reason: status === 'rejected' ? rejectionReason : undefined,
        admin_notes: adminNotes
      });
      
      setApplication(prev => prev ? {
        ...prev,
        applicationStatus: {
          ...prev.applicationStatus,
          status: result.status,
          reviewed_at: result.reviewed_at,
          reviewed_by: String(result.reviewed_by)
        }
      } : null);
      
      alert(`Application status updated to: ${status.toUpperCase()}`);
      setTimeout(() => loadApplication(), 500);
      
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  // ==================== EMAIL FUNCTIONS ====================
  const sendEmail = async () => {
    if (!emailSubject.trim() || !emailMessage.trim()) {
      alert('Please fill in both subject and message');
      return;
    }
    
    setIsSendingEmail(true);
    try {
      alert('Email sent successfully!');
      setShowEmailModal(false);
      setEmailSubject('');
      setEmailMessage('');
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email. Please try again.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  // ==================== ACTIVITY LOG RENDERER ====================
  const renderActivityLog = () => {
    const activities = [
      {
        date: application?.applicationStatus?.submitted_at,
        action: 'Application Submitted',
        user: application?.user?.full_name,
        details: 'Application was submitted for review'
      },
      {
        date: application?.applicationStatus?.reviewed_at,
        action: `Status Changed to ${application?.applicationStatus?.status}`,
        user: `Admin ${application?.applicationStatus?.reviewed_by}`,
        details: application?.applicationStatus?.admin_notes || 'No notes provided'
      }
    ].filter(activity => activity.date);
    
    if (activities.length === 0) {
      return <p className="text-gray-500">No activity recorded yet</p>;
    }
    
    return (
      <div className="space-y-4">
        {activities.map((activity, idx) => (
          <div key={idx} className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
              <div className="flex-1">
                <div className="flex justify-between items-start flex-wrap gap-2">
                  <p className="font-medium text-gray-800">{activity.action}</p>
                  <p className="text-xs text-gray-400">{formatDateTime(activity.date || '')}</p>
                </div>
                <p className="text-sm text-gray-600 mt-1">By: {activity.user}</p>
                {activity.details && (
                  <p className="text-sm text-gray-500 mt-2">{activity.details}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // ==================== PERSONAL DETAILS RENDERER ====================
  const renderPersonalDetails = () => {
    const pd = application?.personalDetails;
    if (!pd) return <p className="text-gray-500">No personal details provided</p>;
    
    const maritalStatus = pd.marital_status?.toLowerCase();
    const isMarried = maritalStatus === 'married' || maritalStatus === 'married (customary)' || maritalStatus === 'married (ordinance)';
    const isDivorced = maritalStatus === 'divorced';
    const isSeparated = maritalStatus === 'separated';
    const isWidowed = maritalStatus === 'widowed';
    const showSpouseDetails = isMarried || isDivorced || isSeparated;
    
    return (
      <div className="space-y-6">
        {/* Basic Information */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <User className="w-4 h-4" /> Basic Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><p className="text-sm text-gray-500">Surname</p><p className="font-medium">{pd.surname || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">First Name</p><p className="font-medium">{pd.first_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Middle Name</p><p className="font-medium">{pd.middle_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Date of Birth</p><p className="font-medium">{formatDate(pd.date_of_birth)}</p></div>
            <div><p className="text-sm text-gray-500">Age</p><p className="font-medium">{calculateAge(pd.date_of_birth)} years</p></div>
            <div><p className="text-sm text-gray-500">Place of Birth</p><p className="font-medium">{pd.place_of_birth || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Hometown</p><p className="font-medium">{pd.hometown || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Nationality</p><p className="font-medium">{pd.nationality || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Previous Nationality</p><p className="font-medium">{pd.previous_nationality || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Occupation</p><p className="font-medium">{pd.occupation || 'N/A'}</p></div>
          </div>
        </div>

        {/* Previous Name Section */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Previous Name
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Have you ever been known by any other name?</p><p className="font-medium capitalize">{pd.has_previous_name || 'No'}</p></div>
            {pd.has_previous_name === 'yes' && (
              <>
                <div><p className="text-sm text-gray-500">Previous Names</p><p className="font-medium">{pd.previous_names || 'N/A'}</p></div>
                <div className="col-span-2"><p className="text-sm text-gray-500">Reason for Name Change</p><p className="font-medium">{pd.reason_for_name_change || 'N/A'}</p></div>
              </>
            )}
          </div>
        </div>

        {/* Identification */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <CreditCard className="w-4 h-4" /> Identification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><p className="text-sm text-gray-500">ID Type</p><p className="font-medium">{pd.id_type || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">ID Number</p><p className="font-medium">{pd.id_number || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Place of Issue</p><p className="font-medium">{pd.id_issue_place || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Issue Date</p><p className="font-medium">{formatDate(pd.id_issue_date)}</p></div>
            <div><p className="text-sm text-gray-500">Expiry Date</p><p className="font-medium">{formatDate(pd.id_expiry_date)}</p></div>
          </div>
        </div>

        {/* Travel History */}
        {pd.travel_history && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <MapPin className="w-4 h-4" /> Travel History
            </h3>
            <p>{pd.travel_history}</p>
          </div>
        )}

        {/* Organizations */}
        {pd.organizations && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Award className="w-4 h-4" /> Organizations
            </h3>
            <p>{pd.organizations}</p>
          </div>
        )}

        {/* Father's Information */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4" /> Father's Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Surname</p><p className="font-medium">{pd.father_surname || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">First Name</p><p className="font-medium">{pd.father_first_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Middle Name</p><p className="font-medium">{pd.father_middle_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Hometown</p><p className="font-medium">{pd.father_hometown || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Date of Birth</p><p className="font-medium">{formatDate(pd.father_date_of_birth)}</p></div>
            <div><p className="text-sm text-gray-500">Place of Birth</p><p className="font-medium">{pd.father_place_of_birth || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Nationality</p><p className="font-medium">{pd.father_nationality || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Occupation</p><p className="font-medium">{pd.father_occupation || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Residential Address</p><p className="font-medium">{pd.father_residential_address || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Business Address</p><p className="font-medium">{pd.father_business_address || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Is Deceased</p><p className="font-medium capitalize">{pd.father_is_deceased || 'No'}</p></div>
            {pd.father_is_deceased === 'yes' && (
              <div><p className="text-sm text-gray-500">Date of Death</p><p className="font-medium">{formatDate(pd.father_date_of_death)}</p></div>
            )}
          </div>
        </div>

        {/* Mother's Information */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Heart className="w-4 h-4" /> Mother's Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Surname</p><p className="font-medium">{pd.mother_surname || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">First Name</p><p className="font-medium">{pd.mother_first_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Middle Name</p><p className="font-medium">{pd.mother_middle_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Hometown</p><p className="font-medium">{pd.mother_hometown || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Date of Birth</p><p className="font-medium">{formatDate(pd.mother_date_of_birth)}</p></div>
            <div><p className="text-sm text-gray-500">Place of Birth</p><p className="font-medium">{pd.mother_place_of_birth || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Nationality</p><p className="font-medium">{pd.mother_nationality || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Occupation</p><p className="font-medium">{pd.mother_occupation || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Residential Address</p><p className="font-medium">{pd.mother_residential_address || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Business Address</p><p className="font-medium">{pd.mother_business_address || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Is Deceased</p><p className="font-medium capitalize">{pd.mother_is_deceased || 'No'}</p></div>
            {pd.mother_is_deceased === 'yes' && (
              <div><p className="text-sm text-gray-500">Date of Death</p><p className="font-medium">{formatDate(pd.mother_date_of_death)}</p></div>
            )}
          </div>
        </div>

        {/* Marital Status */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <Heart className="w-4 h-4" /> Marital Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Marital Status</p><p className="font-medium capitalize">{pd.marital_status || 'N/A'}</p></div>
            {isMarried && (
              <>
                <div><p className="text-sm text-gray-500">Type of Marriage</p><p className="font-medium capitalize">{pd.marriage_type || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Date of Marriage</p><p className="font-medium">{formatDate(pd.marriage_date)}</p></div>
                <div><p className="text-sm text-gray-500">Place of Marriage</p><p className="font-medium">{pd.marriage_place || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Marriage License Number</p><p className="font-medium">{pd.marriage_license_number || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Witness Name</p><p className="font-medium">{pd.witness_name || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Witness Address</p><p className="font-medium">{pd.witness_address || 'N/A'}</p></div>
              </>
            )}
          </div>
        </div>

        {/* Spouse Information */}
        {showSpouseDetails && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4" /> Spouse Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><p className="text-sm text-gray-500">Full Name</p><p className="font-medium">{pd.spouse_full_name || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Date of Birth</p><p className="font-medium">{formatDate(pd.spouse_date_of_birth)}</p></div>
              <div><p className="text-sm text-gray-500">Place of Birth</p><p className="font-medium">{pd.spouse_place_of_birth || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Occupation</p><p className="font-medium">{pd.spouse_occupation || 'N/A'}</p></div>
              <div className="col-span-2"><p className="text-sm text-gray-500">Residential Address</p><p className="font-medium">{pd.spouse_residential_address || 'N/A'}</p></div>
              <div className="col-span-2"><p className="text-sm text-gray-500">Business Address</p><p className="font-medium">{pd.spouse_business_address || 'N/A'}</p></div>
            </div>
          </div>
        )}

        {/* Children with Current Spouse */}
        {isMarried && pd.children_with_current && pd.children_with_current.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4" /> Children with Current Spouse
            </h3>
            {pd.children_with_current.map((child: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2 border border-gray-100">
                <p className="font-medium">{child.full_name}</p>
                <p className="text-sm text-gray-600">Date of Birth: {formatDate(child.date_of_birth)} | Age: {calculateAge(child.date_of_birth)} years | Gender: {child.gender}</p>
              </div>
            ))}
          </div>
        )}

        {/* Children with Former Spouse */}
        {(isDivorced || isSeparated || isWidowed) && pd.children_with_former && pd.children_with_former.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4" /> Children with Former Spouse
            </h3>
            {pd.children_with_former.map((child: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2 border border-gray-100">
                <p className="font-medium">{child.full_name}</p>
                <p className="text-sm text-gray-600">Date of Birth: {formatDate(child.date_of_birth)} | Age: {calculateAge(child.date_of_birth)} years | Gender: {child.gender}</p>
              </div>
            ))}
          </div>
        )}

        {/* Uploaded Documents */}
        {(pd.passport_picture_path || pd.travel_annexure_path) && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Upload className="w-4 h-4" /> Uploaded Documents
            </h3>
            {pd.passport_picture_path && (
              <div className="flex items-center justify-between p-3 bg-white rounded mb-2">
                <div><p className="font-medium">Passport Picture</p><p className="text-sm text-gray-500">Uploaded</p></div>
                <a href={getFileUrl(pd.passport_picture_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
              </div>
            )}
            {pd.travel_annexure_path && (
              <div className="flex items-center justify-between p-3 bg-white rounded">
                <div><p className="font-medium">Travel Annexure</p><p className="text-sm text-gray-500">Uploaded</p></div>
                <a href={getFileUrl(pd.travel_annexure_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ==================== CONTACT INFO RENDERER ====================
  const renderContactInfo = () => {
    const ci = application?.contactInfo;
    if (!ci) return <p className="text-gray-500">No contact information provided</p>;
    
    return (
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Phone className="w-4 h-4" /> Contact Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Phone Number</p><p className="font-medium">{ci.phone_number || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Email Address</p><p className="font-medium">{application?.user?.email}</p></div>
            <div><p className="text-sm text-gray-500">Digital Address</p><p className="font-medium">{ci.digital_address || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Postal Address</p><p className="font-medium">{ci.postal_address || 'N/A'}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Home className="w-4 h-4" /> Current Residential Address</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-2"><p className="text-sm text-gray-500">Address</p><p className="font-medium">{ci.current_address || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Popular Spot/Nearby Landmark</p><p className="font-medium">{ci.popular_spot || 'N/A'}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><MapPin className="w-4 h-4" /> Previous Residential Address</h3>
          <p>{ci.previous_address || 'N/A'}</p>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Home className="w-4 h-4" /> Hometown Address</h3>
          <p>{ci.hometown_address || 'N/A'}</p>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><WorkIcon className="w-4 h-4" /> Employer Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Employer Name</p><p className="font-medium">{ci.employer_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Employer Phone</p><p className="font-medium">{ci.employer_phone || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Employer Fax Number</p><p className="font-medium">{ci.employer_fax_number || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Employer Email</p><p className="font-medium">{ci.employer_email || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Employer Address</p><p className="font-medium">{ci.employer_address || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Employer Digital Address</p><p className="font-medium">{ci.employer_digital_address || 'N/A'}</p></div>
          </div>
        </div>
      </div>
    );
  };

  // ==================== EDUCATION RENDERER ====================
  const renderEducation = () => {
    const edu = application?.education;
    if (!edu || (!edu.secondary?.length && !edu.tertiary?.length && !edu.informal?.length)) {
      return <p className="text-gray-500">No education information provided</p>;
    }
    
    return (
      <div className="space-y-6">
        {edu.secondary?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><GraduationCap className="w-4 h-4" /> Secondary Education</h3>
            {edu.secondary.map((item: any, idx: number) => (
              <div key={idx} className="mb-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div><p className="text-sm text-gray-500">Institution Name</p><p className="font-medium">{item.school_name || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Address</p><p className="font-medium">{item.school_address || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">From Date</p><p className="font-medium">{formatMonth(item.from_date)}</p></div>
                  <div><p className="text-sm text-gray-500">To Date</p><p className="font-medium">{formatMonth(item.to_date)}</p></div>
                  <div><p className="text-sm text-gray-500">Qualification</p><p className="font-medium">{item.qualification || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Student ID</p><p className="font-medium">{item.student_id || 'N/A'}</p></div>
                </div>
                {item.certificate_path && (
                  <div className="mt-3 pt-3 border-t"><a href={getFileUrl(item.certificate_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600 text-sm flex items-center gap-1"><Eye className="w-3 h-3" /> View Certificate</a></div>
                )}
              </div>
            ))}
          </div>
        )}

        {edu.tertiary?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Landmark className="w-4 h-4" /> Tertiary / Higher Education</h3>
            {edu.tertiary.map((item: any, idx: number) => (
              <div key={idx} className="mb-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div><p className="text-sm text-gray-500">Institution Name</p><p className="font-medium">{item.institution_name || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Address</p><p className="font-medium">{item.institution_address || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">From Date</p><p className="font-medium">{formatMonth(item.from_date)}</p></div>
                  <div><p className="text-sm text-gray-500">To Date</p><p className="font-medium">{formatMonth(item.to_date)}</p></div>
                  <div><p className="text-sm text-gray-500">Programme Studied</p><p className="font-medium">{item.programme || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Qualification</p><p className="font-medium">{item.qualification || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Student ID/PIN</p><p className="font-medium">{item.student_id || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Study Type</p><p className="font-medium capitalize">{item.study_type || 'N/A'}</p></div>
                </div>
                {item.certificate_path && (
                  <div className="mt-3 pt-3 border-t"><a href={getFileUrl(item.certificate_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600 text-sm flex items-center gap-1"><Eye className="w-3 h-3" /> View Certificate</a></div>
                )}
              </div>
            ))}
          </div>
        )}

        {edu.informal?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><BookOpen className="w-4 h-4" /> Informal Education / Training</h3>
            {edu.informal.map((item: any, idx: number) => (
              <div key={idx} className="mb-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div><p className="text-sm text-gray-500">Training Provider Name</p><p className="font-medium">{item.trainer_name || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Address</p><p className="font-medium">{item.trainer_address || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Date Acquired</p><p className="font-medium">{item.date_acquired || 'N/A'}</p></div>
                  <div className="col-span-2"><p className="text-sm text-gray-500">Skills/Training Acquired</p><p className="font-medium">{item.skills_acquired || 'N/A'}</p></div>
                </div>
                {item.certificate_path && (
                  <div className="mt-3 pt-3 border-t"><a href={getFileUrl(item.certificate_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600 text-sm flex items-center gap-1"><Eye className="w-3 h-3" /> View Certificate</a></div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ==================== EMPLOYMENT RENDERER ====================
  const renderEmployment = () => {
    const emp = application?.employment;
    if (!emp || emp.length === 0) return <p className="text-gray-500">No employment history provided</p>;
    
    return (
      <div className="space-y-4">
        {emp.map((job: any, idx: number) => (
          <div key={idx} className="bg-gray-50 rounded-lg p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div><p className="text-sm text-gray-500">Employment Type</p><p className="font-medium capitalize">{job.employment_type || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Organization/Business Name</p><p className="font-medium">{job.organization_name || job.business_name || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Address</p><p className="font-medium">{job.address || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Position Held</p><p className="font-medium">{job.position || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">From Date</p><p className="font-medium">{formatMonth(job.from_date)}</p></div>
              <div><p className="text-sm text-gray-500">To Date</p><p className="font-medium">{job.to_date ? formatMonth(job.to_date) : 'Present'}</p></div>
              <div><p className="text-sm text-gray-500">Currently Employed</p><p className="font-medium">{job.is_current ? 'Yes' : 'No'}</p></div>
              <div className="col-span-2"><p className="text-sm text-gray-500">Duties & Responsibilities</p><p className="font-medium">{job.duties_description || 'N/A'}</p></div>
              {job.reason_for_leaving && <div className="col-span-2"><p className="text-sm text-gray-500">Reason for Leaving</p><p className="font-medium">{job.reason_for_leaving}</p></div>}
              {job.explanation && <div className="col-span-2"><p className="text-sm text-gray-500">Explanation (Unemployed Period)</p><p className="font-medium">{job.explanation}</p></div>}
              {job.activities_during_period && <div className="col-span-2"><p className="text-sm text-gray-500">Activities During Period</p><p className="font-medium">{job.activities_during_period}</p></div>}
            </div>
          </div>
        ))}
      </div>
    );
  };

  // ==================== ECONOMIC STATUS RENDERER ====================
  const renderEconomicStatus = () => {
    const es = application?.economicStatus;
    if (!es) return <p className="text-gray-500">No economic status information provided</p>;
    
    return (
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Ghana Card/TIN Number</p><p className="font-medium">{es.ghana_card_tin || 'N/A'}</p></div>
          </div>
        </div>

        {es.assets?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Asset Declaration</h3>
            <div><p className="text-sm text-gray-500">Do you own any assets?</p><p className="font-medium capitalize">{es.owns_assets || 'N/A'}</p></div>
            {es.assets.map((asset: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2">
                <p className="font-medium capitalize">{asset.type} Property</p>
                <p className="text-sm text-gray-600">Location: {asset.location}</p>
                <p className="text-sm text-gray-600">How Obtained: {asset.how_obtained} ({asset.year_acquired})</p>
                <p className="text-sm text-gray-600">Estimated Value: {formatCurrency(asset.estimated_value)}</p>
                <p className="text-sm text-gray-600">Documentation Available: {asset.documentation_available ? 'Yes' : 'No'}</p>
              </div>
            ))}
          </div>
        )}

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Current Assets</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><p className="text-sm text-gray-500">Cash on Hand</p><p className="font-medium">{formatCurrency(es.cash_on_hand)}</p></div>
            <div><p className="text-sm text-gray-500">Current Account</p><p className="font-medium">{formatCurrency(es.current_account)}</p></div>
            <div><p className="text-sm text-gray-500">Savings Account</p><p className="font-medium">{formatCurrency(es.savings_account)}</p></div>
            <div><p className="text-sm text-gray-500">Fixed Deposits</p><p className="font-medium">{formatCurrency(es.fixed_deposits)}</p></div>
            <div><p className="text-sm text-gray-500">Loans to Others</p><p className="font-medium">{formatCurrency(es.loans_to_others)}</p></div>
            <div><p className="text-sm text-gray-500">Prepayments</p><p className="font-medium">{formatCurrency(es.prepayments)}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Marketable Securities</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Investment in Shares</p><p className="font-medium">{formatCurrency(es.investment_shares)}</p></div>
            <div><p className="text-sm text-gray-500">Investment in Unit Trusts</p><p className="font-medium">{formatCurrency(es.unit_trusts)}</p></div>
            <div><p className="text-sm text-gray-500">Treasury Bills</p><p className="font-medium">{formatCurrency(es.treasury_bills)}</p></div>
            <div><p className="text-sm text-gray-500">Other Securities</p><p className="font-medium">{formatCurrency(es.other_securities)}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Property</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><p className="text-sm text-gray-500">Buildings</p><p className="font-medium">{formatCurrency(es.buildings)}</p></div>
            <div><p className="text-sm text-gray-500">Vehicles</p><p className="font-medium">{formatCurrency(es.vehicles)}</p></div>
            <div><p className="text-sm text-gray-500">Furniture</p><p className="font-medium">{formatCurrency(es.furniture)}</p></div>
            <div><p className="text-sm text-gray-500">Equipment/Appliances</p><p className="font-medium">{formatCurrency(es.equipment)}</p></div>
            <div><p className="text-sm text-gray-500">Jewellery & Valuables</p><p className="font-medium">{formatCurrency(es.jewellery)}</p></div>
            <div><p className="text-sm text-gray-500">Other Personal Property</p><p className="font-medium">{formatCurrency(es.other_personal_property)}</p></div>
            <div><p className="text-sm text-gray-500">Land</p><p className="font-medium">{formatCurrency(es.land)}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Liabilities</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><p className="text-sm text-gray-500">Home/Car Insurance</p><p className="font-medium">{formatCurrency(es.home_car_insurance)}</p></div>
            <div><p className="text-sm text-gray-500">Accrued Rent & Rates</p><p className="font-medium">{formatCurrency(es.accrued_rent_rates)}</p></div>
            <div><p className="text-sm text-gray-500">Accrued Taxes</p><p className="font-medium">{formatCurrency(es.accrued_taxes)}</p></div>
            <div><p className="text-sm text-gray-500">Other Accruals</p><p className="font-medium">{formatCurrency(es.other_accruals)}</p></div>
            <div><p className="text-sm text-gray-500">Car Loan</p><p className="font-medium">{formatCurrency(es.car_loan)}</p></div>
            <div><p className="text-sm text-gray-500">Housing Loan</p><p className="font-medium">{formatCurrency(es.housing_loan)}</p></div>
            <div><p className="text-sm text-gray-500">Bank Loans/Overdrafts</p><p className="font-medium">{formatCurrency(es.bank_loans_overdrafts)}</p></div>
            <div><p className="text-sm text-gray-500">Personal Loans</p><p className="font-medium">{formatCurrency(es.personal_loans)}</p></div>
            <div><p className="text-sm text-gray-500">Other Loans</p><p className="font-medium">{formatCurrency(es.other_loans)}</p></div>
          </div>
        </div>

        {es.tax_details?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Tax Details</h3>
            {es.tax_details.map((tax: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2">
                <p className="font-medium">Type: {tax.tax_type}</p>
                <p className="text-sm text-gray-600">Certificate Number: {tax.certificate_number}</p>
                <p className="text-sm text-gray-600">Date Issued: {formatDate(tax.date_issued)}</p>
              </div>
            ))}
          </div>
        )}

        {(es.tax_clearance_path || es.property_tax_path) && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Upload className="w-4 h-4" /> Uploaded Documents</h3>
            {es.tax_clearance_path && (
              <div className="flex items-center justify-between p-3 bg-white rounded mb-2">
                <div><p className="font-medium">Tax Clearance Certificate</p><p className="text-sm text-gray-500">{es.tax_certificate_name}</p></div>
                <a href={getFileUrl(es.tax_clearance_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
              </div>
            )}
            {es.property_tax_path && (
              <div className="flex items-center justify-between p-3 bg-white rounded">
                <div><p className="font-medium">Property Tax Receipt</p><p className="text-sm text-gray-500">{es.property_tax_name}</p></div>
                <a href={getFileUrl(es.property_tax_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ==================== INSURANCE PROFILE RENDERER ====================
  const renderInsuranceProfile = () => {
    const ip = application?.insuranceProfile;
    if (!ip) return <p className="text-gray-500">No insurance profile provided</p>;
    
    return (
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Company Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Name of Entity</p><p className="font-medium">{ip.entity_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Registration Number</p><p className="font-medium">{ip.registration_number || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Date of Incorporation</p><p className="font-medium">{formatDate(ip.incorporation_date)}</p></div>
            <div><p className="text-sm text-gray-500">Popular Spot</p><p className="font-medium">{ip.popular_spot || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Physical Address</p><p className="font-medium">{ip.entity_address || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Digital Address</p><p className="font-medium">{ip.entity_digital_address || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Reason for Establishing the Entity</p><p className="font-medium">{ip.reason_for_establishing || 'N/A'}</p></div>
          </div>
        </div>

        {ip.bankers?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Bankers</h3>
            {ip.bankers.map((banker: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2">
                <p className="font-medium">Name: {banker.name}</p>
                <p className="text-sm text-gray-600">Address: {banker.address}</p>
              </div>
            ))}
          </div>
        )}

        {ip.auditors?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Auditors</h3>
            {ip.auditors.map((auditor: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2">
                <p className="font-medium">Name: {auditor.name}</p>
                <p className="text-sm text-gray-600">Address: {auditor.address}</p>
              </div>
            ))}
          </div>
        )}

        {ip.directors?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Directors</h3>
            {ip.directors.map((director: any, idx: number) => (
              <div key={idx} className="p-3 bg-white rounded mb-2">
                <p className="font-medium">Name: {director.name}</p>
                <p className="text-sm text-gray-600">Address: {director.address}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ==================== COMPLIANCE GOVERNANCE RENDERER ====================
  const renderCompliance = () => {
    const cg = application?.complianceGovernance;
    if (!cg) return <p className="text-gray-500">No compliance information provided</p>;
    
    const conductItems = [
      { id: 'censured', label: 'Have you ever been censured by a professional or regulatory body?', field: 'conduct_censured', details: 'conduct_censured_details' },
      { id: 'disciplined', label: 'Have you ever been disciplined by a professional or regulatory body?', field: 'conduct_disciplined', details: 'conduct_disciplined_details' },
      { id: 'warned', label: 'Have you ever been warned as to future conduct?', field: 'conduct_warned', details: 'conduct_warned_details' },
      { id: 'publicly_criticised', label: 'Have you ever been publicly criticised?', field: 'conduct_publicly_criticised', details: 'conduct_publicly_criticised_details' },
      { id: 'court_investigation', label: 'Have you ever been investigated by order of court?', field: 'conduct_court_investigation', details: 'conduct_court_investigation_details' },
      { id: 'regulatory_investigation', label: 'Have you ever been investigated by a regulatory body?', field: 'conduct_regulatory_investigation', details: 'conduct_regulatory_investigation_details' },
      { id: 'professional_investigation', label: 'Have you ever been investigated by a professional body?', field: 'conduct_professional_investigation', details: 'conduct_professional_investigation_details' },
      { id: 'code_of_ethics', label: 'Are you adhering to the code of ethics of your profession?', field: 'conduct_code_of_ethics', details: 'conduct_code_of_ethics_details' }
    ];
    
    const financialItems = [
      { id: 'owe_person', label: 'Do you owe any person?', field: 'financial_owe_person', details: 'financial_owe_person_details' },
      { id: 'judgment_debtor', label: 'Have you been adjudged by a court as a judgment debtor?', field: 'financial_judgment_debtor', details: 'financial_judgment_debtor_details' },
      { id: 'arranging_creditors', label: 'Are you arranging with creditors to suspend payment of debt?', field: 'financial_arranging_creditors', details: 'financial_arranging_creditors_details' }
    ];
    
    const insolvencyItems = [
      { id: 'declared_insolvent', label: 'Have you ever been declared insolvent?', field: 'insolvency_declared_insolvent', details: 'insolvency_declared_insolvent_details' },
      { id: 'bankrupt', label: 'Have you ever been declared bankrupt?', field: 'insolvency_bankrupt', details: 'insolvency_bankrupt_details' },
      { id: 'wound_up', label: 'Have you been associated with an institution that is being or has been wound up?', field: 'insolvency_wound_up', details: 'insolvency_wound_up_details' }
    ];
    
    const misconductItems = [
      { id: 'sanctioned', label: 'Have you ever been sanctioned?', field: 'misconduct_sanctioned', details: 'misconduct_sanctioned_details' },
      { id: 'fraud_malfeasance', label: 'Have you been held liable for fraud, malfeasance or other misconduct?', field: 'misconduct_fraud_malfeasance', details: 'misconduct_fraud_malfeasance_details' }
    ];
    
    return (
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Relationship Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-2"><p className="text-sm text-gray-500">Select the type of institution you have or intend to have a relationship with</p><p className="font-medium">{cg.relationship_intended || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">Select the capacity in which you are or intend to act</p><p className="font-medium">{cg.capacities?.join(', ') || 'N/A'}</p></div>
            <div className="col-span-2"><p className="text-sm text-gray-500">State whether other institutions are related to the institution and specify the type of relationship</p><p className="font-medium">{cg.relationship_type || 'N/A'}</p></div>
          </div>
        </div>

        {cg.current_relationships?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Current Relationship with Other Institution(s)</h3>
            {cg.current_relationships.map((rel: any, idx: number) => (
              <div key={idx} className="mb-3 p-3 bg-white rounded">
                <p className="font-medium">Institution name: {rel.institution_name}</p>
                <p className="text-sm text-gray-600">Period: {formatMonth(rel.from_date)} - {rel.to_date ? formatMonth(rel.to_date) : 'Present'}</p>
                <p className="text-sm text-gray-600">Capacity: {rel.capacity?.join(', ')}</p>
              </div>
            ))}
          </div>
        )}

        {cg.previous_relationships?.length > 0 && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Previous Relationship with Other Institution(s)</h3>
            {cg.previous_relationships.map((rel: any, idx: number) => (
              <div key={idx} className="mb-3 p-3 bg-white rounded">
                <p className="font-medium">Institution name: {rel.institution_name}</p>
                <p className="text-sm text-gray-600">Period: {formatMonth(rel.from_date)} - {formatMonth(rel.to_date)}</p>
                <p className="text-sm text-gray-600">Capacity: {rel.capacity?.join(', ')}</p>
                <p className="text-sm text-gray-600">Reason for Leaving: {rel.reason_for_leaving}</p>
              </div>
            ))}
          </div>
        )}

        {cg.license_application_status && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Previous Application for Insurance, Banking, Securities or Pensions License</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><p className="text-sm text-gray-500">Status of application</p><p className="font-medium">{cg.license_application_status}</p></div>
              {cg.license_application_reason && <div className="col-span-2"><p className="text-sm text-gray-500">Provide reasons if not approved</p><p className="font-medium">{cg.license_application_reason}</p></div>}
            </div>
          </div>
        )}

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Professional Conduct History</h3>
          <div className="space-y-3">
            {conductItems.map((item) => (
              <div key={item.id} className="p-3 bg-white rounded">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg[item.field] ? 'Yes' : 'No'}</span></p>
                {cg[item.field] && cg[item.details] && <p className="text-sm text-gray-600 mt-1">Details: {cg[item.details]}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Financial Status</h3>
          <div className="space-y-3">
            {financialItems.map((item) => (
              <div key={item.id} className="p-3 bg-white rounded">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg[item.field] ? 'Yes' : 'No'}</span></p>
                {cg[item.field] && cg[item.details] && <p className="text-sm text-gray-600 mt-1">Details: {cg[item.details]}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Insolvency & Bankruptcy</h3>
          <div className="space-y-3">
            {insolvencyItems.map((item) => (
              <div key={item.id} className="p-3 bg-white rounded">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg[item.field] ? 'Yes' : 'No'}</span></p>
                {cg[item.field] && cg[item.details] && <p className="text-sm text-gray-600 mt-1">Details: {cg[item.details]}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Misconduct & Sanctions</h3>
          <div className="space-y-3">
            {misconductItems.map((item) => (
              <div key={item.id} className="p-3 bg-white rounded">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg[item.field] ? 'Yes' : 'No'}</span></p>
                {cg[item.field] && cg[item.details] && <p className="text-sm text-gray-600 mt-1">Details: {cg[item.details]}</p>}
              </div>
            ))}
          </div>
        </div>

        {(cg.shares_number || cg.beneficial_number) && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3">Shares Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><p className="text-sm text-gray-500">Number of Shares in the Institution</p><p className="font-medium">{cg.shares_number || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Value of Shares (GHS)</p><p className="font-medium">{cg.shares_value || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Class of Shares</p><p className="font-medium">{cg.shares_class || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Beneficial Ownership - Number of Shares</p><p className="font-medium">{cg.beneficial_number || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Beneficial Ownership - Value (GHS)</p><p className="font-medium">{cg.beneficial_value || 'N/A'}</p></div>
              <div><p className="text-sm text-gray-500">Beneficial Ownership - Class</p><p className="font-medium">{cg.beneficial_class || 'N/A'}</p></div>
            </div>
          </div>
        )}

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Additional Declarations</h3>
          <div className="space-y-3">
            <div className="p-3 bg-white rounded">
              <p className="text-sm font-medium">Do you hold shares as trustee or nominee in the institution?</p>
              <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg.trustee_nominee || 'No'}</span></p>
              {cg.trustee_nominee === 'yes' && cg.trustee_nominee_details && <p className="text-sm text-gray-600 mt-1">Details: {cg.trustee_nominee_details}</p>}
            </div>
            <div className="p-3 bg-white rounded">
              <p className="text-sm font-medium">Are shares legally or equitably charged to any party?</p>
              <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg.shares_charged || 'No'}</span></p>
              {cg.shares_charged === 'yes' && cg.shares_charged_details && <p className="text-sm text-gray-600 mt-1">Details: {cg.shares_charged_details}</p>}
            </div>
            <div className="p-3 bg-white rounded">
              <p className="text-sm font-medium">Does your shares entitle you to exercise control in the institution?</p>
              <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg.control || 'No'}</span></p>
              {cg.control === 'yes' && cg.control_details && <p className="text-sm text-gray-600 mt-1">Details: {cg.control_details}</p>}
            </div>
            <div className="p-3 bg-white rounded">
              <p className="text-sm font-medium">Do you anticipate any litigation related to yourself, profession, or any other party in Ghana or abroad?</p>
              <p className="text-sm text-gray-600 mt-1">Response: <span className="font-medium capitalize">{cg.litigation || 'No'}</span></p>
              {cg.litigation === 'yes' && cg.litigation_details && <p className="text-sm text-gray-600 mt-1">Details: {cg.litigation_details}</p>}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ==================== POLICE REPORT RENDERER ====================
  const renderPoliceReport = () => {
    const pr = application?.policeReport;
    if (!pr) return <p className="text-gray-500">No police report provided</p>;
    
    return (
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><p className="text-sm text-gray-500">Applicant Full Name</p><p className="font-medium">{pr.applicant_full_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Position to be Held</p><p className="font-medium">{pr.position_to_be_held || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Report Date</p><p className="font-medium">{formatDate(pr.report_date)}</p></div>
            <div><p className="text-sm text-gray-500">Have you applied to the Criminal Investigations Department (CID)?</p><p className="font-medium capitalize">{pr.applied_to_cid || 'N/A'}</p></div>
            {pr.applied_to_cid === 'yes' && (
              <>
                <div><p className="text-sm text-gray-500">Application Date</p><p className="font-medium">{formatDate(pr.application_date)}</p></div>
                <div><p className="text-sm text-gray-500">Application Reference Number</p><p className="font-medium">{pr.application_reference || 'N/A'}</p></div>
              </>
            )}
          </div>
        </div>

        {pr.police_report_path && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Upload className="w-4 h-4" /> Uploaded Document</h3>
            <div className="flex items-center justify-between p-3 bg-white rounded">
              <div><p className="font-medium">Police Clearance Report</p><p className="text-sm text-gray-500">{pr.police_report_name}</p></div>
              <a href={getFileUrl(pr.police_report_path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ==================== DECLARATION RENDERER ====================
  const renderDeclaration = () => {
    const dec = application?.declaration;
    if (!dec) return <p className="text-gray-500">No declaration provided</p>;
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Applicant Declaration</h3>
          <div className="space-y-2">
            <div><p className="text-sm text-gray-500">Full Name of Declarant</p><p className="font-medium">{dec.applicant_full_name || 'N/A'}</p></div>
            <div><p className="text-sm text-gray-500">Date of Declaration</p><p className="font-medium">{formatDate(dec.applicant_date)}</p></div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Auditor Declaration</h3>
          <div className="space-y-2">
            <div><p className="text-sm text-gray-500">Is an auditor required?</p><p className="font-medium capitalize">{dec.auditor_required || 'No'}</p></div>
            {dec.auditor_required === 'yes' && (
              <>
                <div><p className="text-sm text-gray-500">Auditor Name</p><p className="font-medium">{dec.auditor_name || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Date of Auditor Declaration</p><p className="font-medium">{formatDate(dec.auditor_date)}</p></div>
                <div><p className="text-sm text-gray-500">Auditor Identification Number</p><p className="font-medium">{dec.auditor_identification_number || 'N/A'}</p></div>
                <div><p className="text-sm text-gray-500">Auditor Signature</p><p className="font-medium">{dec.auditor_signature || 'N/A'}</p></div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==================== DOCUMENTS RENDERER ====================
  const renderDocuments = () => {
    const documents: { name: string; path: string; section: string }[] = [];
    
    if (application?.personalDetails?.passport_picture_path) documents.push({ name: 'Passport Picture', path: application.personalDetails.passport_picture_path, section: 'Personal Details' });
    if (application?.personalDetails?.travel_annexure_path) documents.push({ name: 'Travel Annexure', path: application.personalDetails.travel_annexure_path, section: 'Personal Details' });
    
    if (application?.education?.secondary) {
      application.education.secondary.forEach((edu: any) => { if (edu.certificate_path) documents.push({ name: `Secondary Certificate - ${edu.school_name}`, path: edu.certificate_path, section: 'Education' }); });
    }
    if (application?.education?.tertiary) {
      application.education.tertiary.forEach((edu: any) => { if (edu.certificate_path) documents.push({ name: `Tertiary Certificate - ${edu.institution_name}`, path: edu.certificate_path, section: 'Education' }); });
    }
    if (application?.education?.informal) {
      application.education.informal.forEach((edu: any) => { if (edu.certificate_path) documents.push({ name: `Training Certificate - ${edu.trainer_name}`, path: edu.certificate_path, section: 'Education' }); });
    }
    
    if (application?.economicStatus?.tax_clearance_path) documents.push({ name: 'Tax Clearance Certificate', path: application.economicStatus.tax_clearance_path, section: 'Economic Status' });
    if (application?.economicStatus?.property_tax_path) documents.push({ name: 'Property Tax Receipt', path: application.economicStatus.property_tax_path, section: 'Economic Status' });
    if (application?.policeReport?.police_report_path) documents.push({ name: 'Police Clearance Report', path: application.policeReport.police_report_path, section: 'Police Report' });
    
    if (documents.length === 0) return <p className="text-gray-500">No documents uploaded</p>;
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {documents.map((doc, idx) => (
          <div key={idx} className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div><p className="font-medium">{doc.name}</p><p className="text-sm text-gray-500">Section: {doc.section}</p></div>
              <a href={getFileUrl(doc.path)} target="_blank" rel="noopener noreferrer" className="text-purple-600"><Eye className="w-5 h-5" /></a>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // ==================== MAIN RENDER ====================
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-500">Loading application...</p>
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Application not found</p>
        <button onClick={() => navigate('/admin/applications')} className="mt-4 text-purple-600 hover:text-purple-700">
          Back to Applications
        </button>
      </div>
    );
  }

  const statusConfig = getStatusConfig(status);
  const StatusIcon = statusConfig.icon;
  const currentTab = TABS.find(tab => tab.id === activeTab);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/admin/applications')}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Application Review</h1>
                <p className="text-sm text-gray-500">Applicant: {application.user?.full_name}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Refresh Button */}
              <button
                onClick={loadApplication}
                className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              
              {/* Email Button */}
              <button
                onClick={() => setShowEmailModal(true)}
                className="flex items-center gap-2 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                title="Send Email"
              >
                <Mail className="w-4 h-4" />
                <span className="hidden sm:inline text-sm">Email</span>
              </button>
              
              {/* Status Badge */}
              <div className={`px-3 py-2 rounded-full ${statusConfig.bg} flex items-center gap-2`}>
                <StatusIcon className={`w-4 h-4 ${statusConfig.text}`} />
                <span className={`text-sm font-medium ${statusConfig.text}`}>
                  {statusConfig.label}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar - Tabs Navigation */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-4 sticky top-24">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Application Sections</h2>
              <nav className="space-y-1">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${
                        isActive 
                          ? 'bg-purple-100 text-purple-700 font-medium' 
                          : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-sm">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-sm p-6">
              {/* Status Update Card */}
              <div className="mb-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Change Status</label>
                    <select 
                      value={status} 
                      onChange={(e) => setStatus(e.target.value)} 
                      className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="under_review">Under Review</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                      <option value="pending">Pending</option>
                    </select>
                  </div>

                  {status === 'rejected' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason *</label>
                      <textarea 
                        value={rejectionReason} 
                        onChange={(e) => setRejectionReason(e.target.value)} 
                        rows={2} 
                        className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" 
                        placeholder="Please provide reason for rejection..."
                      />
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Admin Notes (Internal)</label>
                    <textarea 
                      value={adminNotes} 
                      onChange={(e) => setAdminNotes(e.target.value)} 
                      rows={2} 
                      className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" 
                      placeholder="Add internal notes for this application..."
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button 
                      onClick={handleStatusUpdate} 
                      disabled={isUpdating || (status === 'rejected' && !rejectionReason)} 
                      className="w-full bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isUpdating ? 'Updating...' : 'Update Status'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Tab Content Header */}
              <div className="mb-6 pb-3 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                  {currentTab?.icon && <currentTab.icon className="w-5 h-5 text-purple-600" />}
                  {currentTab?.label}
                </h2>
              </div>

              {/* Tab Content */}
              <div className="print:block">
                {activeTab === 'personal' && renderPersonalDetails()}
                {activeTab === 'contact' && renderContactInfo()}
                {activeTab === 'education' && renderEducation()}
                {activeTab === 'employment' && renderEmployment()}
                {activeTab === 'economic' && renderEconomicStatus()}
                {activeTab === 'insurance' && renderInsuranceProfile()}
                {activeTab === 'compliance' && renderCompliance()}
                {activeTab === 'police' && renderPoliceReport()}
                {activeTab === 'declaration' && renderDeclaration()}
                {activeTab === 'documents' && renderDocuments()}
                {activeTab === 'activity' && renderActivityLog()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
            <div className="border-b p-4 flex justify-between items-center">
              <h2 className="text-lg font-bold text-purple-900">Send Email to Applicant</h2>
              <button 
                onClick={() => setShowEmailModal(false)} 
                className="text-gray-600 hover:text-gray-700"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                <input
                  type="email"
                  value={application.user?.email}
                  disabled
                  className="w-full px-4 py-2 border rounded-lg bg-gray-50 text-gray-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Email subject..."
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
                <textarea
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  rows={6}
                  placeholder="Type your message here..."
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={sendEmail}
                  disabled={isSendingEmail || !emailSubject.trim() || !emailMessage.trim()}
                  className="bg-purple-600 text-white px-4 py-2 text-sm rounded-lg hover:bg-purple-700 disabled:opacity-50"
                >
                  {isSendingEmail ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminApplicationReview;
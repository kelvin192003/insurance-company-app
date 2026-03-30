import React, { useState } from 'react';
import { FileSpreadsheet, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

// ==================== TYPES ====================
interface AnalyticsApplication {
  user_id: number;
  full_name: string;
  email: string;
  submitted_at: string;
  status: string;
  processing_days: number;
  created_at: string;
  updated_at: string;
  submission_week: string;
  submission_month: string;
  submission_quarter: string;
  submission_year: number;
  review_days: number;
  
  // Personal Details
  personalDetails?: {
    age: number;
    gender: string;
    nationality: string;
    marital_status: string;
    hometown: string;
    place_of_birth: string;
    date_of_birth: string;
  };
  
  // Contact Info
  contactInfo?: {
    current_address: string;
    digital_address: string;
    region: string;
    district: string;
    phone_number: string;
  };
  
  // Education
  education?: {
    highest_level: string;
    tertiary_institution: string;
    qualification: string;
    year_graduated: number;
  };
  
  // Employment
  employment?: {
    type: string;
    employer_name: string;
    industry: string;
    years: number;
    position: string;
  };
  
  // Economic Status
  economicStatus?: {
    annual_income: number;
    total_assets: number;
    total_liabilities: number;
    net_worth: number;
    has_tax_clearance: boolean;
  };
  
  // Insurance Profile
  insuranceProfile?: {
    entity_name: string;
    entity_type: string;
    incorporation_date: string;
    years_in_operation: number;
    registration_number: string;
    directors: any[];
    bankers: any[];
  };
  
  // Compliance
  compliance?: {
    has_conduct_issues: boolean;
    has_financial_issues: boolean;
    has_insolvency: boolean;
    has_misconduct: boolean;
  };
  
  // Police Report
  policeReport?: {
    has_report: boolean;
    report_date: string;
    application_date: string;
  };
  
  // Application Status
  applicationStatus?: {
    reviewed_by: string;
    reviewed_at: string;
    rejection_reason: string;
  };
}

interface ExportFilters {
  dateFrom: string;
  dateTo: string;
  status: string;
  entityType: string;
}

const AdminAnalyticsExport: React.FC = () => {
  const [isExporting, setIsExporting] = useState(false);
  const [filters, setFilters] = useState<ExportFilters>({
    dateFrom: '',
    dateTo: '',
    status: 'all',
    entityType: 'all'
  });

  // Fetch all applications with complete data for analytics
  const fetchApplicationsForAnalytics = async (): Promise<AnalyticsApplication[]> => {
    try {
      // Get all applications from API
      const result = await api.admin.getApplications();
      const applications = result.applications || [];
      
      // For each application, fetch detailed data
      const detailedApplications: AnalyticsApplication[] = [];
      
      for (const app of applications) {
        try {
          const details = await api.admin.getApplicationDetails(app.user_id);
          
          // Calculate derived fields
          const submittedDate = app.submitted_at ? new Date(app.submitted_at) : null;
          const reviewedDate = details.applicationStatus?.reviewed_at ? new Date(details.applicationStatus.reviewed_at) : null;
          
          // Calculate processing days
          let processingDays = 0;
          if (submittedDate && details.applicationStatus?.status === 'approved') {
            const approvedDate = details.applicationStatus.approved_at ? new Date(details.applicationStatus.approved_at) : null;
            if (approvedDate) {
              processingDays = Math.ceil((approvedDate.getTime() - submittedDate.getTime()) / (1000 * 60 * 60 * 24));
            }
          }
          
          // Calculate review days
          let reviewDays = 0;
          if (submittedDate && reviewedDate) {
            reviewDays = Math.ceil((reviewedDate.getTime() - submittedDate.getTime()) / (1000 * 60 * 60 * 24));
          }
          
          // Calculate age from date of birth
          let age = 0;
          if (details.personalDetails?.date_of_birth) {
            const birthDate = new Date(details.personalDetails.date_of_birth.split('T')[0]);
            const today = new Date();
            age = today.getFullYear() - birthDate.getFullYear();
            const monthDiff = today.getMonth() - birthDate.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
              age--;
            }
          }
          
          // Calculate years in operation
          let yearsInOperation = 0;
          if (details.insuranceProfile?.incorporation_date) {
            const incorpDate = new Date(details.insuranceProfile.incorporation_date);
            yearsInOperation = new Date().getFullYear() - incorpDate.getFullYear();
          }
          
          // Calculate net worth
          const totalAssets = (details.economicStatus?.cash_on_hand || 0) +
            (details.economicStatus?.current_account || 0) +
            (details.economicStatus?.savings_account || 0) +
            (details.economicStatus?.fixed_deposits || 0) +
            (details.economicStatus?.investment_shares || 0) +
            (details.economicStatus?.buildings || 0) +
            (details.economicStatus?.vehicles || 0) +
            (details.economicStatus?.land || 0);
          
          const totalLiabilities = (details.economicStatus?.car_loan || 0) +
            (details.economicStatus?.housing_loan || 0) +
            (details.economicStatus?.bank_loans_overdrafts || 0) +
            (details.economicStatus?.personal_loans || 0);
          
          const netWorth = totalAssets - totalLiabilities;
          
          // Determine highest education level
          let highestLevel = 'None';
          let tertiaryInstitution = '';
          let qualification = '';
          let yearGraduated = 0;
          
          if (details.education?.tertiary && details.education.tertiary.length > 0) {
            highestLevel = 'Tertiary';
            const latestTertiary = details.education.tertiary[0];
            tertiaryInstitution = latestTertiary.institution_name || '';
            qualification = latestTertiary.qualification || '';
            if (latestTertiary.to_date) {
              yearGraduated = new Date(latestTertiary.to_date).getFullYear();
            }
          } else if (details.education?.secondary && details.education.secondary.length > 0) {
            highestLevel = 'Secondary';
          }
          
          // Determine employment info
          let employmentType = 'Unemployed';
          let employerName = '';
          let industry = '';
          let yearsEmployed = 0;
          let position = '';
          
          if (details.employment && details.employment.length > 0) {
            const currentJob = details.employment.find((job: any) => job.is_current) || details.employment[0];
            employmentType = currentJob.employment_type || 'Employed';
            employerName = currentJob.organization_name || currentJob.business_name || '';
            position = currentJob.position || '';
            if (currentJob.from_date) {
              const startDate = new Date(currentJob.from_date);
              yearsEmployed = new Date().getFullYear() - startDate.getFullYear();
            }
          }
          
          // Check compliance issues
          const hasConductIssues = !!(details.complianceGovernance?.conduct_censured ||
            details.complianceGovernance?.conduct_disciplined ||
            details.complianceGovernance?.conduct_warned);
          
          const hasFinancialIssues = !!(details.complianceGovernance?.financial_owe_person ||
            details.complianceGovernance?.financial_judgment_debtor);
          
          const hasInsolvency = !!(details.complianceGovernance?.insolvency_declared_insolvent ||
            details.complianceGovernance?.insolvency_bankrupt);
          
          const hasMisconduct = !!(details.complianceGovernance?.misconduct_sanctioned ||
            details.complianceGovernance?.misconduct_fraud_malfeasance);
          
          // Get region from address (simplified - you may want to parse properly)
          let region = '';
          let district = '';
          if (details.contactInfo?.current_address) {
            // This is a placeholder - implement proper region parsing based on your address format
            const address = details.contactInfo.current_address;
            if (address.includes('Accra')) region = 'Greater Accra';
            else if (address.includes('Kumasi')) region = 'Ashanti';
            else if (address.includes('Takoradi')) region = 'Western';
            else region = 'Other';
          }
          
          detailedApplications.push({
            user_id: app.user_id,
            full_name: app.full_name || '',
            email: app.email || '',
            submitted_at: app.submitted_at || '',
            status: app.status || 'draft',
            processing_days: processingDays,
            created_at: details.user?.registered_at || '',
            updated_at: app.updated_at || '',
            submission_week: submittedDate ? `Week ${Math.ceil(submittedDate.getDate() / 7)}` : '',
            submission_month: submittedDate ? submittedDate.toLocaleString('default', { month: 'long' }) : '',
            submission_quarter: submittedDate ? `Q${Math.ceil((submittedDate.getMonth() + 1) / 3)}` : '',
            submission_year: submittedDate ? submittedDate.getFullYear() : 0,
            review_days: reviewDays,
            
            personalDetails: {
              age,
              gender: details.personalDetails?.gender || 'Not specified',
              nationality: details.personalDetails?.nationality || '',
              marital_status: details.personalDetails?.marital_status || '',
              hometown: details.personalDetails?.hometown || '',
              place_of_birth: details.personalDetails?.place_of_birth || '',
              date_of_birth: details.personalDetails?.date_of_birth || ''
            },
            
            contactInfo: {
              current_address: details.contactInfo?.current_address || '',
              digital_address: details.contactInfo?.digital_address || '',
              region,
              district,
              phone_number: details.contactInfo?.phone_number || ''
            },
            
            education: {
              highest_level: highestLevel,
              tertiary_institution: tertiaryInstitution,
              qualification,
              year_graduated: yearGraduated
            },
            
            employment: {
              type: employmentType,
              employer_name: employerName,
              industry,
              years: yearsEmployed,
              position
            },
            
            economicStatus: {
              annual_income: details.economicStatus?.annual_income || 0,
              total_assets: totalAssets,
              total_liabilities: totalLiabilities,
              net_worth: netWorth,
              has_tax_clearance: !!details.economicStatus?.tax_clearance_path
            },
            
            insuranceProfile: {
              entity_name: details.insuranceProfile?.entity_name || '',
              entity_type: details.insuranceProfile?.entity_type || 'Insurance Company',
              incorporation_date: details.insuranceProfile?.incorporation_date || '',
              years_in_operation: yearsInOperation,
              registration_number: details.insuranceProfile?.registration_number || '',
              directors: details.insuranceProfile?.directors || [],
              bankers: details.insuranceProfile?.bankers || []
            },
            
            compliance: {
              has_conduct_issues: hasConductIssues,
              has_financial_issues: hasFinancialIssues,
              has_insolvency: hasInsolvency,
              has_misconduct: hasMisconduct
            },
            
            policeReport: {
              has_report: !!details.policeReport?.police_report_path,
              report_date: details.policeReport?.report_date || '',
              application_date: details.policeReport?.application_date || ''
            },
            
            applicationStatus: {
              reviewed_by: details.applicationStatus?.reviewed_by || '',
              reviewed_at: details.applicationStatus?.reviewed_at || '',
              rejection_reason: details.applicationStatus?.rejection_reason || ''
            }
          });
          
        } catch (error) {
          console.error(`Error fetching details for user ${app.user_id}:`, error);
        }
      }
      
      return detailedApplications;
      
    } catch (error) {
      console.error('Error fetching applications:', error);
      return [];
    }
  };

  // Apply filters to applications
  const applyFilters = (applications: AnalyticsApplication[], filters: ExportFilters): AnalyticsApplication[] => {
    let filtered = [...applications];
    
    // Filter by date range
    if (filters.dateFrom) {
      const fromDate = new Date(filters.dateFrom);
      filtered = filtered.filter(app => {
        const subDate = new Date(app.submitted_at);
        return subDate >= fromDate;
      });
    }
    
    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo);
      toDate.setHours(23, 59, 59);
      filtered = filtered.filter(app => {
        const subDate = new Date(app.submitted_at);
        return subDate <= toDate;
      });
    }
    
    // Filter by status
    if (filters.status !== 'all') {
      filtered = filtered.filter(app => app.status === filters.status);
    }
    
    // Filter by entity type
    if (filters.entityType !== 'all') {
      filtered = filtered.filter(app => app.insuranceProfile?.entity_type === filters.entityType);
    }
    
    return filtered;
  };

  // Convert to flat structure for CSV
  const flattenForCSV = (applications: AnalyticsApplication[]): Record<string, any>[] => {
    return applications.map(app => ({
      // Identifiers
      'Application ID': app.user_id,
      'Applicant Name': app.full_name,
      'Applicant Email': app.email,
      'Submission Date': app.submitted_at,
      'Status': app.status,
      'Processing Days': app.processing_days,
      'Review Days': app.review_days,
      
      // Demographics
      'Age': app.personalDetails?.age || 0,
      'Gender': app.personalDetails?.gender || '',
      'Nationality': app.personalDetails?.nationality || '',
      'Marital Status': app.personalDetails?.marital_status || '',
      'Hometown': app.personalDetails?.hometown || '',
      'Place of Birth': app.personalDetails?.place_of_birth || '',
      'Date of Birth': app.personalDetails?.date_of_birth || '',
      
      // Location
      'Residential Address': app.contactInfo?.current_address || '',
      'Digital Address': app.contactInfo?.digital_address || '',
      'Region': app.contactInfo?.region || '',
      'District': app.contactInfo?.district || '',
      'Phone Number': app.contactInfo?.phone_number || '',
      
      // Education
      'Highest Education Level': app.education?.highest_level || '',
      'Tertiary Institution': app.education?.tertiary_institution || '',
      'Qualification': app.education?.qualification || '',
      'Year Graduated': app.education?.year_graduated || 0,
      
      // Employment
      'Employment Type': app.employment?.type || '',
      'Employer Name': app.employment?.employer_name || '',
      'Industry': app.employment?.industry || '',
      'Years Employed': app.employment?.years || 0,
      'Position': app.employment?.position || '',
      
      // Economic
      'Annual Income (GHS)': app.economicStatus?.annual_income || 0,
      'Total Assets (GHS)': app.economicStatus?.total_assets || 0,
      'Total Liabilities (GHS)': app.economicStatus?.total_liabilities || 0,
      'Net Worth (GHS)': app.economicStatus?.net_worth || 0,
      'Has Tax Clearance': app.economicStatus?.has_tax_clearance ? 'Yes' : 'No',
      
      // Insurance Entity
      'Entity Name': app.insuranceProfile?.entity_name || '',
      'Entity Type': app.insuranceProfile?.entity_type || '',
      'Incorporation Date': app.insuranceProfile?.incorporation_date || '',
      'Years in Operation': app.insuranceProfile?.years_in_operation || 0,
      'Registration Number': app.insuranceProfile?.registration_number || '',
      'Number of Directors': app.insuranceProfile?.directors?.length || 0,
      'Number of Bankers': app.insuranceProfile?.bankers?.length || 0,
      
      // Compliance
      'Has Conduct Issues': app.compliance?.has_conduct_issues ? 'Yes' : 'No',
      'Has Financial Issues': app.compliance?.has_financial_issues ? 'Yes' : 'No',
      'Has Insolvency History': app.compliance?.has_insolvency ? 'Yes' : 'No',
      'Has Misconduct': app.compliance?.has_misconduct ? 'Yes' : 'No',
      
      // Police Report
      'Police Report Obtained': app.policeReport?.has_report ? 'Yes' : 'No',
      'Police Report Date': app.policeReport?.report_date || '',
      'CID Application Date': app.policeReport?.application_date || '',
      
      // Review Info
      'Reviewed By': app.applicationStatus?.reviewed_by || '',
      'Reviewed Date': app.applicationStatus?.reviewed_at || '',
      'Rejection Reason': app.applicationStatus?.rejection_reason || '',
      
      // Time Intelligence
      'Created Date': app.created_at,
      'Last Updated': app.updated_at,
      'Week Submitted': app.submission_week,
      'Month Submitted': app.submission_month,
      'Quarter Submitted': app.submission_quarter,
      'Year Submitted': app.submission_year
    }));
  };

  // Export to CSV
  const exportToCSV = (data: Record<string, any>[], filename: string) => {
    if (data.length === 0) {
      alert('No data to export');
      return;
    }
    
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          // Handle null/undefined
          if (value === null || value === undefined) return '""';
          // Handle strings with commas or quotes
          if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value;
        }).join(',')
      )
    ];
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const applications = await fetchApplicationsForAnalytics();
      const filteredApps = applyFilters(applications, filters);
      const flatData = flattenForCSV(filteredApps);
      
      const filename = `applications_analytics_${new Date().toISOString().split('T')[0]}.csv`;
      exportToCSV(flatData, filename);
      
    } catch (error) {
      console.error('Error exporting analytics:', error);
      alert('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Analytics Export</h2>
          <p className="text-sm text-gray-500">Export comprehensive data for Power BI, Tableau, or Excel analysis</p>
        </div>
        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
        >
          {isExporting ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <FileSpreadsheet className="w-4 h-4" />
          )}
          {isExporting ? 'Exporting...' : 'Export for Analytics'}
        </button>
      </div>

      {/* Filter Section */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date From</label>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date To</label>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="all">All Status</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="pending">Pending</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Entity Type</label>
          <select
            value={filters.entityType}
            onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="all">All Types</option>
            <option value="Insurance Company">Insurance Company</option>
            <option value="Insurance Broker">Insurance Broker</option>
            <option value="Insurance Agent">Insurance Agent</option>
          </select>
        </div>
      </div>

      {/* Export Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          <h3 className="font-medium text-gray-800 mb-2">📊 Power BI Ready</h3>
          <p className="text-sm text-gray-500">Includes 50+ analytical columns for comprehensive dashboards and KPIs</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          <h3 className="font-medium text-gray-800 mb-2">📈 Analytics Columns</h3>
          <p className="text-sm text-gray-500">Demographics, financials, compliance, and processing metrics included</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          <h3 className="font-medium text-gray-800 mb-2">🗺️ GIS Ready</h3>
          <p className="text-sm text-gray-500">Location data included for geographic analysis and mapping</p>
        </div>
      </div>
      
      {/* Stats Preview */}
      <div className="mt-6 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-400 text-center">
          Export includes: Demographics • Education • Employment • Financial Data • Compliance • Processing Times • Geographic Data
        </p>
      </div>
    </div>
  );
};

export default AdminAnalyticsExport;
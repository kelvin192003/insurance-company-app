import React, { useState, useEffect } from 'react';
import { 
  Download, 
  FileText, 
  TrendingUp, 
  CheckCircle, 
  Clock,
  Calendar,
  BarChart3,
  PieChart,
  FileSpreadsheet,
  Printer
} from 'lucide-react';
import { api } from '../../services/api';

interface ReportStats {
  totalApplications: number;
  submitted: number;
  underReview: number;
  approved: number;
  rejected: number;
  pending: number;
  monthlyData: Array<{ month: string; count: number }>;
  statusDistribution: Array<{ status: string; count: number; color: string }>;
  averageProcessingTime: number;
}

const AdminReports: React.FC = () => {
  const [stats, setStats] = useState<ReportStats>({
    totalApplications: 0,
    submitted: 0,
    underReview: 0,
    approved: 0,
    rejected: 0,
    pending: 0,
    monthlyData: [],
    statusDistribution: [],
    averageProcessingTime: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'week' | 'month' | 'year' | 'all'>('month');
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');

  useEffect(() => {
    loadReportData();
  }, [dateRange]);

  const loadReportData = async () => {
    setIsLoading(true);
    try {
      // Get stats from API
      const statsResult = await api.admin.getStats();
      
      // Get all applications for detailed reporting
      const appsResult = await api.admin.getApplications();
      const applications = appsResult.applications || [];
      
      // Calculate monthly data
      const monthlyMap = new Map<string, number>();
      
      applications.forEach((app: any) => {
        if (app.submitted_at) {
          const date = new Date(app.submitted_at);
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
        }
      });
      
      // Convert to arrays
      const monthlyData = Array.from(monthlyMap.entries())
        .map(([month, count]) => ({ month, count }))
        .sort((a, b) => a.month.localeCompare(b.month));
      
      // Status distribution with colors
      const statusDistribution = [
        { status: 'Submitted', count: statsResult.submitted || 0, color: 'bg-blue-500' },
        { status: 'Under Review', count: statsResult.underReview || 0, color: 'bg-yellow-500' },
        { status: 'Approved', count: statsResult.approved || 0, color: 'bg-green-500' },
        { status: 'Rejected', count: statsResult.rejected || 0, color: 'bg-red-500' },
        { status: 'Pending', count: statsResult.pending || 0, color: 'bg-orange-500' },
      ];
      
      // Calculate average processing time (for approved applications)
      const approvedApps = applications.filter((app: any) => app.status === 'approved' && app.submitted_at && app.updated_at);
      let avgTime = 0;
      if (approvedApps.length > 0) {
        const totalDays = approvedApps.reduce((sum: number, app: any) => {
          const submitted = new Date(app.submitted_at);
          const approved = new Date(app.updated_at);
          const days = Math.ceil((approved.getTime() - submitted.getTime()) / (1000 * 60 * 60 * 24));
          return sum + days;
        }, 0);
        avgTime = Math.round(totalDays / approvedApps.length);
      }
      
      setStats({
        totalApplications: statsResult.totalApplications || 0,
        submitted: statsResult.submitted || 0,
        underReview: statsResult.underReview || 0,
        approved: statsResult.approved || 0,
        rejected: statsResult.rejected || 0,
        pending: statsResult.pending || 0,
        monthlyData,
        statusDistribution,
        averageProcessingTime: avgTime,
      });
    } catch (error) {
      console.error('Error loading report data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const appsResult = await api.admin.getApplications();
      const applications = appsResult.applications || [];
      
      let data: string = '';
      let filename: string = '';
      
      if (exportFormat === 'csv') {
        // CSV Export
        const headers = ['ID', 'Applicant Name', 'Email', 'Status', 'Submitted Date', 'Approved Date'];
        const rows = applications.map((app: any) => [
          app.user_id,
          app.full_name || 'N/A',
          app.email,
          app.status,
          app.submitted_at ? new Date(app.submitted_at).toLocaleDateString() : 'N/A',
          app.approved_at ? new Date(app.approved_at).toLocaleDateString() : 'N/A',
        ]);
        data = [headers, ...rows].map(row => row.join(',')).join('\n');
        filename = `applications_report_${new Date().toISOString().split('T')[0]}.csv`;
      } else {
        // JSON Export
        data = JSON.stringify(applications, null, 2);
        filename = `applications_report_${new Date().toISOString().split('T')[0]}.json`;
      }
      
      // Download file
      const blob = new Blob([data], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      alert(`Report exported successfully as ${exportFormat.toUpperCase()}!`);
    } catch (error) {
      console.error('Error exporting report:', error);
      alert('Failed to export report');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-500">Loading report data...</p>
        </div>
      </div>
    );
  }

  const totalCompleted = stats.approved + stats.rejected;
  const completionRate = stats.totalApplications > 0 
    ? Math.round((totalCompleted / stats.totalApplications) * 100) 
    : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Reports & Analytics</h1>
          <p className="text-gray-500 mt-1">View and export application statistics</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <div className="flex gap-2">
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
            >
              <Download className="w-4 h-4" />
              Export Report
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Applications</p>
              <p className="text-2xl font-bold text-gray-800">{stats.totalApplications}</p>
            </div>
            <FileText className="w-8 h-8 text-purple-400" />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Completion Rate</p>
              <p className="text-2xl font-bold text-green-600">{completionRate}%</p>
            </div>
            <TrendingUp className="w-8 h-8 text-green-400" />
          </div>
          <p className="text-xs text-gray-500 mt-2">{totalCompleted} of {stats.totalApplications} processed</p>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Avg. Processing Time</p>
              <p className="text-2xl font-bold text-blue-600">{stats.averageProcessingTime} days</p>
            </div>
            <Clock className="w-8 h-8 text-blue-400" />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Approval Rate</p>
              <p className="text-2xl font-bold text-green-600">
                {stats.totalApplications > 0 ? Math.round((stats.approved / stats.totalApplications) * 100) : 0}%
              </p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <p className="text-xs text-gray-500 mt-2">{stats.approved} approved, {stats.rejected} rejected</p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Applications Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-purple-600" />
              Monthly Applications
            </h2>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="px-3 py-1 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="week">Last Week</option>
              <option value="month">Last Month</option>
              <option value="year">Last Year</option>
              <option value="all">All Time</option>
            </select>
          </div>
          
          {stats.monthlyData.length > 0 ? (
            <div className="space-y-3">
              {stats.monthlyData.slice(-6).map((item, idx) => {
                const maxCount = Math.max(...stats.monthlyData.map(d => d.count), 1);
                const height = (item.count / maxCount) * 100;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-20 text-sm text-gray-600">{item.month}</div>
                    <div className="flex-1">
                      <div 
                        className="bg-purple-500 rounded-full h-8 flex items-center justify-end px-3 text-white text-sm transition-all duration-500"
                        style={{ width: `${Math.max(height, 5)}%` }}
                      >
                        {item.count > 0 && item.count}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No monthly data available</p>
          )}
        </div>

        {/* Status Distribution Chart */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-purple-600" />
            Status Distribution
          </h2>
          
          <div className="space-y-3">
            {stats.statusDistribution.map((item, idx) => {
              const percentage = stats.totalApplications > 0 
                ? Math.round((item.count / stats.totalApplications) * 100) 
                : 0;
              return (
                <div key={idx}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{item.status}</span>
                    <span className="font-medium">{item.count} ({percentage}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`${item.color} h-2 rounded-full transition-all duration-500`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          
          <div className="mt-6 pt-4 border-t">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Total Processed:</span>
              <span className="font-medium">{stats.approved + stats.rejected}</span>
            </div>
            <div className="flex justify-between text-sm mt-1">
              <span className="text-gray-500">Pending Review:</span>
              <span className="font-medium">{stats.underReview + stats.pending}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-600" />
            Application Statistics Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Metric</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Count</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Percentage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Total Applications</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.totalApplications}</td>
                <td className="px-6 py-4 text-sm text-gray-600">100%</td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Submitted</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.submitted}</td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {stats.totalApplications > 0 ? Math.round((stats.submitted / stats.totalApplications) * 100) : 0}%
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Under Review</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.underReview}</td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {stats.totalApplications > 0 ? Math.round((stats.underReview / stats.totalApplications) * 100) : 0}%
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Approved</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.approved}</td>
                <td className="px-6 py-4 text-sm text-green-600 font-medium">
                  {stats.totalApplications > 0 ? Math.round((stats.approved / stats.totalApplications) * 100) : 0}%
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Rejected</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.rejected}</td>
                <td className="px-6 py-4 text-sm text-red-600 font-medium">
                  {stats.totalApplications > 0 ? Math.round((stats.rejected / stats.totalApplications) * 100) : 0}%
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">Pending</td>
                <td className="px-6 py-4 text-sm text-gray-600">{stats.pending}</td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {stats.totalApplications > 0 ? Math.round((stats.pending / stats.totalApplications) * 100) : 0}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Export Instructions */}
      <div className="bg-blue-50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-blue-800">Export Options</h3>
            <p className="text-sm text-blue-700 mt-1">
              Export reports in CSV format for Excel, or JSON for data analysis. 
              The exported file includes all application data with applicant details and status history.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminReports;
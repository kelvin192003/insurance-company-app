const API_URL = 'http://localhost:5000/api';

// Store token
export const setAuthToken = (token: string) => {
  localStorage.setItem('token', token);
};

export const getAuthToken = () => {
  return localStorage.getItem('token');
};

export const removeAuthToken = () => {
  localStorage.removeItem('token');
  // Only remove sessionStorage for the current tab
  sessionStorage.removeItem('currentUser');
  // Also try to remove from localStorage if exists (cleanup)
  localStorage.removeItem('currentUser');
};

// Get current user from sessionStorage (tab-specific)
export const getCurrentUser = () => {
  const user = sessionStorage.getItem('currentUser');
  if (user) {
    return JSON.parse(user);
  }
  return null;
};

// Helper to get headers with token (ALWAYS includes token)
const getAuthHeaders = () => {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
};

// Helper for file uploads (FormData)
const getAuthHeadersForFormData = () => {
  const token = getAuthToken();
  const headers: HeadersInit = {};
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  // Don't set Content-Type for FormData - browser will set it with boundary
  
  return headers;
};

// API calls
export const api = {
  // Auth
  register: async (data: { email: string; password: string; full_name: string; phone?: string }) => {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  login: async (data: { email: string; password: string }) => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getMe: async () => {
    const token = getAuthToken();
    if (!token) return null;
    
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Personal Details
  savePersonalDetails: async (data: any) => {
    const isFormData = data instanceof FormData;
    const response = await fetch(`${API_URL}/applications/personal-details`, {
      method: 'POST',
      headers: isFormData ? getAuthHeadersForFormData() : getAuthHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    });
    return response.json();
  },
  
  getPersonalDetails: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/personal-details`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Contact Info
  saveContactInfo: async (data: any) => {
    const response = await fetch(`${API_URL}/applications/contact-info`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getContactInfo: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/contact-info`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Education - Updated to handle FormData for file uploads
  saveEducation: async (data: any) => {
    const isFormData = data instanceof FormData;
    const response = await fetch(`${API_URL}/applications/education`, {
      method: 'POST',
      headers: isFormData ? getAuthHeadersForFormData() : getAuthHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    });
    return response.json();
  },
  
  getEducation: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/education`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Employment
  saveEmployment: async (data: any) => {
    const response = await fetch(`${API_URL}/applications/employment`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getEmployment: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/employment`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Economic Status
  saveEconomicStatus: async (data: any) => {
    const isFormData = data instanceof FormData;
    console.log('API saveEconomicStatus - isFormData:', isFormData);
    if (isFormData) {
      console.log('FormData contents:');
      for (let [key, value] of data.entries()) {
        if (value instanceof File) {
          console.log(`  ${key}: ${value.name} (${value.size} bytes)`);
        } else {
          console.log(`  ${key}: ${value.substring(0, 50)}...`);
        }
      }
    }
    const response = await fetch(`${API_URL}/applications/economic-status`, {
      method: 'POST',
      headers: isFormData ? getAuthHeadersForFormData() : getAuthHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    });
    return response.json();
  },
  
  getEconomicStatus: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/economic-status`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Insurance Profile
  saveInsuranceProfile: async (data: any) => {
    const response = await fetch(`${API_URL}/applications/insurance-profile`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getInsuranceProfile: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/insurance-profile`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Compliance Governance
  saveComplianceGovernance: async (data: any) => {
    const response = await fetch(`${API_URL}/applications/compliance-governance`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getComplianceGovernance: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/compliance-governance`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Police Report
  savePoliceReport: async (data: any) => {
    const isFormData = data instanceof FormData;
    console.log('API savePoliceReport - isFormData:', isFormData);
    
    if (isFormData) {
      console.log('API - FormData contents:');
      for (let [key, value] of data.entries()) {
        if (value instanceof File) {
          console.log(`  ${key}: ${value.name} (${value.size} bytes)`);
        } else {
          console.log(`  ${key}: ${value}`);
        }
      }
    }
    
    const response = await fetch(`${API_URL}/applications/police-report`, {
      method: 'POST',
      headers: isFormData ? getAuthHeadersForFormData() : getAuthHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    });
    return response.json();
  },
  
  getPoliceReport: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/police-report`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Declaration
  saveDeclaration: async (data: any) => {
    const response = await fetch(`${API_URL}/applications/declaration`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
  
  getDeclaration: async () => {
    const token = getAuthToken();
    if (!token) return { data: null };
    
    const response = await fetch(`${API_URL}/applications/declaration`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  // Application Status
  getApplicationStatus: async () => {
    const token = getAuthToken();
    if (!token) return { status: 'draft', message: 'Not logged in' };
    
    const response = await fetch(`${API_URL}/applications/status`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },
  
  updateApplicationStatus: async (status: string, rejection_reason?: string) => {
    const response = await fetch(`${API_URL}/applications/status`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, rejection_reason }),
    });
    return response.json();
  },

  // Admin API
  admin: {
    // Existing methods
    getStats: async () => {
      const token = getAuthToken();
      if (!token) return { totalApplications: 0, submitted: 0, underReview: 0, approved: 0, rejected: 0, pending: 0 };
      
      const response = await fetch(`${API_URL}/applications/admin/stats`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    getApplications: async () => {
      const token = getAuthToken();
      if (!token) return { applications: [] };
      
      const response = await fetch(`${API_URL}/applications/admin/applications`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    getApplicationDetails: async (userId: number) => {
      const token = getAuthToken();
      if (!token) return null;
      
      const response = await fetch(`${API_URL}/applications/admin/applications/${userId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    updateApplicationStatus: async (userId: number, data: { status: string; rejection_reason?: string; admin_notes?: string }) => {
      const response = await fetch(`${API_URL}/applications/admin/applications/${userId}/status`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      return response.json();
    },
    
    markSectionReviewed: async (userId: number, sectionId: string, notes?: string) => {
      const response = await fetch(`${API_URL}/applications/admin/applications/${userId}/sections/${sectionId}/review`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ notes }),
      });
      return response.json();
    },
    
    getSectionReviews: async (userId: number) => {
      const token = getAuthToken();
      if (!token) return { reviews: [] };
      
      const response = await fetch(`${API_URL}/applications/admin/applications/${userId}/section-reviews`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    // USER MANAGEMENT METHODS
    getAllUsers: async () => {
      const token = getAuthToken();
      if (!token) return { users: [] };
      
      const response = await fetch(`${API_URL}/applications/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    getUserDetails: async (userId: number) => {
      const token = getAuthToken();
      if (!token) return null;
      
      const response = await fetch(`${API_URL}/applications/admin/users/${userId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      return response.json();
    },
    
    resetUserPassword: async (userId: number, newPassword: string) => {
      const response = await fetch(`${API_URL}/applications/admin/users/${userId}/reset-password`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ new_password: newPassword }),
      });
      return response.json();
    },
    
    updateUserRole: async (userId: number, role: string) => {
      const response = await fetch(`${API_URL}/applications/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ role }),
      });
      return response.json();
    },
    
    deleteUser: async (userId: number) => {
      const response = await fetch(`${API_URL}/applications/admin/users/${userId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      return response.json();
    },
  },

  // User Progress API (for regular users)
  getUserProgress: async () => {
    const token = getAuthToken();
    if (!token) return { completed: 0, total: 9, status: 'draft' };
    const response = await fetch(`${API_URL}/applications/user/progress`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },

  // Notifications
  getNotifications: async () => {
    const token = getAuthToken();
    if (!token) return { notifications: [] };
    
    const response = await fetch(`${API_URL}/notifications`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },

  getUnreadNotificationsCount: async () => {
    const token = getAuthToken();
    if (!token) return { count: 0 };
    
    const response = await fetch(`${API_URL}/notifications/unread/count`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    return response.json();
  },

  markNotificationAsRead: async (notificationId: string) => {
    const response = await fetch(`${API_URL}/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    return response.json();
  },

  markAllNotificationsAsRead: async () => {
    const response = await fetch(`${API_URL}/notifications/mark-all-read`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    return response.json();
  },

  deleteNotification: async (notificationId: string) => {
    const response = await fetch(`${API_URL}/notifications/${notificationId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return response.json();
  },

  // For admin to create notifications
  createNotification: async (data: {
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
    userId?: number;
    link?: string;
  }) => {
    const response = await fetch(`${API_URL}/notifications`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return response.json();
  },
};
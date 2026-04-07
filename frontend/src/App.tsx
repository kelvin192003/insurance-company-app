import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import MainLayout from './layouts/MainLayout';
import AdminLayout from './layouts/AdminLayout';
import PersonalDetails from './pages/PersonalDetails';
import ContactInfo from './pages/ContactInfo';
import Education from './pages/education';
import Employment from './pages/employment';
import EconomicStatus from './pages/economicStatus';
import InsuranceProfile from './pages/InsuranceProfile';
import ComplianceGovernance from './pages/ComplianceGovernance';
import PoliceReport from './pages/PoliceReport';
import Declaration from './pages/Declaration';
import Submission from './pages/Submission';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminApplicationReview from './pages/admin/AdminApplicationReview';
import AdminReports from './pages/admin/AdminReports';
import AdminUsers from './pages/admin/AdminUsers';
import ProfileSettings from './pages/admin/ProfileSettings';
import NotificationsPage from './pages/admin/NotificationsPage'; 
import NotificationSettings from './pages/admin/NotificationSettings';
import AdminProfile from'./pages/admin/AdminProfile';
import UserProfile from './pages/UserProfile';

import './index.css';

// Helper function to get current user (sessionStorage first)
const getCurrentUser = () => {
  const sessionUser = sessionStorage.getItem('currentUser');
  if (sessionUser) {
    return JSON.parse(sessionUser);
  }
  const localUser = localStorage.getItem('currentUser');
  if (localUser) {
    const user = JSON.parse(localUser);
    sessionStorage.setItem('currentUser', JSON.stringify(user));
    return user;
  }
  return null;
};

// Root Redirect component - checks role and redirects accordingly
const RootRedirect = () => {
  const token = localStorage.getItem('token');
  const userData = getCurrentUser();
  
  console.log('RootRedirect - Checking user:', {
    hasToken: !!token,
    userData: userData,
    userRole: userData?.role
  });
  
  if (!token) {
    console.log('No token, redirecting to login');
    return <Navigate to="/login" replace />;
  }
  
  // Only 'admin' role goes to admin dashboard, everything else goes to user dashboard
  if (userData?.role === 'admin') {
    console.log('User is admin, redirecting to admin dashboard');
    return <Navigate to="/admin/dashboard" replace />;
  }
  
  console.log('User is regular user, redirecting to personal details');
  return <Navigate to="/personal-details" replace />;
};

// Protected Route component - checks if user is authenticated
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

// Admin Route component - checks if user is admin
const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  const userData = getCurrentUser();
  
  console.log('AdminRoute - Checking admin access:', {
    hasToken: !!token,
    userData: userData,
    userRole: userData?.role
  });
  
  if (!token) {
    console.log('No token, redirecting to login');
    return <Navigate to="/login" replace />;
  }
  
  // Check if user is admin
  if (userData?.role !== 'admin') {
    console.log('User is not admin, redirecting to user dashboard');
    return <Navigate to="/personal-details" replace />;
  }
  
  console.log('Admin access granted');
  return <>{children}</>;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        {/* Root Route - redirects based on role */}
        <Route path="/" element={<RootRedirect />} />
        
        {/* Admin Routes FIRST - more specific routes */}
        <Route element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/applications/:userId" element={<AdminApplicationReview />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/profile" element={<ProfileSettings />} />
          <Route path="/admin/notifications" element={<NotificationsPage />} />
          <Route path="/admin/notification-settings" element={<NotificationSettings />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>
        
        {/* User Routes - with MainLayout */}
        <Route element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }>
          <Route path="/personal-details" element={<PersonalDetails />} />
          <Route path="/contact-info" element={<ContactInfo />} />
          <Route path="/education" element={<Education />} />
          <Route path="/employment" element={<Employment />} />
          <Route path="/economic-status" element={<EconomicStatus />} />
          <Route path="/insurance-profile" element={<InsuranceProfile />} />
          <Route path="/compliance-governance" element={<ComplianceGovernance />} />
          <Route path="/police-report" element={<PoliceReport />} />
          <Route path="/declaration" element={<Declaration />} />
          <Route path="/submission" element={<Submission />} />
          <Route path="/profile" element={<UserProfile />} />
        </Route>
        
        {/* Catch all - redirect to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
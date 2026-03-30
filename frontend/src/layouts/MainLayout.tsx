import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import ProgressBar from '../components/ProgressBar';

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

const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  // Check if user is logged in and redirect if not
  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = getCurrentUser();
    
    console.log('MainLayout - Checking auth:', {
      hasToken: !!token,
      user: user,
      userRole: user?.role
    });
    
    if (!token) {
      console.log('No token, redirecting to login');
      navigate('/login');
      return;
    }
    
    // If user is admin but trying to access user routes, redirect to admin dashboard
    if (user?.role === 'admin') {
      console.log('Admin trying to access user layout, redirecting to admin dashboard');
      navigate('/admin/dashboard');
      return;
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gray-100">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <ProgressBar />
      
      {/* Main content wrapper - starts after progress bar */}
      <div className="relative pt-[12rem]">
        <div className="flex min-h-[calc(100vh-9rem)]">
          <Sidebar isOpen={sidebarOpen} currentPath={location.pathname} />
          <main className={`flex-1 transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-0'}`}>
            <div className="p-6">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default MainLayout;
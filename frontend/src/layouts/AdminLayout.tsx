import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  BarChart3, 
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
  User,
} from 'lucide-react';
import { removeAuthToken } from '../services/api';
import NotificationBell from '../components/NotificationBell';

// Logo Component
const NICLogo: React.FC<{ showText?: boolean; className?: string }> = ({ showText = true, className = '' }) => {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img
        src="/assets/nic-logo.png"
        alt="National Insurance Commission"
        className="h-10 w-auto"
        onError={(e) => {
          e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect width="100" height="100" fill="%237c3aed"/%3E%3Ctext x="50" y="67" font-size="40" text-anchor="middle" fill="white" font-weight="bold"%3ENIC%3C/text%3E%3C/svg%3E';
        }}
      />
      {showText && (
        <div className="hidden sm:block">
          <h1 className="text-lg font-bold text-nic-700 dark:text-nic-400">
            National Insurance Commission
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Application Management System
          </p>
        </div>
      )}
    </div>
  );
};

// Helper function to get current user (sessionStorage first, then localStorage)
const getCurrentUser = () => {
  // Try sessionStorage first (tab-specific)
  const sessionUser = sessionStorage.getItem('currentUser');
  if (sessionUser) {
    return JSON.parse(sessionUser);
  }
  // Fallback to localStorage
  const localUser = localStorage.getItem('currentUser');
  if (localUser) {
    const user = JSON.parse(localUser);
    // Store in sessionStorage for this tab
    sessionStorage.setItem('currentUser', JSON.stringify(user));
    return user;
  }
  return null;
};

const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Get current user with tab-specific storage
  const [user, setUser] = useState(getCurrentUser());

  // Listen for storage changes from other tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'currentUser') {
        // Update user when localStorage changes from another tab
        const updatedUser = getCurrentUser();
        setUser(updatedUser);
        console.log('User updated from storage change:', updatedUser);
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Check if user is admin - redirect if not
  useEffect(() => {
    const token = localStorage.getItem('token');
    const currentUser = getCurrentUser();
    
    console.log('AdminLayout - User role check:', {
      hasToken: !!token,
      userData: currentUser,
      userRole: currentUser?.role
    });
    
    if (!token) {
      console.log('No token found, redirecting to login');
      navigate('/login', { replace: true });
      return;
    }
    
    if (!currentUser || currentUser.role !== 'admin') {
      console.log('User is not admin, redirecting to user dashboard');
      navigate('/personal-details', { replace: true });
      return;
    }
  }, [navigate]);

  const menuItems = [
    { path: '/admin/dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { path: '/admin/users', name: 'Users', icon: Users },
    { path: '/admin/reports', name: 'Reports', icon: BarChart3 },
    { path: '/admin/notifications', name: 'Notifications', icon: Bell },
  ];

  const handleLogout = () => {
    removeAuthToken();
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleProfileSettings = () => {
    setUserMenuOpen(false);
    navigate('/admin/profile');
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white dark:bg-gray-800 shadow-md z-50 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3">
          <div className="flex items-center space-x-2 sm:space-x-4">
            {/* Sidebar Toggle */}
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? (
                <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              ) : (
                <Menu className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              )}
            </button>
            <NICLogo showText={true} />
          </div>

          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            <NotificationBell />
            
            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center space-x-2 sm:space-x-3 px-2 sm:px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <div className="w-8 h-8 bg-nic-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                  {user?.full_name?.charAt(0)?.toUpperCase() || 'A'}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {user?.full_name || 'Admin'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Administrator
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50 overflow-hidden">
                    {/* Profile Settings */}
                    <button
                      onClick={handleProfileSettings}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      Profile Settings
                    </button>

                    {/* Logout */}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border-t border-gray-100 dark:border-gray-700 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-[73px] bottom-0 bg-white dark:bg-gray-800 shadow-lg transition-all duration-300 z-20 border-r border-gray-200 dark:border-gray-700 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        <nav className="p-4">
          <div className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all
                    ${isActive 
                      ? 'bg-nic-50 dark:bg-nic-900/30 text-nic-700 dark:text-nic-400' 
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                    }
                    ${!sidebarOpen ? 'justify-center' : ''}
                  `}
                  title={!sidebarOpen ? item.name : ''}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-nic-700 dark:text-nic-400' : 'text-gray-500 dark:text-gray-400'}`} />
                  {sidebarOpen && <span className="text-sm font-medium">{item.name}</span>}
                </button>
              );
            })}
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <main
        className={`pt-24 pb-8 px-4 sm:px-6 transition-all duration-300 ${
          sidebarOpen ? 'ml-64' : 'ml-20'
        }`}
      >
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
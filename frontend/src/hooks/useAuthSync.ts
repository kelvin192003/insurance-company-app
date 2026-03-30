import { useEffect, useState } from 'react';

export const useAuthSync = () => {
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    // Check if we're in a tab that has the latest data
    const checkAuth = () => {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('currentUser');
      
      if (storedToken && storedUser) {
        const userData = JSON.parse(storedUser);
        
        // Get tab ID from session storage
        const tabId = sessionStorage.getItem('tabId');
        const currentTabId = Math.random().toString(36).substring(7);
        
        if (!tabId) {
          sessionStorage.setItem('tabId', currentTabId);
        }
        
        setToken(storedToken);
        setUser(userData);
      } else {
        setToken(null);
        setUser(null);
      }
    };

    // Check on mount
    checkAuth();

    // Listen for storage changes (when other tabs update localStorage)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'token' || e.key === 'currentUser') {
        console.log('Storage changed in another tab, updating...');
        checkAuth();
        
        // Optionally reload the page to ensure all data is fresh
        if (e.key === 'currentUser') {
          window.location.reload();
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  return { user, token };
};
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, setAuthToken } from '../services/api';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const result = await api.login({ email, password });
      
      if (result.token) {
        setAuthToken(result.token);
        
        // Store token in localStorage (shared across tabs for API calls)
        localStorage.setItem('token', result.token);
        
        // IMPORTANT: Store user data ONLY in sessionStorage (tab-specific)
        // This prevents admin and user data from mixing across tabs
        sessionStorage.setItem('currentUser', JSON.stringify(result.user));
        
        // DO NOT store user data in localStorage - remove if exists
        localStorage.removeItem('currentUser');
        
        console.log('Login successful:', result.user);
        console.log('User role:', result.user.role);
        console.log('User stored in sessionStorage (tab-specific)');
        
        // Redirect based on user role
        if (result.user.role === 'admin') {
          navigate('/admin/dashboard');
        } else {
          navigate('/personal-details');
        }
      } else {
        setError(result.message || 'Login failed');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full">
        {/* Logo Section */}
        <div className="flex justify-center mb-6">
          <img
            src="/assets/nic-logo.png"
            alt="National Insurance Commission"
            className="h-28 w-auto"
            onError={(e) => {
              e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect width="100" height="100" fill="%237c3aed"/%3E%3Ctext x="50" y="67" font-size="40" text-anchor="middle" fill="white" font-weight="bold"%3ENIC%3C/text%3E%3C/svg%3E';
            }}
          />
        </div>
        
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-purple-900">National Insurance Commission</h1>
          <p className="text-gray-500 text-sm mt-2">Sign in to your account</p>
        </div>
        
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4">
            {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
              placeholder="john@example.com"
              required
            />
          </div>
          
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
              placeholder="••••••••"
              required
            />
          </div>
          
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-purple-500 text-white py-2 rounded-lg hover:bg-purple-900 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        
        <p className="text-center text-gray-600 mt-4">
          Don't have an account?{' '}
          <Link to="/register" className="text-purple-800 hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
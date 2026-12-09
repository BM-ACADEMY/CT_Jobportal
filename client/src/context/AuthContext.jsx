import { trackEvent, getUtm } from '../utils/analytics';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';

const AuthContext = createContext();

// Ad events for a completed sign-up: CompleteRegistration for everyone, plus StudentRegistration or
// CompanyRegistration so each shows separately in Meta Events Manager.
const PENDING_SIGNUP = 'vv_pending_signup';
const trackSignUp = (role) => {
  trackEvent('sign_up', { method: 'email', role });
  if (role === 'jobseeker') trackEvent('student_registered', { role });
  else if (role === 'company' || role === 'recruiter') trackEvent('company_registered', { role });
};
const API_URL = `${import.meta.env.VITE_API_BASE_URL}/auth`;

const getRoleRoute = (role) => {
  const routes = { admin: '/admin/dashboard', subadmin: '/subadmin', recruiter: '/company/dashboard', company: '/company/dashboard', jobseeker: '/candidate', org_employee: '/employee', college: '/college/dashboard', drive_incharge: '/incharge' };
  return routes[role] || '/candidate';
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  const setTokenAndHeader = (newToken) => {
    if (newToken) {
      localStorage.setItem('token', newToken);
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
      setTokenState(newToken);
    } else {
      localStorage.removeItem('token');
      delete axios.defaults.headers.common['Authorization'];
      setTokenState(null);
    }
  };

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const storedToken = localStorage.getItem('token');
    if (storedUser && storedToken) {
      try {
        // Hydrate immediately from localStorage so the UI doesn't flash
        setUser(JSON.parse(storedUser));
        setTokenState(storedToken);
        axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
        // Then sync from server — this triggers ensureFreePlan for users with no subscription
        axios.get(`${import.meta.env.VITE_API_BASE_URL}/auth/me`)
          .then(res => {
            setUser(res.data);
            localStorage.setItem('user', JSON.stringify(res.data));
          })
          .catch((err) => {
            // Only clear session if token is explicitly invalid/expired (401 or 403)
            if (err.response && (err.response.status === 401 || err.response.status === 403)) {
              localStorage.removeItem('user');
              setTokenAndHeader(null);
              setUser(null);
            }
          })
          .finally(() => setLoading(false));
        return;
      } catch (err) {
        console.error('Error parsing stored user:', err);
        localStorage.removeItem('user');
        setTokenAndHeader(null);
      }
    }
    setLoading(false);
  }, []);

  // Saves a skill assessment taken before login/signup, and tells the caller where to
  // send the user next: back to their results (not the role dashboard) once it's saved,
  // or a message telling them how to find it themselves if the save didn't go through.
  const processPendingAssessment = async (role) => {
    const pending = localStorage.getItem('pendingAssessment');
    if (!pending) return {};

    if (role !== 'jobseeker') {
      // Assessment results only live on job seeker accounts — nothing to attach.
      localStorage.removeItem('pendingAssessment');
      return {};
    }

    try {
      const assessment = JSON.parse(pending);
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/skill-tests/save`, assessment);
      localStorage.removeItem('pendingAssessment');
      return { redirect: '/candidate/skill-tests' };
    } catch (err) {
      console.error('Error saving pending assessment:', err);
      if (err.response?.data?.code === 'PHONE_REQUIRED') return { msg: 'Please add your mobile number in your profile, then take the test again to save your score.' };
      return { msg: 'Please open Skill Tests from your dashboard to see your marks.' };
    }
  };

  const login = useCallback(async (email, password, turnstileToken) => {
    try {
      const res = await axios.post(`${API_URL}/login`, { email, password, ...(turnstileToken ? { turnstileToken } : {}) });
      
      if (res.data.requireOtp) {
        return { success: true, requireOtp: true, email: res.data.email, msg: res.data.msg };
      }

      const { user, token: resToken } = res.data;
      // No sign_up here: a login is not a registration (it used to count every login as CompleteRegistration).
      setUser(user);
      localStorage.setItem('user', JSON.stringify(user));
      setTokenAndHeader(resToken);
      const assessment = await processPendingAssessment(user.role);
      if (assessment.msg) toast.info(assessment.msg);
      return { success: true, redirect: assessment.redirect || getRoleRoute(user.role) };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Login failed' };
    }
  }, []);

  const adminLogin = useCallback(async (email, password) => {
    try {
      const ADMIN_API_URL = `${import.meta.env.VITE_API_BASE_URL}/admin`;
      const res = await axios.post(`${ADMIN_API_URL}/login`, { email, password });
      
      if (res.data.require2FA) {
        return { success: true, require2FA: true, adminId: res.data.adminId };
      }
      
      const { user, token: resToken } = res.data;
      setUser(user);
      localStorage.setItem('user', JSON.stringify(user));
      setTokenAndHeader(resToken);
      return { success: true, redirect: getRoleRoute(user.role) };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Admin login failed' };
    }
  }, []);

  const verifyAdminOtp = useCallback(async (adminId, otp) => {
    try {
      const ADMIN_API_URL = `${import.meta.env.VITE_API_BASE_URL}/admin`;
      const res = await axios.post(`${ADMIN_API_URL}/login-verify-otp`, { adminId, otp });
      const { user, token: resToken } = res.data;
      setUser(user);
      localStorage.setItem('user', JSON.stringify(user));
      setTokenAndHeader(resToken);
      return { success: true, redirect: getRoleRoute(user.role) };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Invalid or expired OTP' };
    }
  }, []);

  const register = useCallback(async (userData) => {
    try {
      const res = await axios.post(`${API_URL}/register`, { ...userData, utm: getUtm() });

      if (res.data.requireOtp) {
        // The sign-up completes when this email's code is verified (verifyOtp sends the ad event then).
        try { sessionStorage.setItem(PENDING_SIGNUP, JSON.stringify({ email: String(res.data.email || userData.email || '').toLowerCase(), role: userData.role })); } catch { /* storage blocked */ }
        return { success: true, requireOtp: true, email: res.data.email, msg: res.data.msg };
      }

      // Fallback if no OTP required
      const { user, token: resToken } = res.data;
      trackSignUp(user.role);
      setUser(user);
      localStorage.setItem('user', JSON.stringify(user));
      setTokenAndHeader(resToken);
      const assessment = await processPendingAssessment(user.role);
      if (assessment.msg) toast.info(assessment.msg);
      return { success: true, redirect: assessment.redirect || getRoleRoute(user.role) };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Registration failed' };
    }
  }, []);

  const verifyOtp = useCallback(async (email, otp) => {
    try {
      const res = await axios.post(`${API_URL}/verify-otp`, { email, otp });
      const { user, token: resToken } = res.data;
      // Only a sign-up started in this browser counts as a registration (not a login that needed a code).
      try {
        const pending = JSON.parse(sessionStorage.getItem(PENDING_SIGNUP) || 'null');
        if (pending && pending.email === String(email || '').toLowerCase()) {
          trackSignUp(user.role || pending.role);
          sessionStorage.removeItem(PENDING_SIGNUP);
        }
      } catch { /* storage blocked: no ad event, sign-up still works */ }
      setUser(user);
      localStorage.setItem('user', JSON.stringify(user));
      setTokenAndHeader(resToken);
      const assessment = await processPendingAssessment(user.role);
      if (assessment.msg) toast.info(assessment.msg);
      return { success: true, redirect: assessment.redirect || getRoleRoute(user.role) };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Invalid or expired OTP' };
    }
  }, []);

  const forgotPassword = async (email) => {
    try {
      const res = await axios.post(`${API_URL}/forgot-password`, { email });
      return { success: true, msg: res.data.msg };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Failed to send reset email' };
    }
  };
  
  const resetPassword = async (email, otp, newPassword) => {
    try {
      const res = await axios.post(`${API_URL}/reset-password`, { email, otp, newPassword });
      return { success: true, msg: res.data.msg };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Failed to reset password. OTP may be invalid.' };
    }
  };

  const resendOtp = async (email) => {
    try {
      const res = await axios.post(`${API_URL}/resend-otp`, { email });
      return { success: true, msg: res.data.msg };
    } catch (err) {
      return { success: false, msg: err.response?.data?.msg || 'Failed to resend OTP' };
    }
  };

  const completeSocialLogin = useCallback(async (token, userData) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    setTokenAndHeader(token);
    const assessment = await processPendingAssessment(userData.role);
    if (assessment.msg) toast.info(assessment.msg);
    return { success: true, redirect: assessment.redirect || getRoleRoute(userData.role) };
  }, []);

  const updateUser = useCallback((newData) => {
    setUser(prevUser => {
      const updatedUser = { ...prevUser, ...newData };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });
  }, []);

  const logout = useCallback(() => {
    axios.post(`${API_URL}/logout`).catch(() => {});
    setUser(null);
    localStorage.removeItem('user');
    setTokenAndHeader(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/auth/me`);
      setUser(res.data);
      localStorage.setItem('user', JSON.stringify(res.data));
    } catch (err) {
      console.error('Error refreshing user:', err);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, loading, token, login, adminLogin, verifyAdminOtp, register, verifyOtp, 
      forgotPassword, resetPassword, logout, completeSocialLogin, refreshUser, updateUser, resendOtp
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

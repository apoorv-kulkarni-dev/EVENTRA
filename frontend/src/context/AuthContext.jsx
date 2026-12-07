import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { API_BASE } from '../config';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { getSafeAuthOrigin } from '../utils/network';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // Regular Student User State
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('evntra_student_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [userToken, setUserToken] = useState(() => {
    return localStorage.getItem('evntra_student_token') || null;
  });

  // Owner / Faculty Admin State
  const [ownerUser, setOwnerUser] = useState(() => {
    try {
      const saved = localStorage.getItem('evntra_owner_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [ownerToken, setOwnerToken] = useState(() => {
    return localStorage.getItem('evntra_owner_token') || null;
  });

  const [passwordRecoveryActive, setPasswordRecoveryActive] = useState(false);
  const [oauthError, setOauthError] = useState('');
  const [loading, setLoading] = useState(true);

  const clearOauthError = useCallback(() => setOauthError(''), []);

  const persistStudent = useCallback((userData, token) => {
    setUser(userData);
    setUserToken(token);
    localStorage.setItem('evntra_student_user', JSON.stringify(userData));
    localStorage.setItem('evntra_student_token', token);
  }, []);

  const persistOwner = useCallback((ownerData, token) => {
    setOwnerUser(ownerData);
    setOwnerToken(token);
    localStorage.setItem('evntra_owner_user', JSON.stringify(ownerData));
    localStorage.setItem('evntra_owner_token', token);
  }, []);

  const logoutUser = useCallback(async () => {
    setUser(null);
    setUserToken(null);
    localStorage.removeItem('evntra_student_user');
    localStorage.removeItem('evntra_student_token');
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut cleanup errors
      }
    }
  }, []);

  const logoutOwner = useCallback(async () => {
    setOwnerUser(null);
    setOwnerToken(null);
    localStorage.removeItem('evntra_owner_user');
    localStorage.removeItem('evntra_owner_token');
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut cleanup errors
      }
    }
  }, []);

  // Verify persisted JWT tokens and listen to Supabase Auth state (including Google OAuth callbacks)
  useEffect(() => {
    let isMounted = true;
    let subscription = null;

    const cleanOAuthParamsIfRoot = () => {
      if (typeof window === 'undefined') return;
      const { pathname, search, hash } = window.location;
      if (pathname.startsWith('/verify') || pathname.startsWith('/reset-password')) return;
      if (search.includes('code=') || search.includes('error=') || hash.includes('access_token=') || hash.includes('error=')) {
        window.history.replaceState({}, document.title, pathname || '/');
      }
    };

    const syncSupabaseSession = async (session) => {
      if (!session?.access_token || !isMounted) return;
      try {
        let resolvedUser = null;
        try {
          const res = await fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${session.access_token}` }
          });
          if (res.ok) {
            const data = await res.json();
            resolvedUser = data?.user || null;
          }
        } catch {
          // Fall back to direct Supabase profile lookup below
        }

        if (!resolvedUser && session.user?.id && supabase) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, name, email, role, roll, dept, phone')
            .eq('id', session.user.id)
            .maybeSingle();

          if (profile) {
            resolvedUser = {
              id: String(profile.id),
              _id: String(profile.id),
              email: profile.email || session.user.email,
              role: profile.role || 'user',
              name: profile.name || session.user.user_metadata?.full_name || session.user.email,
              roll: profile.roll || '',
              dept: profile.dept || '',
              phone: profile.phone || ''
            };
          }
        }

        if (!isMounted || !resolvedUser) return;

        const oauthPortal =
          typeof window !== 'undefined' ? sessionStorage.getItem('evntra_oauth_portal') : null;
        const onOwnerRoute =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/owner');
        const requestedOwnerPortal = oauthPortal === 'owner' || onOwnerRoute;

        if (requestedOwnerPortal && resolvedUser.role !== 'owner') {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('evntra_oauth_portal');
          }
          await supabase.auth.signOut().catch(() => {});
          if (isMounted) {
            setOauthError('Access denied: Only authorized Owner accounts can sign in to the Owner Portal.');
          }
          cleanOAuthParamsIfRoot();
          return;
        }

        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('evntra_oauth_portal');
        }

        if (resolvedUser.role === 'owner') {
          persistOwner({ ...resolvedUser, college: 'ZEAL Zibacar' }, session.access_token);
        } else if (resolvedUser.role === 'user') {
          persistStudent(resolvedUser, session.access_token);
        }
        cleanOAuthParamsIfRoot();
      } catch {
        // Ignore background sync errors
      }
    };

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
      const urlErr =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (urlErr) {
        setOauthError(decodeURIComponent(urlErr.replace(/\+/g, ' ')));
        cleanOAuthParamsIfRoot();
      }
    }

    if (isSupabaseConfigured && supabase) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (!isMounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecoveryActive(true);
        }
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') && session?.access_token) {
          syncSupabaseSession(session);
        }
      });
      subscription = data?.subscription || null;
    }

    const verifySessions = async () => {
      const storedUserToken = localStorage.getItem('evntra_student_token');
      const storedOwnerToken = localStorage.getItem('evntra_owner_token');
      const tasks = [];

      if (storedUserToken) {
        tasks.push(
          fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${storedUserToken}` }
          })
            .then(async (res) => {
              if (!res.ok) throw new Error('Invalid student session');
              const data = await res.json();
              if (!data.user || data.user.role !== 'user') {
                throw new Error('Role mismatch');
              }
              if (isMounted) {
                persistStudent(data.user, storedUserToken);
              }
            })
            .catch(() => {
              if (isMounted) {
                setUser(null);
                setUserToken(null);
                localStorage.removeItem('evntra_student_user');
                localStorage.removeItem('evntra_student_token');
              }
            })
        );
      } else if (user) {
        localStorage.removeItem('evntra_student_user');
        setUser(null);
      }

      if (storedOwnerToken) {
        tasks.push(
          fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${storedOwnerToken}` }
          })
            .then(async (res) => {
              if (!res.ok) throw new Error('Invalid owner session');
              const data = await res.json();
              if (!data.user || data.user.role !== 'owner') {
                throw new Error('Owner privileges required');
              }
              if (isMounted) {
                persistOwner(data.user, storedOwnerToken);
              }
            })
            .catch(() => {
              if (isMounted) {
                setOwnerUser(null);
                setOwnerToken(null);
                localStorage.removeItem('evntra_owner_user');
                localStorage.removeItem('evntra_owner_token');
              }
            })
        );
      } else if (ownerUser) {
        localStorage.removeItem('evntra_owner_user');
        setOwnerUser(null);
      }

      if (isSupabaseConfigured && supabase) {
        tasks.push(
          supabase.auth
            .getSession()
            .then(async ({ data }) => {
              if (data?.session) {
                await syncSupabaseSession(data.session);
              }
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
      if (isMounted) {
        setLoading(false);
      }
    };

    verifySessions();

    return () => {
      isMounted = false;
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  // 1. Regular Student Registration
  const registerUser = async (studentData) => {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentData)
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Registration failed' };
      }

      if (data.requiresEmailVerification) {
        return {
          success: true,
          requiresEmailVerification: true,
          message: data.message || 'Account created! Please confirm your email before signing in.'
        };
      }

      if (!data.token || data.user?.role !== 'user') {
        return { success: false, message: 'Invalid student account role' };
      }

      persistStudent(data.user, data.token);
      return { success: true, user: data.user, token: data.token };
    } catch {
      return { success: false, message: 'Server connection error. Make sure backend is running.' };
    }
  };

  // 2. Regular Student Login
  const loginUser = async (email, password) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Login failed' };
      }

      if (!data.token || data.user?.role !== 'user') {
        return {
          success: false,
          message: 'Access denied: Please use the Owner Portal for administrative accounts.'
        };
      }

      persistStudent(data.user, data.token);
      return { success: true, user: data.user, token: data.token };
    } catch {
      return { success: false, message: 'Server connection error. Make sure backend is running.' };
    }
  };

  // 3. Owner / Faculty Admin Login
  const loginOwner = async (identifier, password) => {
    try {
      const res = await fetch(`${API_BASE}/auth/owner-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Owner authentication failed' };
      }

      if (!data.token || data.user?.role !== 'owner') {
        return { success: false, message: 'Access denied: Owner administrative privileges required.' };
      }

      persistOwner(data.user, data.token);
      return { success: true, user: data.user, token: data.token };
    } catch {
      return { success: false, message: 'Server connection error. Make sure backend is running.' };
    }
  };

  // 4. Request Password Reset (works with Supabase Auth or Express Reset Token)
  const requestPasswordReset = async (emailOrIdentifier) => {
    const clean = (emailOrIdentifier || '').trim();
    if (!clean) {
      return { success: false, message: 'Please enter your email address.' };
    }

    const redirectTo =
      typeof window !== 'undefined' ? `${getSafeAuthOrigin()}/reset-password` : undefined;

    // Prefer client-side Supabase Auth recovery email when configured
    if (isSupabaseConfigured && supabase) {
      try {
        const targetEmail = clean.toLowerCase() === 'cr7' ? 'apoorvkulkarni57@gmail.com' : clean.toLowerCase();
        const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, { redirectTo });
        if (error) {
          return { success: false, message: error.message };
        }
        return {
          success: true,
          message: `Password reset email sent to ${targetEmail}. Check your inbox and open the reset link.`
        };
      } catch {
        return { success: false, message: 'Failed to send password reset email via Supabase.' };
      }
    }

    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, redirectTo })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Failed to generate reset link' };
      }
      return {
        success: true,
        message: data.message,
        devResetPath: data.devResetPath || null
      };
    } catch {
      return { success: false, message: 'Server connection error. Make sure backend is running.' };
    }
  };

  // 5. Confirm Password Reset
  const confirmPasswordReset = async ({ token, email, newPassword }) => {
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long.' };
    }

    if (isSupabaseConfigured && supabase && passwordRecoveryActive) {
      try {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          return { success: false, message: error.message };
        }
        setPasswordRecoveryActive(false);
        return {
          success: true,
          message: 'Password updated successfully in Supabase! You can now sign in.'
        };
      } catch {
        return { success: false, message: 'Failed to update Supabase password.' };
      }
    }

    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Failed to reset password' };
      }
      return { success: true, message: data.message, role: data.role };
    } catch {
      return { success: false, message: 'Server connection error. Make sure backend is running.' };
    }
  };

  // 6. Update Logged-in Student Profile
  const updateProfile = async (updates) => {
    const activeToken = userToken || ownerToken;
    if (!activeToken) {
      return { success: false, message: 'Not authenticated' };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Failed to update profile' };
      }
      if (data.user?.role === 'owner') {
        persistOwner({ ...ownerUser, ...data.user }, activeToken);
      } else {
        persistStudent(data.user, activeToken);
      }
      return { success: true, user: data.user, message: data.message };
    } catch {
      return { success: false, message: 'Server connection error.' };
    }
  };

  // 7. Change Password While Logged In
  const changePassword = async (currentPassword, newPassword) => {
    const activeToken = userToken || ownerToken;
    if (!activeToken) {
      return { success: false, message: 'Not authenticated' };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Failed to change password' };
      }
      return { success: true, message: data.message };
    } catch {
      return { success: false, message: 'Server connection error.' };
    }
  };

  // 8. Google OAuth Sign-In via Supabase Auth (strict portal-aware RBAC enforcement)
  const loginWithGoogle = async (portal = 'user') => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        message: 'Google Sign-In requires Supabase URL & Anon Key in frontend/.env.'
      };
    }

    setOauthError('');
    try {
      const targetPortal = portal === 'owner' ? 'owner' : 'user';
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('evntra_oauth_portal', targetPortal);
      }
      const targetPath = targetPortal === 'owner' ? '/owner/login' : '/';
      const redirectTo = typeof window !== 'undefined' ? `${getSafeAuthOrigin()}${targetPath}` : undefined;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account'
          }
        }
      });

      if (error) {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('evntra_oauth_portal');
        }
        const rawMsg = error.message || 'Google authentication failed';
        const friendly = /provider is not enabled|unsupported provider/i.test(rawMsg)
          ? 'Google login is not enabled in Supabase Dashboard yet. Enable Google under Authentication → Sign In / Providers → Google and add your Google Client ID & Secret.'
          : rawMsg;
        return { success: false, message: friendly };
      }

      return { success: true, url: data?.url || null };
    } catch {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('evntra_oauth_portal');
      }
      return { success: false, message: 'Failed to launch Google Sign-In.' };
    }
  };

  const isUserAuthenticated = Boolean(user && userToken && user.role === 'user');
  const isOwnerAuthenticated = Boolean(ownerUser && ownerToken && ownerUser.role === 'owner');

  return (
    <AuthContext.Provider
      value={{
        user,
        userToken,
        isUserAuthenticated,
        registerUser,
        loginUser,
        loginWithGoogle,
        logoutUser,

        ownerUser,
        ownerToken,
        isOwnerAuthenticated,
        loginOwner,
        logoutOwner,

        requestPasswordReset,
        confirmPasswordReset,
        passwordRecoveryActive,
        updateProfile,
        changePassword,

        oauthError,
        clearOauthError,
        isSupabaseConfigured,
        loading
      }}
    >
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

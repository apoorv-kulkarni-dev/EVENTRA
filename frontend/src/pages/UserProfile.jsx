import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventsContext';
import PasswordInput from '../components/PasswordInput';
import {
  User,
  Mail,
  Hash,
  BookOpen,
  Phone,
  Lock,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Ticket,
  Save
} from 'lucide-react';

const UserProfile = () => {
  const { user, updateProfile, changePassword } = useAuth();
  const { userBookings } = useEvents();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    roll: user?.roll || '',
    dept: user?.dept || 'MCA Department',
    phone: user?.phone || ''
  });
  const [profileMsg, setProfileMsg] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [pwMsg, setPwMsg] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        roll: user.roll || '',
        dept: user.dept || 'MCA Department',
        phone: user.phone || ''
      });
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    const res = await updateProfile(profileForm);
    setSavingProfile(false);
    setProfileMsg({
      type: res.success ? 'success' : 'error',
      text: res.message
    });
  };

  const handlePwSubmit = async (e) => {
    e.preventDefault();
    setPwMsg(null);

    if (pwForm.newPassword.length < 6) {
      setPwMsg({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setSavingPw(true);
    const res = await changePassword(pwForm.currentPassword, pwForm.newPassword);
    setSavingPw(false);

    setPwMsg({
      type: res.success ? 'success' : 'error',
      text: res.message
    });
    if (res.success) {
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    }
  };

  return (
    <div className="user-bookings-container">
      <div className="page-header-row">
        <div>
          <Link to="/" className="back-link">
            <ArrowLeft size={16} />
            <span>Back to Campus Catalog</span>
          </Link>
          <h1 className="page-title">Student Profile &amp; Security</h1>
          <p className="page-subtitle">
            Manage your ZEAL Zibacar student credentials and password settings.
          </p>
        </div>

        <Link to="/bookings" className="passes-count-badge" style={{ textDecoration: 'none' }}>
          <Ticket size={18} style={{ color: 'var(--brand-light)' }} />
          <span>{userBookings.length} Active Passes</span>
        </Link>
      </div>

      <div className="profile-grid">
        {/* Profile Details Card */}
        <div className="profile-card">
          <h2 className="profile-card-title">
            <User size={18} style={{ color: 'var(--brand-light)' }} />
            <span>Academic Details</span>
          </h2>

          {profileMsg && (
            <div className={`alert-box ${profileMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {profileMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit}>
            <div className="form-group">
              <label className="form-label">
                <Mail size={14} />
                <span>College Email (Verified)</span>
              </label>
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                className="form-control"
                style={{ opacity: 0.7 }}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <User size={14} />
                <span>Full Name *</span>
              </label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="form-control"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  <Hash size={14} />
                  <span>Roll / PRN Number</span>
                </label>
                <input
                  type="text"
                  value={profileForm.roll}
                  onChange={(e) => setProfileForm({ ...profileForm, roll: e.target.value })}
                  className="form-control"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <Phone size={14} />
                  <span>Mobile Number</span>
                </label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="form-control"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                <BookOpen size={14} />
                <span>Department</span>
              </label>
              <select
                value={profileForm.dept}
                onChange={(e) => setProfileForm({ ...profileForm, dept: e.target.value })}
                className="form-control"
              >
                <option value="MCA Department">MCA Department</option>
                <option value="MBA Department">MBA Department</option>
                <option value="MCA Cloud & AI">MCA Cloud &amp; AI</option>
                <option value="MCA Data Science">MCA Data Science</option>
                <option value="Computer Applications">Computer Applications</option>
                <option value="Other ZEAL Campus">Other ZEAL Campus</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              <Save size={15} />
              <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
            </button>
          </form>
        </div>

        {/* Password Change Card */}
        <div className="profile-card">
          <h2 className="profile-card-title">
            <Lock size={18} style={{ color: 'var(--accent-cyan)' }} />
            <span>Change Password</span>
          </h2>

          {pwMsg && (
            <div className={`alert-box ${pwMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {pwMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{pwMsg.text}</span>
            </div>
          )}

          <form onSubmit={handlePwSubmit}>
            <div className="form-group">
              <label className="form-label">
                <Lock size={14} />
                <span>Current Password *</span>
              </label>
              <PasswordInput
                name="currentPassword"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                placeholder="Enter current password"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <Lock size={14} />
                <span>New Password *</span>
              </label>
              <PasswordInput
                name="newPassword"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                placeholder="Min 6 characters"
                minLength={6}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <Lock size={14} />
                <span>Confirm New Password *</span>
              </label>
              <PasswordInput
                name="confirmPassword"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                placeholder="Re-enter new password"
                minLength={6}
              />
            </div>

            <button type="submit" className="btn btn-outline" disabled={savingPw}>
              <Lock size={15} />
              <span>{savingPw ? 'Updating Password...' : 'Update Account Password'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { getStatusBadgeClass } from '../../../utils/formatters.ts';
import { TwoFactorSettings } from './TwoFactorSettings.tsx';
import styles from './ProfileView.module.css';

export function ProfileView() {
    const { auth, refreshAuth } = useAuth();
    const message = GetQuickMessageContext();

    // Profile info state
    const [name, setName] = useState(auth.user || '');
    const [email, setEmail] = useState(auth.email || '');
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileError, setProfileError] = useState('');

    // Password change state
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [pwdSaving, setPwdSaving] = useState(false);
    const [pwdError, setPwdError] = useState('');

    useEffect(() => {
        setName(auth.user || '');
        setEmail(auth.email || '');
    }, [auth.user, auth.email]);

    const handleProfileSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setProfileError('');
        setProfileSaving(true);
        try {
            const res = await fetch('/api/User/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ name, email })
            });
            if (res.ok) {
                await refreshAuth();
                message?.('Profile updated successfully!');
            } else {
                const text = await res.text();
                setProfileError(text || 'Failed to update profile.');
            }
        } catch {
            setProfileError('Network error while updating profile.');
        } finally {
            setProfileSaving(false);
        }
    };

    const handlePasswordSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setPwdError('');
        if (newPassword !== confirmPassword) {
            setPwdError('New passwords do not match.');
            return;
        }
        setPwdSaving(true);
        try {
            const res = await fetch('/api/User/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ currentPassword, newPassword })
            });
            if (res.ok) {
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                message?.('Password changed successfully!');
            } else {
                const text = await res.text();
                setPwdError(text || 'Failed to change password.');
            }
        } catch {
            setPwdError('Network error while changing password.');
        } finally {
            setPwdSaving(false);
        }
    };

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        My Profile
                        <span className={`status-badge ${getStatusBadgeClass(auth.role)}`}>{auth.role}</span>
                    </h2>
                </div>
            </div>

            <div className={styles.profileGrid}>
                <div className="form-card" style={{ marginTop: 0, maxWidth: 'none' }}>
                    <div className="form-card-header">
                        <div>
                            <h3 style={{ margin: 0 }}>Account Information</h3>
                            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                Update your display username and email address.
                            </p>
                        </div>
                    </div>
                    <form className="form-container" onSubmit={handleProfileSave}>
                        <div className="form-field full-width">
                            <label htmlFor="prof-name">Username</label>
                            <input
                                id="prof-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                disabled={profileSaving}
                            />
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="prof-email">Email</label>
                            <input
                                id="prof-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@company.com"
                                disabled={profileSaving}
                            />
                        </div>
                        {profileError && <div className="error-message">{profileError}</div>}
                        <div className="form-actions">
                            <button type="submit" disabled={profileSaving}>
                                {profileSaving ? 'Saving...' : 'Update Profile'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="form-card" style={{ marginTop: 0, maxWidth: 'none' }}>
                    <div className="form-card-header">
                        <div>
                            <h3 style={{ margin: 0 }}>Change Password</h3>
                            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                Choose a strong password to keep your CRM account secure.
                            </p>
                        </div>
                    </div>
                    <form className="form-container" onSubmit={handlePasswordSave}>
                        <div className="form-field full-width">
                            <label htmlFor="cur-pwd">Current Password</label>
                            <input
                                id="cur-pwd"
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                required
                                disabled={pwdSaving}
                            />
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="new-pwd">New Password</label>
                            <input
                                id="new-pwd"
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                                minLength={4}
                                disabled={pwdSaving}
                            />
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="conf-pwd">Confirm New Password</label>
                            <input
                                id="conf-pwd"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                disabled={pwdSaving}
                            />
                        </div>
                        {pwdError && <div className="error-message">{pwdError}</div>}
                        <div className="form-actions">
                            <button type="submit" disabled={pwdSaving}>
                                {pwdSaving ? 'Updating...' : 'Change Password'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <TwoFactorSettings />
        </div>
    );
}

export default ProfileView;

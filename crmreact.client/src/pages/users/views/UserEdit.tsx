import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { UserModel } from '../models/User.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { useAuth } from '../../../context/AuthContext.tsx';
import { USER_ROLES, formatDateTime } from '../../../utils/formatters.ts';

export function UserEdit() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();
    const { isAdmin } = useAuth();

    const [user, setUser] = useState<UserModel>();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('User');
    const [isActive, setIsActive] = useState(true);
    const [password, setPassword] = useState('');

    const [isLoading, setIsLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!id || id.toLowerCase() === 'new') {
            setUser(undefined);
            setName('');
            setEmail('');
            setRole('User');
            setIsActive(true);
            setPassword('');
            setIsLoading(false);
            setNotFound(false);
            return;
        }

        setIsLoading(true);
        setNotFound(false);
        fetch(`/api/User/${id}`)
            .then(async (res) => {
                if (res.ok) {
                    const data: UserModel = await res.json();
                    setUser(data);
                    setName(data.name || '');
                    setEmail(data.email || '');
                    setRole(data.role || 'User');
                    setIsActive(data.isActive ?? true);
                    setPassword('');
                } else {
                    setNotFound(true);
                }
            })
            .catch(() => setError('Failed to load user.'))
            .finally(() => setIsLoading(false));
    }, [id]);

    const isNew = !user?.id;

    const handleResetTwoFactor = () => {
        if (!user?.id) return;
        confirmDialog({
            title: 'Reset User Two-Factor Authentication',
            message: `Disable TOTP 2FA and clear recovery codes for "${user.name}"? They will be able to sign in with just their password and re-enroll later.`,
            confirmLabel: 'Reset 2FA',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/User/${user.id}/reset-2fa`, { method: 'POST' });
                if (res.ok) {
                    setUser((prev) => prev ? { ...prev, twoFactorEnabled: false } : prev);
                    message?.(`2FA has been reset for ${user.name}.`);
                } else {
                    const text = await res.text();
                    setError(text || 'Failed to reset user 2FA.');
                }
            }
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (isNew && !password.trim()) {
            setError('Password is required when creating a new user.');
            return;
        }

        setIsSaving(true);
        const method = isNew ? 'POST' : 'PUT';

        fetch('/api/User', {
            method,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Id: user?.id ?? '',
                Name: name.trim(),
                Email: email.trim() || null,
                Role: role,
                IsActive: isActive,
                Password: password.trim() || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    message?.(isNew ? 'User created!' : 'User updated!');
                    navigate('/users');
                } else {
                    const text = await res.text();
                    try {
                        const json = JSON.parse(text);
                        setError(json?.detail || json?.title || text || 'Failed to save user.');
                    } catch {
                        setError(text || 'Failed to save user.');
                    }
                }
            })
            .catch(() => setError('Network error while saving user.'))
            .finally(() => setIsSaving(false));
    };

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading user...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={() => navigate('/users')}>Back to Users</button>
                </div>
                <div className="error-message">User could not be found.</div>
            </div>
        );
    }

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={() => navigate('/users')}>← Back to Users</button>
            </div>
            <div className="form-card">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New User' : `Edit User: ${user?.name}`}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Manage credentials, workspace role, and active status.
                        </p>
                    </div>
                    {!isNew && (
                        <div className="header-actions-group">
                            <span className={`status-badge ${user?.twoFactorEnabled ? 'badge-success' : 'badge-neutral'}`}>
                                2FA: {user?.twoFactorEnabled ? 'TOTP Enabled' : 'Off'}
                            </span>
                            {isAdmin && user?.twoFactorEnabled && (
                                <button type="button" className="action-btn-danger" onClick={handleResetTwoFactor}>
                                    Reset User 2FA
                                </button>
                            )}
                        </div>
                    )}
                </div>
                {!isAdmin && (
                    <div className="error-message" style={{ marginBottom: '1rem' }}>
                        Only administrators can create or modify user accounts.
                    </div>
                )}
                <form className="form-container" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label htmlFor="user-name">Username</label>
                        <input
                            id="user-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            disabled={isSaving}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="user-email">Email</label>
                        <input
                            id="user-email"
                            type="email"
                            placeholder="user@company.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            disabled={isSaving}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="user-role">Role</label>
                        <select id="user-role" value={role} onChange={(e) => setRole(e.target.value)} disabled={isSaving}>
                            {USER_ROLES.map((r) => (
                                <option key={r} value={r}>{r}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.55rem 0' }}>
                            <input
                                type="checkbox"
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                                style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                            />
                            Account Active
                        </label>
                    </div>

                    <div className="form-field full-width">
                        <label htmlFor="user-password">
                            {isNew ? 'Password' : 'Reset Password (leave blank to keep current)'}
                        </label>
                        <input
                            id="user-password"
                            type="password"
                            placeholder={isNew ? 'Enter password...' : '••••••••'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required={isNew}
                            disabled={isSaving}
                        />
                    </div>

                    {error && <div className="error-message">{error}</div>}

                    <div className="form-actions">
                        <button type="submit" disabled={isSaving || !isAdmin}>
                            {isSaving ? 'Saving...' : isNew ? 'Create User' : 'Save User'}
                        </button>
                    </div>

                    {!isNew && (
                        <div className="audit-meta" style={{ gridColumn: 'span 2' }}>
                            <span>Created: {formatDateTime(user?.createdAt)}</span>
                            {user?.updatedAt && <span>Updated: {formatDateTime(user.updatedAt)}</span>}
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}

export default UserEdit;

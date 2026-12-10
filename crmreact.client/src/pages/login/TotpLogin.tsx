import React, { useState } from 'react';
import loginStyles from './Login.module.css';
import styles from './TotpLogin.module.css';
import { AuthState } from '../../context/AuthContext.tsx';

export interface TotpLoginProps {
    username: string;
    twoFactorToken: string;
    onSuccess: (auth: AuthState) => void;
    onBack: () => void;
}

export function TotpLogin({ username, twoFactorToken, onSuccess, onBack }: TotpLoginProps) {
    const [code, setCode] = useState('');
    const [useRecoveryCode, setUseRecoveryCode] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!code.trim()) {
            setError(
                useRecoveryCode
                    ? 'Please enter a recovery code.'
                    : 'Please enter the 6-digit code from your authenticator app.'
            );
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await fetch('/api/User/verify-2fa', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    twoFactorToken,
                    code: code.trim()
                })
            });

            if (!response.ok) {
                const msg = await response.text().catch(() => '');
                setError(msg || 'Invalid verification code.');
                return;
            }

            const data = await response.json();
            if (data && data.name) {
                onSuccess({
                    isAuthenticated: true,
                    id: data.id || '',
                    user: data.name,
                    email: data.email || '',
                    role: data.role || 'User',
                    twoFactorEnabled: Boolean(data.twoFactorEnabled),
                    isLoading: false
                });
            } else {
                setError('Verification failed. Please try again.');
            }
        } catch (err) {
            console.error('2FA verification failed', err);
            setError('Failed to connect to authentication server.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleToggleMode = () => {
        setUseRecoveryCode((prev) => !prev);
        setCode('');
        setError(null);
    };

    return (
        <div className={loginStyles.container}>
            <div className={loginStyles.card}>
                <div className={loginStyles.header}>
                    <div className={loginStyles.logo}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                    </div>
                    <h2 className={loginStyles.title}>Two-Factor Verification</h2>
                    <p className={loginStyles.subtitle}>
                        {useRecoveryCode
                            ? `Enter one of your single-use recovery codes for ${username}`
                            : `Enter the 6-digit TOTP code from your authenticator app for ${username}`}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className={loginStyles.form}>
                    <div className="form-field">
                        <label htmlFor="totp-code">
                            {useRecoveryCode ? 'Recovery Code' : 'Authenticator Code'}
                        </label>
                        <input
                            id="totp-code"
                            type="text"
                            inputMode={useRecoveryCode ? 'text' : 'numeric'}
                            autoComplete="one-time-code"
                            placeholder={useRecoveryCode ? 'XXXX-XXXX' : '000000'}
                            maxLength={useRecoveryCode ? 12 : 7}
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            required
                            autoFocus
                            disabled={isSubmitting}
                            className={useRecoveryCode ? styles.recoveryInput : styles.otpInput}
                        />
                    </div>

                    {error && <div className="error-message">{error}</div>}

                    <button
                        type="submit"
                        className={`btn-primary ${loginStyles.btnSubmit}`}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Verifying...' : 'Verify & Sign In'}
                    </button>

                    <div className={styles.actionsRow}>
                        <button
                            type="button"
                            className={`btn-secondary ${styles.secondaryActionBtn}`}
                            onClick={onBack}
                            disabled={isSubmitting}
                        >
                            ← Back
                        </button>
                        <button
                            type="button"
                            className={`btn-secondary ${styles.secondaryActionBtn}`}
                            onClick={handleToggleMode}
                            disabled={isSubmitting}
                        >
                            {useRecoveryCode ? 'Use 6-digit code' : 'Use recovery code'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default TotpLogin;

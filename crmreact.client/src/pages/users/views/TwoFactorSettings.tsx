import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '../../../context/AuthContext.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import styles from './TwoFactorSettings.module.css';

interface TwoFactorSetupData {
    setupToken: string;
    manualEntryKey: string;
    formattedKey: string;
    otpauthUri: string;
    qrDataUrl: string;
}

export function TwoFactorSettings() {
    const { auth, refreshAuth } = useAuth();
    const message = GetQuickMessageContext();

    const [tfaEnabled, setTfaEnabled] = useState(Boolean(auth.twoFactorEnabled));
    const [remainingCodes, setRemainingCodes] = useState(0);
    const [tfaLoading, setTfaLoading] = useState(true);
    const [tfaError, setTfaError] = useState('');
    const [setupData, setSetupData] = useState<TwoFactorSetupData | null>(null);
    const [verifyCode, setVerifyCode] = useState('');
    const [tfaBusy, setTfaBusy] = useState(false);
    const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

    const [activeTfaPanel, setActiveTfaPanel] = useState<'none' | 'disable' | 'regen'>('none');
    const [tfaPassword, setTfaPassword] = useState('');
    const [disableCode, setDisableCode] = useState('');

    const loadTwoFactorStatus = useCallback(async () => {
        setTfaLoading(true);
        try {
            const res = await fetch('/api/User/2fa/status');
            if (res.ok) {
                const data = await res.json();
                setTfaEnabled(Boolean(data.enabled));
                setRemainingCodes(Number(data.remainingRecoveryCodes ?? 0));
            }
        } catch {
            // ignore
        } finally {
            setTfaLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTwoFactorStatus();
    }, [loadTwoFactorStatus]);

    const handleStartSetup = async () => {
        setTfaError('');
        setRecoveryCodes(null);
        setTfaBusy(true);
        try {
            const res = await fetch('/api/User/2fa/setup', { method: 'POST' });
            if (!res.ok) {
                const text = await res.text();
                setTfaError(text || 'Failed to initialize 2FA setup.');
                return;
            }
            const data = await res.json();
            const qrDataUrl = await QRCode.toDataURL(data.otpauthUri, {
                width: 220,
                margin: 2,
                color: { dark: '#0f172a', light: '#ffffff' }
            });
            setSetupData({
                setupToken: data.setupToken,
                manualEntryKey: data.manualEntryKey,
                formattedKey: data.formattedKey,
                otpauthUri: data.otpauthUri,
                qrDataUrl
            });
            setVerifyCode('');
        } catch {
            setTfaError('Failed to start two-factor setup.');
        } finally {
            setTfaBusy(false);
        }
    };

    const handleEnableTwoFactor = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!setupData) return;
        setTfaError('');
        setTfaBusy(true);
        try {
            const res = await fetch('/api/User/2fa/enable', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    setupToken: setupData.setupToken,
                    code: verifyCode.trim()
                })
            });
            if (!res.ok) {
                const text = await res.text();
                setTfaError(text || 'Invalid 6-digit verification code.');
                return;
            }
            const data = await res.json();
            setSetupData(null);
            setVerifyCode('');
            setTfaEnabled(true);
            setRecoveryCodes(data.recoveryCodes || []);
            setRemainingCodes((data.recoveryCodes || []).length);
            await refreshAuth();
            message?.('Two-factor authentication enabled!');
        } catch {
            setTfaError('Network error while enabling 2FA.');
        } finally {
            setTfaBusy(false);
        }
    };

    const handleDisableTwoFactor = async (e: React.FormEvent) => {
        e.preventDefault();
        setTfaError('');
        setTfaBusy(true);
        try {
            const res = await fetch('/api/User/2fa/disable', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    currentPassword: tfaPassword,
                    code: disableCode.trim()
                })
            });
            if (!res.ok) {
                const text = await res.text();
                setTfaError(text || 'Failed to disable 2FA.');
                return;
            }
            setTfaEnabled(false);
            setRemainingCodes(0);
            setRecoveryCodes(null);
            setActiveTfaPanel('none');
            setTfaPassword('');
            setDisableCode('');
            await refreshAuth();
            message?.('Two-factor authentication disabled.');
        } catch {
            setTfaError('Network error while disabling 2FA.');
        } finally {
            setTfaBusy(false);
        }
    };

    const handleRegenerateCodes = async (e: React.FormEvent) => {
        e.preventDefault();
        setTfaError('');
        setTfaBusy(true);
        try {
            const res = await fetch('/api/User/2fa/recovery-codes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ currentPassword: tfaPassword })
            });
            if (!res.ok) {
                const text = await res.text();
                setTfaError(text || 'Failed to regenerate recovery codes.');
                return;
            }
            const data = await res.json();
            setRecoveryCodes(data.recoveryCodes || []);
            setRemainingCodes((data.recoveryCodes || []).length);
            setActiveTfaPanel('none');
            setTfaPassword('');
            message?.('Generated new recovery codes!');
        } catch {
            setTfaError('Network error while regenerating recovery codes.');
        } finally {
            setTfaBusy(false);
        }
    };

    const handleCopyText = async (text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            message?.(`${label} copied to clipboard!`);
        } catch {
            message?.('Unable to access clipboard.');
        }
    };

    const handleDownloadRecoveryCodes = (codes: string[]) => {
        const content = [
            `Personal CRM — Two-Factor Recovery Codes (${auth.user})`,
            `Generated: ${new Date().toISOString()}`,
            '',
            'Each code can be used once to sign in if you lose access to your authenticator app:',
            '',
            ...codes
        ].join('\n');
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `crm-recovery-codes-${auth.user}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    return (
        <div className={`form-card ${styles.twoFactorCard}`}>
            <div className="form-card-header">
                <div>
                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span>Two-Factor Authentication (TOTP)</span>
                        {!tfaLoading && (
                            <span className={`status-badge ${tfaEnabled ? 'badge-success' : 'badge-neutral'}`}>
                                {tfaEnabled ? 'Enabled' : 'Not Enabled'}
                            </span>
                        )}
                    </h3>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        Protect your account with an authenticator app such as Google Authenticator, Microsoft Authenticator, Authy, or 1Password.
                    </p>
                </div>
            </div>

            {tfaLoading ? (
                <div className="empty-state" style={{ padding: '1.5rem' }}>
                    <div className="crm-spinner" style={{ margin: '0 auto 0.5rem auto' }} />
                    <span>Checking 2FA status...</span>
                </div>
            ) : (
                <div className={styles.twoFactorLayout}>
                    {recoveryCodes && recoveryCodes.length > 0 && (
                        <div className={styles.recoveryPanel}>
                            <div>
                                <strong style={{ color: 'var(--warning-text)' }}>Save Your Recovery Codes Now</strong>
                                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                    These codes are shown only once. Store them somewhere safe—each code can be used once to sign in if you lose your phone.
                                </p>
                            </div>
                            <div className={styles.recoveryGrid}>
                                {recoveryCodes.map((c) => (
                                    <div key={c} className={styles.recoveryCode}>{c}</div>
                                ))}
                            </div>
                            <div className={styles.actionRow}>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => handleCopyText(recoveryCodes.join('\n'), 'Recovery codes')}
                                >
                                    Copy All Codes
                                </button>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => handleDownloadRecoveryCodes(recoveryCodes)}
                                >
                                    Download .txt
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRecoveryCodes(null)}
                                >
                                    I've Saved These Codes
                                </button>
                            </div>
                        </div>
                    )}

                    {!tfaEnabled && !setupData && (
                        <div className={styles.actionRow}>
                            <button type="button" onClick={handleStartSetup} disabled={tfaBusy}>
                                {tfaBusy ? 'Generating key...' : 'Set Up Authenticator App'}
                            </button>
                        </div>
                    )}

                    {!tfaEnabled && setupData && (
                        <div className={styles.setupGrid}>
                            <div className={styles.qrBox}>
                                <img
                                    src={setupData.qrDataUrl}
                                    alt="TOTP Authenticator QR Code"
                                    className={styles.qrImage}
                                />
                                <span style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>
                                    Scan with your authenticator app
                                </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                                        1. Scan QR Code or Enter Key Manually
                                    </div>
                                    <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                        If you cannot scan the QR code, enter this secret key into your authenticator app (Time-based / SHA1 / 6 digits / 30s):
                                    </p>
                                    <div className={styles.manualKeyBox}>
                                        <span>{setupData.formattedKey}</span>
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                                            onClick={() => handleCopyText(setupData.manualEntryKey, 'Secret key')}
                                        >
                                            Copy
                                        </button>
                                    </div>
                                </div>

                                <form onSubmit={handleEnableTwoFactor} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    <div style={{ fontWeight: 700 }}>
                                        2. Enter the 6-Digit Verification Code
                                    </div>
                                    <div className={styles.actionRow}>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            autoComplete="one-time-code"
                                            placeholder="000000"
                                            maxLength={7}
                                            className={styles.otpInput}
                                            value={verifyCode}
                                            onChange={(e) => setVerifyCode(e.target.value)}
                                            required
                                            disabled={tfaBusy}
                                        />
                                        <button type="submit" disabled={tfaBusy || !verifyCode.trim()}>
                                            {tfaBusy ? 'Verifying...' : 'Verify & Enable 2FA'}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={() => { setSetupData(null); setTfaError(''); }}
                                            disabled={tfaBusy}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {tfaEnabled && (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                    Your account is protected with TOTP two-factor authentication.{' '}
                                    <strong style={{ color: 'var(--text-primary)' }}>
                                        {remainingCodes} recovery {remainingCodes === 1 ? 'code' : 'codes'} remaining.
                                    </strong>
                                </div>
                                <div className={styles.actionRow}>
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => {
                                            setActiveTfaPanel(activeTfaPanel === 'regen' ? 'none' : 'regen');
                                            setTfaError('');
                                            setTfaPassword('');
                                        }}
                                    >
                                        Regenerate Recovery Codes
                                    </button>
                                    <button
                                        type="button"
                                        className="action-btn-danger"
                                        onClick={() => {
                                            setActiveTfaPanel(activeTfaPanel === 'disable' ? 'none' : 'disable');
                                            setTfaError('');
                                            setTfaPassword('');
                                            setDisableCode('');
                                        }}
                                    >
                                        Disable 2FA
                                    </button>
                                </div>
                            </div>

                            {activeTfaPanel === 'regen' && (
                                <form className={styles.subPanel} onSubmit={handleRegenerateCodes}>
                                    <strong>Regenerate Recovery Codes</strong>
                                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                        This will invalidate any previously generated recovery codes. Confirm your password to continue.
                                    </p>
                                    <div className="form-field">
                                        <label htmlFor="regen-pwd">Current Password</label>
                                        <input
                                            id="regen-pwd"
                                            type="password"
                                            value={tfaPassword}
                                            onChange={(e) => setTfaPassword(e.target.value)}
                                            required
                                            disabled={tfaBusy}
                                        />
                                    </div>
                                    <div className={styles.actionRow}>
                                        <button type="submit" disabled={tfaBusy}>
                                            {tfaBusy ? 'Generating...' : 'Generate New Codes'}
                                        </button>
                                        <button type="button" className="btn-secondary" onClick={() => setActiveTfaPanel('none')}>
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            )}

                            {activeTfaPanel === 'disable' && (
                                <form className={styles.subPanel} onSubmit={handleDisableTwoFactor}>
                                    <strong>Disable Two-Factor Authentication</strong>
                                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                        Enter your current password and a valid 6-digit authenticator code (or recovery code) to disable 2FA.
                                    </p>
                                    <div className="form-field">
                                        <label htmlFor="disable-pwd">Current Password</label>
                                        <input
                                            id="disable-pwd"
                                            type="password"
                                            value={tfaPassword}
                                            onChange={(e) => setTfaPassword(e.target.value)}
                                            required
                                            disabled={tfaBusy}
                                        />
                                    </div>
                                    <div className="form-field">
                                        <label htmlFor="disable-code">Authenticator or Recovery Code</label>
                                        <input
                                            id="disable-code"
                                            type="text"
                                            placeholder="000000 or XXXX-XXXX"
                                            value={disableCode}
                                            onChange={(e) => setDisableCode(e.target.value)}
                                            required
                                            disabled={tfaBusy}
                                        />
                                    </div>
                                    <div className={styles.actionRow}>
                                        <button type="submit" className="btn-danger" disabled={tfaBusy}>
                                            {tfaBusy ? 'Disabling...' : 'Confirm Disable 2FA'}
                                        </button>
                                        <button type="button" className="btn-secondary" onClick={() => setActiveTfaPanel('none')}>
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            )}
                        </>
                    )}

                    {tfaError && <div className="error-message" style={{ gridColumn: 'auto' }}>{tfaError}</div>}
                </div>
            )}
        </div>
    );
}

export default TwoFactorSettings;

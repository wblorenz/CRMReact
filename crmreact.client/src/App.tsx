import { useState, useReducer, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import './App.css';
import { Menu } from './components/molecules/Menu.tsx';
import { AppRoutes } from './routes/index.ts';
import { Login } from './pages/login/Login.tsx';
import { Popup, PopupModel, PopupContext, PopupContextMethodParams } from './components/molecules/Popup.tsx';
import { QuickMessage, QuickMessageContext } from './components/molecules/QuickMessage.tsx';
import { GlobalSearch } from './components/molecules/GlobalSearch.tsx';
import { NotificationBell } from './components/molecules/NotificationBell.tsx';
import { AuthContext, AuthState } from './context/AuthContext.tsx';
import { APP_ROUTES } from './routes/paths.ts';

const addPopup = (popups: PopupModel[], action: PopupContextMethodParams): PopupModel[] => {
    switch (action.type) {
        case 'add': {
            if (popups.some((p) => p.id === action.id)) return popups;
            return [...popups, { id: action.id, content: action.content, title: action.title ?? "" }];
        }
        case 'remove': {
            return popups.filter((i) => i.id !== action.id);
        }
    }
};

function App() {
    const navigate = useNavigate();
    const [popups, dispatch] = useReducer(addPopup, []);
    const [quickMsg, setQuickMsg] = useState<string>('');
    const [searchOpen, setSearchOpen] = useState<boolean>(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('crm_theme');
            if (saved === 'dark' || saved === 'light') return saved;
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                return 'dark';
            }
        }
        return 'light';
    });

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        try {
            localStorage.setItem('crm_theme', theme);
        } catch {
            // ignore localStorage quota errors
        }
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prev => prev === 'dark' ? 'light' : 'dark');
    };

    const [authStatus, setAuthStatus] = useState<AuthState>({
        isAuthenticated: false,
        id: "",
        user: "",
        email: "",
        role: "User",
        isLoading: true
    });

    const checkAuth = useCallback(async () => {
        try {
            const response = await fetch('/api/User/check-status');
            if (response.ok) {
                const data = await response.json();
                setAuthStatus({
                    isAuthenticated: true,
                    id: data.id || "",
                    user: data.username || "",
                    email: data.email || "",
                    role: data.role || "User",
                    twoFactorEnabled: Boolean(data.twoFactorEnabled),
                    isLoading: false
                });
            } else {
                setAuthStatus({ isAuthenticated: false, id: "", user: "", email: "", role: "User", isLoading: false });
            }
        } catch (error) {
            console.error("Authentication check failed:", error);
            setAuthStatus({ isAuthenticated: false, id: "", user: "", email: "", role: "User", isLoading: false });
        }
    }, []);

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    useEffect(() => {
        const handleGlobalKeys = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (authStatus.isAuthenticated) {
                    setSearchOpen((prev) => !prev);
                }
            } else if (e.key === 'Escape' && mobileMenuOpen) {
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener('keydown', handleGlobalKeys);
        return () => window.removeEventListener('keydown', handleGlobalKeys);
    }, [authStatus.isAuthenticated, mobileMenuOpen]);

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [mobileMenuOpen]);

    const handleLogoff = async () => {
        try {
            await fetch('/api/User/Logoff', {
                method: 'POST',
            });
        } catch (error) {
            console.error("Logoff request failed:", error);
        } finally {
            setAuthStatus({
                isAuthenticated: false,
                id: "",
                user: "",
                email: "",
                role: "User",
                isLoading: false
            });
        }
    };

    const getInitials = (username: string) => {
        if (!username) return 'U';
        return username.substring(0, 2).toUpperCase();
    };

    return (
        <AuthContext.Provider
            value={{
                auth: authStatus,
                setAuth: setAuthStatus,
                refreshAuth: checkAuth,
                isAdmin: authStatus.role.toLowerCase() === 'admin'
            }}
        >
            {!authStatus.isLoading && authStatus.isAuthenticated && (
                <PopupContext.Provider value={dispatch}>
                    <QuickMessageContext.Provider value={setQuickMsg}>
                        <div className="crm-app-shell">
                            <header className="crm-header">
                                <div className="crm-header-left">
                                    <button
                                        type="button"
                                        className="crm-mobile-menu-btn"
                                        onClick={() => setMobileMenuOpen(true)}
                                        aria-label="Open navigation menu"
                                        aria-expanded={mobileMenuOpen}
                                        title="Open navigation menu"
                                    >
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="3" y1="6" x2="21" y2="6"></line>
                                            <line x1="3" y1="12" x2="21" y2="12"></line>
                                            <line x1="3" y1="18" x2="21" y2="18"></line>
                                        </svg>
                                    </button>
                                    <div className="crm-brand" style={{ cursor: 'pointer' }} onClick={() => navigate(APP_ROUTES.DASHBOARD)}>
                                        <div className="crm-logo-icon">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                                                <circle cx="9" cy="7" r="4"></circle>
                                                <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                                                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                            </svg>
                                        </div>
                                        <div className="crm-brand-text">
                                            <span className="crm-brand-title">Personal CRM</span>
                                            <span className="crm-brand-subtitle">Workspace</span>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="crm-search-trigger"
                                    onClick={() => setSearchOpen(true)}
                                    title="Quick Search (Ctrl+K)"
                                    aria-label="Quick Search"
                                >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="11" cy="11" r="8"></circle>
                                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                                        </svg>
                                        <span className="crm-search-label">Quick search...</span>
                                    </span>
                                    <kbd className="crm-search-kbd">Ctrl+K</kbd>
                                </button>

                                <div className="crm-header-user">
                                    <NotificationBell />
                                    <button
                                        type="button"
                                        className="user-profile-btn"
                                        onClick={() => navigate(APP_ROUTES.PROFILE)}
                                        title="My Profile & Password"
                                    >
                                        <div className="user-avatar">{getInitials(authStatus.user)}</div>
                                        <span className="user-name">{authStatus.user}</span>
                                        <span className="record-badge crm-header-role-badge" style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem' }}>{authStatus.role}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="crm-theme-toggle-btn"
                                        onClick={toggleTheme}
                                        title={theme === 'dark' ? "Switch to light mode" : "Switch to dark mode"}
                                        aria-label={theme === 'dark' ? "Switch to light mode" : "Switch to dark mode"}
                                    >
                                        {theme === 'dark' ? (
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <circle cx="12" cy="12" r="5"></circle>
                                                <line x1="12" y1="1" x2="12" y2="3"></line>
                                                <line x1="12" y1="21" x2="12" y2="23"></line>
                                                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                                                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                                                <line x1="1" y1="12" x2="3" y2="12"></line>
                                                <line x1="21" y1="12" x2="23" y2="12"></line>
                                                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                                                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                                            </svg>
                                        ) : (
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 0 0 0 21 12.79z"></path>
                                            </svg>
                                        )}
                                        <span className="crm-header-btn-text">{theme === 'dark' ? 'Light' : 'Dark'}</span>
                                    </button>
                                    <button className="crm-logout-btn" onClick={handleLogoff} title="Sign Out" aria-label="Sign Out">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                            <polyline points="16 17 21 12 16 7"></polyline>
                                            <line x1="21" y1="12" x2="9" y2="12"></line>
                                        </svg>
                                        <span className="crm-header-btn-text">Sign out</span>
                                    </button>
                                </div>
                            </header>

                            <main className="crm-main-layout">
                                <Menu mobileOpen={mobileMenuOpen} onMobileClose={() => setMobileMenuOpen(false)} />
                                <section className="crm-content-card">
                                    <AppRoutes />
                                </section>
                            </main>

                            <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

                            <div className="crm-popups-layer">
                                {popups.map((pop) => (
                                    <Popup
                                        content={pop.content}
                                        title={pop.title}
                                        id={pop.id}
                                        key={pop.id}
                                        remove={() => dispatch({
                                            id: pop.id,
                                            title: pop.title,
                                            type: 'remove'
                                        })}
                                    />
                                ))}
                            </div>

                            {quickMsg !== '' && (
                                <QuickMessage message={quickMsg} removeMessage={() => setQuickMsg('')} />
                            )}
                        </div>
                    </QuickMessageContext.Provider>
                </PopupContext.Provider>
            )}

            {!authStatus.isLoading && !authStatus.isAuthenticated && (
                <Login setState={setAuthStatus} />
            )}

            {authStatus.isLoading && (
                <div className="crm-loading-screen">
                    <div className="crm-spinner" />
                    <span>Loading CRM...</span>
                </div>
            )}
        </AuthContext.Provider>
    );
}

export default App;

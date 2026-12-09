import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './GlobalSearch.module.css';

interface SearchResultItem {
    id: string;
    title: string;
    subtitle?: string;
    badge?: string;
    route: string;
}

interface SearchResponse {
    accounts: SearchResultItem[];
    contacts: SearchResultItem[];
    deals: SearchResultItem[];
    tickets: SearchResultItem[];
    activities: SearchResultItem[];
}

export interface GlobalSearchProps {
    isOpen: boolean;
    onClose: () => void;
}

const QUICK_ACTIONS: Array<{ label: string; route: string; hint: string }> = [
    { label: 'Create New Account', route: '/accounts/new', hint: 'Account' },
    { label: 'Create New Contact', route: '/contacts/new', hint: 'Contact' },
    { label: 'Create New Deal', route: '/deals/new', hint: 'Deal' },
    { label: 'Create New Ticket', route: '/tickets/new', hint: 'Ticket' },
    { label: 'Log New Activity / Task', route: '/activities/new', hint: 'Activity' }
];

export function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<SearchResponse | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setResults(null);
            setActiveIndex(0);
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const trimmed = query.trim();
        if (!trimmed) {
            setResults(null);
            setLoading(false);
            return;
        }

        const handle = setTimeout(async () => {
            setLoading(true);
            try {
                const res = await fetch(`/api/Search?q=${encodeURIComponent(trimmed)}`);
                if (res.ok) {
                    const data: SearchResponse = await res.json();
                    setResults(data);
                    setActiveIndex(0);
                }
            } catch (err) {
                console.error('Global search error', err);
            } finally {
                setLoading(false);
            }
        }, 180);

        return () => clearTimeout(handle);
    }, [query, isOpen]);

    const flatItems = useMemo(() => {
        if (!query.trim()) {
            return QUICK_ACTIONS.map((a) => ({
                group: 'Quick Actions',
                id: a.route,
                title: a.label,
                subtitle: '',
                badge: a.hint,
                route: a.route
            }));
        }
        if (!results) return [];
        const groups: Array<{ name: string; items: SearchResultItem[] }> = [
            { name: 'Accounts', items: results.accounts || [] },
            { name: 'Contacts', items: results.contacts || [] },
            { name: 'Deals', items: results.deals || [] },
            { name: 'Tickets', items: results.tickets || [] },
            { name: 'Activities', items: results.activities || [] }
        ];
        const out: Array<SearchResultItem & { group: string }> = [];
        for (const g of groups) {
            for (const item of g.items) {
                out.push({ ...item, group: g.name });
            }
        }
        return out;
    }, [query, results]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => (flatItems.length > 0 ? (prev + 1) % flatItems.length : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) => (flatItems.length > 0 ? (prev - 1 + flatItems.length) % flatItems.length : 0));
        } else if (e.key === 'Enter' && flatItems[activeIndex]) {
            e.preventDefault();
            navigate(flatItems[activeIndex].route);
            onClose();
        }
    };

    if (!isOpen) return null;

    const groupedEntries = flatItems.reduce<Record<string, Array<(typeof flatItems)[number] & { flatIdx: number }>>>((acc, item, idx) => {
        if (!acc[item.group]) acc[item.group] = [];
        acc[item.group].push({ ...item, flatIdx: idx });
        return acc;
    }, {});

    return (
        <div className={styles.overlay} onKeyDown={handleKeyDown}>
            <div className={styles.backdrop} onClick={onClose} />
            <div className={styles.palette} role="dialog" aria-modal="true" aria-label="Global Search">
                <div className={styles.inputRow}>
                    <svg className={styles.searchIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input
                        ref={inputRef}
                        className={styles.input}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search accounts, contacts, deals, tickets, activities..."
                    />
                    <kbd className={styles.kbd}>ESC</kbd>
                </div>

                <div className={styles.resultsBody}>
                    {loading && (
                        <div className={styles.statusRow}>
                            <div className="crm-spinner" style={{ width: '18px', height: '18px', borderWidth: '2px' }} />
                            <span>Searching CRM...</span>
                        </div>
                    )}

                    {!loading && query.trim() && flatItems.length === 0 && (
                        <div className={styles.emptyRow}>
                            No matching records found for "{query.trim()}".
                        </div>
                    )}

                    {!loading && Object.entries(groupedEntries).map(([groupName, items]) => (
                        <div key={groupName} className={styles.group}>
                            <div className={styles.groupLabel}>{groupName}</div>
                            {items.map((item) => (
                                <button
                                    key={`${groupName}-${item.id}`}
                                    type="button"
                                    className={`${styles.resultItem} ${item.flatIdx === activeIndex ? styles.resultItemActive : ''}`}
                                    onMouseEnter={() => setActiveIndex(item.flatIdx)}
                                    onClick={() => {
                                        navigate(item.route);
                                        onClose();
                                    }}
                                >
                                    <div className={styles.resultMain}>
                                        <span className={styles.resultTitle}>{item.title}</span>
                                        {item.subtitle && <span className={styles.resultSubtitle}>{item.subtitle}</span>}
                                    </div>
                                    {item.badge && <span className="record-badge">{item.badge}</span>}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>

                <div className={styles.footer}>
                    <span>↑↓ Navigate</span>
                    <span>↵ Open</span>
                    <span>ESC Close</span>
                </div>
            </div>
        </div>
    );
}

export default GlobalSearch;

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Account } from '../models/Account.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { ACCOUNT_STATUSES, downloadCsv, formatDate, getStatusBadgeClass } from '../../../utils/formatters.ts';

export interface AccountListProps {
    showEditing: boolean;
    accountSelected?: (acc: Account) => void;
}

const PAGE_SIZE = 10;

export function AccountsList(props: AccountListProps) {
    const navigate = useNavigate();
    const [accounts, setAccounts] = useState<Account[]>();
    const [totalCount, setTotalCount] = useState<number>(0);
    const [filter, setFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<string>('name');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [currentPage, setCurrentPage] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(0);
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const buildQuery = useCallback((fil: string, status: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (status && status !== 'all') params.set('status', status);
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const populateAccounts = useCallback(async (fil: string, status: string, sort: string, dir: string, page: number) => {
        try {
            const response = await fetch('/api/Account?' + buildQuery(fil, status, sort, dir, page));
            if (response.ok) {
                const data = await response.json();
                const count = data.count || 0;
                setAccounts(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load accounts', err);
        }
    }, [buildQuery]);

    useEffect(() => {
        populateAccounts(filter, statusFilter, sortBy, sortDir, currentPage);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, statusFilter, sortBy, sortDir]);

    function removeAccount(acc: Account) {
        confirmDialog({
            title: 'Delete Account',
            message: `Are you sure you want to delete the account "${acc.name}"? Linked contacts and deals will remain unlinked.`,
            confirmLabel: 'Delete Account',
            variant: 'danger',
            onConfirm: async () => {
                try {
                    const res = await fetch('/api/Account/' + acc.id, {
                        method: 'DELETE',
                        headers: { Accept: 'application/json' }
                    });
                    if (res.ok) {
                        populateAccounts(filter, statusFilter, sortBy, sortDir, currentPage);
                        message?.('Account deleted!');
                    } else {
                        const json = await res.json().catch(() => null);
                        message?.(json?.detail || 'Unable to delete account.');
                    }
                } catch {
                    message?.('Network error while deleting account.');
                }
            }
        });
    }

    const handleFilterSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setCurrentPage(0);
        populateAccounts(filter, statusFilter, sortBy, sortDir, 0);
    };

    const handleSort = (col: string) => {
        if (sortBy === col) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(col);
            setSortDir('asc');
        }
        setCurrentPage(0);
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/Account/export?' + buildQuery(filter, statusFilter, sortBy, sortDir), 'accounts.csv');
        message?.(ok ? 'Exported accounts CSV!' : 'Failed to export CSV.');
    };

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Accounts
                        {props.showEditing && <span className="record-badge">{totalCount}</span>}
                    </h2>
                </div>
                {props.showEditing && (
                    <div className="header-actions-group">
                        <button type="button" className="btn-secondary" onClick={handleExport}>
                            Export CSV
                        </button>
                        <button type="button" onClick={() => navigate('/accounts/new')}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            New Account
                        </button>
                    </div>
                )}
            </div>

            <form onSubmit={handleFilterSubmit} className="view-toolbar">
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search accounts by name, industry, website..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            {props.showEditing && (
                <div className="filter-pills">
                    {['all', ...ACCOUNT_STATUSES].map((st) => (
                        <button
                            key={st}
                            type="button"
                            className={`filter-pill ${statusFilter === st ? 'active' : ''}`}
                            onClick={() => {
                                setStatusFilter(st);
                                setCurrentPage(0);
                            }}
                        >
                            {st === 'all' ? 'All Statuses' : st}
                        </button>
                    ))}
                </div>
            )}

            {accounts === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading accounts...</span>
                </div>
            ) : accounts.length === 0 ? (
                <div className="empty-state">
                    <p>No accounts found matching your criteria.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table" aria-labelledby="tableLabel">
                            <thead>
                                <tr>
                                    <th className="sortable" onClick={() => handleSort('name')}>
                                        Account Name <span className="sort-indicator">{sortIcon('name')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('status')}>
                                        Status <span className="sort-indicator">{sortIcon('status')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('industry')}>
                                        Industry <span className="sort-indicator">{sortIcon('industry')}</span>
                                    </th>
                                    {props.showEditing && <th>Owner</th>}
                                    {props.showEditing && <th>Contacts</th>}
                                    {props.showEditing && (
                                        <th className="sortable" onClick={() => handleSort('createdAt')}>
                                            Created <span className="sort-indicator">{sortIcon('createdAt')}</span>
                                        </th>
                                    )}
                                    {props.showEditing && <th style={{ width: '100px', textAlign: 'right' }}>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {accounts.map((account) => (
                                    <tr
                                        key={account.id}
                                        onClick={() => {
                                            if (props.showEditing) {
                                                navigate(`/accounts/${account.id}`);
                                            }
                                            if (props.accountSelected) {
                                                props.accountSelected(account);
                                            }
                                        }}
                                        className="recordList"
                                    >
                                        <td>
                                            <div style={{ fontWeight: 600 }}>{account.name}</div>
                                            {account.website && (
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{account.website}</div>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`status-badge ${getStatusBadgeClass(account.status)}`}>
                                                {account.status || 'Prospect'}
                                            </span>
                                        </td>
                                        <td>{account.industry || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                        {props.showEditing && (
                                            <td>{account.ownerName || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                        )}
                                        {props.showEditing && (
                                            <td><span className="record-badge">{account.contactCount ?? 0}</span></td>
                                        )}
                                        {props.showEditing && (
                                            <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                                                {formatDate(account.createdAt)}
                                            </td>
                                        )}
                                        {props.showEditing && (
                                            <td style={{ textAlign: 'right' }}>
                                                <button
                                                    type="button"
                                                    className="action-btn-danger"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeAccount(account);
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination
                        totalPages={totalPages}
                        currentPage={currentPage}
                        onPageChange={(e) => setCurrentPage(e)}
                    />
                </>
            )}
        </div>
    );
}

export default AccountsList;

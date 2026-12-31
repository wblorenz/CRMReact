import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserModel } from '../models/User.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { useAuth } from '../../../context/AuthContext.tsx';
import { USER_ROLES, downloadCsv, formatDate, getStatusBadgeClass } from '../../../utils/formatters.ts';

const PAGE_SIZE = 10;

export function UsersList() {
    const navigate = useNavigate();
    const { auth, isAdmin } = useAuth();
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [users, setUsers] = useState<UserModel[]>();
    const [totalCount, setTotalCount] = useState(0);
    const [filter, setFilter] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [sortBy, setSortBy] = useState('name');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const buildQuery = useCallback((fil: string, role: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (role && role !== 'all') params.set('role', role);
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const loadUsers = useCallback(async () => {
        try {
            const res = await fetch('/api/User?' + buildQuery(filter, roleFilter, sortBy, sortDir, currentPage));
            if (res.ok) {
                const data = await res.json();
                const count = data.count || 0;
                setUsers(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load users', err);
        }
    }, [filter, roleFilter, sortBy, sortDir, currentPage, buildQuery]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    const handleDelete = (u: UserModel) => {
        if (u.name === auth.user) {
            message?.('You cannot delete your own currently signed-in account.');
            return;
        }
        confirmDialog({
            title: 'Delete User',
            message: `Are you sure you want to permanently delete user "${u.name}"?`,
            confirmLabel: 'Delete User',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/User/${u.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('User deleted!');
                    loadUsers();
                } else {
                    message?.('Failed to delete user.');
                }
            }
        });
    };

    const handleSort = (col: string) => {
        if (sortBy === col) setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        else { setSortBy(col); setSortDir('asc'); }
        setCurrentPage(0);
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/User/export?' + buildQuery(filter, roleFilter, sortBy, sortDir), 'users.csv');
        message?.(ok ? 'Exported users CSV!' : 'Failed to export CSV.');
    };

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Team & Users
                        <span className="record-badge">{totalCount}</span>
                    </h2>
                </div>
                <div className="header-actions-group">
                    <button type="button" className="btn-secondary" onClick={handleExport}>Export CSV</button>
                    {isAdmin && (
                        <button type="button" onClick={() => navigate('/users/new')}>+ New User</button>
                    )}
                </div>
            </div>

            {!isAdmin && (
                <div
                    style={{
                        marginBottom: '0.9rem',
                        padding: '0.65rem 0.9rem',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bg-surface-subtle)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)'
                    }}
                >
                    Read-only Team Directory. Only administrators can create, edit, reset 2FA, or delete user accounts.
                </div>
            )}

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    setCurrentPage(0);
                    loadUsers();
                }}
                className="view-toolbar"
            >
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search team members by username or email..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            <div className="filter-pills">
                {['all', ...USER_ROLES].map((r) => (
                    <button
                        key={r}
                        type="button"
                        className={`filter-pill ${roleFilter === r ? 'active' : ''}`}
                        onClick={() => {
                            setRoleFilter(r);
                            setCurrentPage(0);
                        }}
                    >
                        {r === 'all' ? 'All Roles' : r}
                    </button>
                ))}
            </div>

            {users === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading users...</span>
                </div>
            ) : users.length === 0 ? (
                <div className="empty-state">
                    <p>No users found.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th className="sortable" onClick={() => handleSort('name')}>
                                        Username <span className="sort-indicator">{sortIcon('name')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('email')}>
                                        Email <span className="sort-indicator">{sortIcon('email')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('role')}>
                                        Role <span className="sort-indicator">{sortIcon('role')}</span>
                                    </th>
                                    <th>2FA</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                    {isAdmin && <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((u) => (
                                    <tr key={u.id} className="recordList" onClick={() => isAdmin && navigate(`/users/${u.id}`)} style={{ cursor: isAdmin ? 'pointer' : 'default' }}>
                                        <td style={{ fontWeight: 600 }}>
                                            {u.name} {u.name === auth.user && <span className="record-badge">You</span>}
                                        </td>
                                        <td>{u.email || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                        <td><span className={`status-badge ${getStatusBadgeClass(u.role)}`}>{u.role}</span></td>
                                        <td>
                                            <span className={`status-badge ${u.twoFactorEnabled ? 'badge-success' : 'badge-neutral'}`}>
                                                {u.twoFactorEnabled ? 'TOTP' : 'Off'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`status-badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                                                {u.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{formatDate(u.createdAt)}</td>
                                        {isAdmin && (
                                            <td style={{ textAlign: 'right' }}>
                                                <button
                                                    type="button"
                                                    className="action-btn-danger"
                                                    disabled={u.name === auth.user}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(u);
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
                        onPageChange={(p) => setCurrentPage(p)}
                    />
                </>
            )}
        </div>
    );
}

export default UsersList;

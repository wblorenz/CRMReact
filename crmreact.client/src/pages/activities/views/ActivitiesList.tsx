import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActivityRecord } from '../../../components/molecules/ActivityTimeline.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { ACTIVITY_TYPES, downloadCsv, formatDate, isOverdue } from '../../../utils/formatters.ts';

const PAGE_SIZE = 10;

const TYPE_ICONS: Record<string, string> = {
    Call: '📞',
    Email: '✉️',
    Meeting: '📅',
    Note: '📝',
    Task: '✅'
};

export function ActivitiesList() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [items, setItems] = useState<ActivityRecord[]>();
    const [totalCount, setTotalCount] = useState(0);
    const [filter, setFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>(searchParams.get('type') || 'all');
    const [statusFilter, setStatusFilter] = useState<string>(
        searchParams.get('overdue') === 'true' ? 'overdue' : (searchParams.get('status') || 'all')
    );
    const [sortBy, setSortBy] = useState<string>('dueDate');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const buildQuery = useCallback((fil: string, type: string, st: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (type && type !== 'all') params.set('type', type);
        if (st === 'open') params.set('isCompleted', 'false');
        else if (st === 'completed') params.set('isCompleted', 'true');
        else if (st === 'overdue') params.set('overdue', 'true');
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const loadActivities = useCallback(async () => {
        try {
            const res = await fetch('/api/Activity?' + buildQuery(filter, typeFilter, statusFilter, sortBy, sortDir, currentPage));
            if (res.ok) {
                const data = await res.json();
                const count = data.count || 0;
                setItems(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load activities', err);
        }
    }, [filter, typeFilter, statusFilter, sortBy, sortDir, currentPage, buildQuery]);

    useEffect(() => {
        loadActivities();
    }, [loadActivities]);

    const handleToggle = async (item: ActivityRecord) => {
        const res = await fetch(`/api/Activity/${item.id}/toggle-complete`, { method: 'PATCH' });
        if (res.ok) {
            message?.(item.isCompleted ? 'Reopened activity' : 'Marked as completed!');
            loadActivities();
        }
    };

    const handleDelete = (item: ActivityRecord) => {
        confirmDialog({
            title: 'Delete Activity',
            message: `Delete "${item.subject}"?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Activity/${item.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('Activity deleted');
                    loadActivities();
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
        const ok = await downloadCsv('/api/Activity/export?' + buildQuery(filter, typeFilter, statusFilter, sortBy, sortDir), 'activities.csv');
        message?.(ok ? 'Exported activities CSV!' : 'Failed to export CSV.');
    };

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Activities & Tasks
                        <span className="record-badge">{totalCount}</span>
                    </h2>
                </div>
                <div className="header-actions-group">
                    <button type="button" className="btn-secondary" onClick={handleExport}>Export CSV</button>
                    <button type="button" onClick={() => navigate('/activities/new')}>+ New Activity</button>
                </div>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    setCurrentPage(0);
                    loadActivities();
                }}
                className="view-toolbar"
            >
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search activities by subject or notes..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <select
                    className="inline-select"
                    value={typeFilter}
                    onChange={(e) => {
                        setTypeFilter(e.target.value);
                        setCurrentPage(0);
                    }}
                    aria-label="Filter by activity type"
                >
                    <option value="all">All Types</option>
                    {ACTIVITY_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                    ))}
                </select>
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            <div className="filter-pills">
                {[
                    { id: 'all', label: 'All' },
                    { id: 'open', label: 'Open' },
                    { id: 'overdue', label: 'Overdue' },
                    { id: 'completed', label: 'Completed' }
                ].map((pill) => (
                    <button
                        key={pill.id}
                        type="button"
                        className={`filter-pill ${statusFilter === pill.id ? 'active' : ''}`}
                        onClick={() => {
                            setStatusFilter(pill.id);
                            setCurrentPage(0);
                            const next = new URLSearchParams(searchParams);
                            next.delete('overdue');
                            if (pill.id === 'all') next.delete('status');
                            else next.set('status', pill.id);
                            setSearchParams(next, { replace: true });
                        }}
                    >
                        {pill.label}
                    </button>
                ))}
            </div>

            {items === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading activities...</span>
                </div>
            ) : items.length === 0 ? (
                <div className="empty-state">
                    <p>No activities found matching your criteria.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th style={{ width: '44px' }}>Done</th>
                                    <th className="sortable" onClick={() => handleSort('type')}>
                                        Type <span className="sort-indicator">{sortIcon('type')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('subject')}>
                                        Subject <span className="sort-indicator">{sortIcon('subject')}</span>
                                    </th>
                                    <th>Related To</th>
                                    <th>Owner</th>
                                    <th className="sortable" onClick={() => handleSort('dueDate')}>
                                        Due Date <span className="sort-indicator">{sortIcon('dueDate')}</span>
                                    </th>
                                    <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((act) => {
                                    const overdue = isOverdue(act.dueDate, act.isCompleted);
                                    const related = act.dealTitle || act.ticketTitle || act.accountName || act.contactName;
                                    return (
                                        <tr key={act.id} className="recordList" onClick={() => navigate(`/activities/${act.id}`)}>
                                            <td onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={act.isCompleted}
                                                    onChange={() => handleToggle(act)}
                                                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary)' }}
                                                    aria-label={`Mark ${act.subject} complete`}
                                                />
                                            </td>
                                            <td>
                                                <span className="record-badge">
                                                    {TYPE_ICONS[act.type] || '•'} {act.type}
                                                </span>
                                            </td>
                                            <td>
                                                <div
                                                    style={{
                                                        fontWeight: 600,
                                                        textDecoration: act.type === 'Task' && act.isCompleted ? 'line-through' : 'none',
                                                        color: act.type === 'Task' && act.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)'
                                                    }}
                                                >
                                                    {act.subject}
                                                </div>
                                                {act.description && (
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {act.description}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                {related ? (
                                                    <span className="status-badge badge-primary">{related}</span>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                                                )}
                                            </td>
                                            <td>{act.ownerName || act.createdBy || '—'}</td>
                                            <td>
                                                {act.dueDate ? (
                                                    <span style={{ color: overdue ? 'var(--danger-text)' : 'var(--text-secondary)', fontWeight: overdue ? 700 : 400 }}>
                                                        {formatDate(act.dueDate)} {overdue ? '(Overdue)' : ''}
                                                    </span>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <button
                                                    type="button"
                                                    className="action-btn-danger"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(act);
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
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

export default ActivitiesList;

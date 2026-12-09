import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dashboard } from '../models/Dashboard.tsx';
import { Card } from '../../../components/molecules/Card.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { formatCurrency, formatDate, formatDateTime, formatStatusLabel, getStatusBadgeClass } from '../../../utils/formatters.ts';
import styles from './DashboardView.module.css';

const PRIORITY_COLORS: Record<string, string> = {
    Urgent: 'var(--danger)',
    High: 'var(--warning)',
    Medium: 'var(--primary)',
    Low: 'var(--success)'
};

export function DashboardView() {
    const navigate = useNavigate();
    const message = GetQuickMessageContext();
    const [dto, setDTO] = useState<Dashboard>({
        numberOfAccounts: 0,
        numberOfContacts: 0,
        numberOfTicketsClosed: 0,
        numberOfTicketsOpen: 0,
        numberOfActiveDeals: 0,
        totalPipelineValue: 0,
        weightedPipelineValue: 0,
        wonDealsCount: 0,
        wonDealsValue: 0,
        openTasksCount: 0,
        overdueTasksCount: 0,
        ticketsByStatus: [],
        ticketsByPriority: [],
        dealsByStage: [],
        ticketsTrend: [],
        myOpenTickets: [],
        upcomingTasks: [],
        recentActivities: [],
        notLoaded: true
    });

    const loadDashboard = useCallback(async () => {
        try {
            const res = await fetch('/api/Dashboard');
            if (res.ok) {
                const json = await res.json();
                setDTO({ ...json, notLoaded: false });
            }
        } catch (err) {
            console.error('Failed to fetch dashboard', err);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const handleCompleteTask = async (e: React.MouseEvent, taskId: string) => {
        e.stopPropagation();
        const res = await fetch(`/api/Activity/${taskId}/toggle-complete`, { method: 'PATCH' });
        if (res.ok) {
            message?.('Task completed!');
            loadDashboard();
        }
    };

    const maxTrend = Math.max(
        1,
        ...dto.ticketsTrend.flatMap((pt) => [pt.opened, pt.resolved])
    );
    const maxStageVal = Math.max(1, ...dto.dealsByStage.map((s) => s.totalValue || s.count));
    const totalPriorityCount = Math.max(1, dto.ticketsByPriority.reduce((acc, p) => acc + p.count, 0));

    return (
        <div className={styles.wrapper}>
            <div className="view-header" style={{ marginBottom: 0 }}>
                <div>
                    <h2 className="view-title">Dashboard Overview</h2>
                    <p className={styles.subtitle}>
                        Real-time sales pipeline, support metrics, and actionable tasks across your CRM.
                    </p>
                </div>
                <div className="header-actions-group">
                    <button type="button" className="btn-secondary" onClick={() => navigate('/deals/new')}>
                        + New Deal
                    </button>
                    <button type="button" onClick={() => navigate('/tickets/new')}>
                        + New Ticket
                    </button>
                </div>
            </div>

            {dto.notLoaded ? (
                <div className={styles.loadingContainer}>
                    <div className="crm-spinner" />
                    <span>Loading statistics...</span>
                </div>
            ) : (
                <>
                    <div className={styles.metricsGrid}>
                        <Card
                            title="Active Pipeline"
                            variant="primary"
                            subtitle={`${dto.numberOfActiveDeals} deals • Weighted ${formatCurrency(dto.weightedPipelineValue)}`}
                            onClick={() => navigate('/deals')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="1" x2="12" y2="23"></line>
                                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                                </svg>
                            }
                        >
                            {formatCurrency(dto.totalPipelineValue)}
                        </Card>

                        <Card
                            title="Won Revenue"
                            variant="success"
                            subtitle={`${dto.wonDealsCount} closed-won deals`}
                            onClick={() => navigate('/deals?stage=Won')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
                                    <polyline points="17 6 23 6 23 12"></polyline>
                                </svg>
                            }
                        >
                            {formatCurrency(dto.wonDealsValue)}
                        </Card>

                        <Card
                            title="Open Tickets"
                            variant="warning"
                            subtitle={`${dto.numberOfTicketsClosed} resolved total`}
                            onClick={() => navigate('/tickets?status=active')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <polyline points="12 6 12 12 16 14"></polyline>
                                </svg>
                            }
                        >
                            {dto.numberOfTicketsOpen}
                        </Card>

                        <Card
                            title="Overdue Tasks"
                            variant={dto.overdueTasksCount > 0 ? 'danger' : 'success'}
                            subtitle={`${dto.openTasksCount} open tasks`}
                            onClick={() => navigate('/activities?overdue=true')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                                    <line x1="12" y1="9" x2="12" y2="13"></line>
                                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                                </svg>
                            }
                        >
                            {dto.overdueTasksCount}
                        </Card>

                        <Card
                            title="Accounts"
                            variant="primary"
                            subtitle="Click to view all"
                            onClick={() => navigate('/accounts')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                                </svg>
                            }
                        >
                            {dto.numberOfAccounts}
                        </Card>

                        <Card
                            title="Contacts"
                            variant="default"
                            subtitle="Click to view all"
                            onClick={() => navigate('/contacts')}
                            icon={
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                </svg>
                            }
                        >
                            {dto.numberOfContacts}
                        </Card>
                    </div>

                    <div className={styles.chartsGrid}>
                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Tickets Trend (6 Months)</h3>
                                <div className={styles.legendRow}>
                                    <span><span className={styles.legendDot} style={{ background: 'var(--primary)' }} />Opened</span>
                                    <span><span className={styles.legendDot} style={{ background: 'var(--success)' }} />Resolved</span>
                                </div>
                            </div>
                            <div className={styles.trendChart}>
                                {dto.ticketsTrend.map((pt) => (
                                    <div key={pt.month} className={styles.trendCol} title={`${pt.month}: ${pt.opened} opened, ${pt.resolved} resolved`}>
                                        <div className={styles.trendBars}>
                                            <div
                                                className={styles.barOpened}
                                                style={{ height: `${Math.max(4, Math.round((pt.opened / maxTrend) * 100))}%` }}
                                            />
                                            <div
                                                className={styles.barResolved}
                                                style={{ height: `${Math.max(4, Math.round((pt.resolved / maxTrend) * 100))}%` }}
                                            />
                                        </div>
                                        <span className={styles.trendLabel}>{pt.month}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Pipeline by Stage</h3>
                                <button type="button" className={styles.panelLink} onClick={() => navigate('/deals')}>
                                    Open Kanban →
                                </button>
                            </div>
                            <div className={styles.barList}>
                                {dto.dealsByStage.map((st) => {
                                    const pct = Math.min(100, Math.round(((st.totalValue || st.count) / maxStageVal) * 100));
                                    return (
                                        <div key={st.stage} className={styles.barItem}>
                                            <div className={styles.barItemHeader}>
                                                <span className={styles.barItemLabel}>{st.stage} ({st.count})</span>
                                                <span className={styles.barItemValue}>{formatCurrency(st.totalValue)}</span>
                                            </div>
                                            <div className={styles.barTrack}>
                                                <div
                                                    className={styles.barFill}
                                                    style={{
                                                        width: `${st.count > 0 ? Math.max(6, pct) : 0}%`,
                                                        background: st.stage === 'Won' ? 'var(--success)' : st.stage === 'Lost' ? 'var(--danger)' : 'var(--primary)'
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Tickets by Priority</h3>
                                <button type="button" className={styles.panelLink} onClick={() => navigate('/tickets')}>
                                    View All →
                                </button>
                            </div>
                            <div className={styles.barList}>
                                {dto.ticketsByPriority.map((p) => {
                                    const pct = Math.round((p.count / totalPriorityCount) * 100);
                                    return (
                                        <div key={p.label} className={styles.barItem}>
                                            <div className={styles.barItemHeader}>
                                                <span className={styles.barItemLabel}>{p.label}</span>
                                                <span className={styles.barItemValue}>{p.count} ({pct}%)</span>
                                            </div>
                                            <div className={styles.barTrack}>
                                                <div
                                                    className={styles.barFill}
                                                    style={{
                                                        width: `${p.count > 0 ? Math.max(6, pct) : 0}%`,
                                                        background: PRIORITY_COLORS[p.label] || 'var(--primary)'
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className={styles.feedsGrid}>
                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Open Tickets</h3>
                                <button type="button" className={styles.panelLink} onClick={() => navigate('/tickets?status=active')}>
                                    See all →
                                </button>
                            </div>
                            {dto.myOpenTickets.length === 0 ? (
                                <div className={styles.emptyPanel}>All caught up! No open tickets.</div>
                            ) : (
                                <div className={styles.feedList}>
                                    {dto.myOpenTickets.map((t) => (
                                        <div key={t.id} className={styles.feedItem} onClick={() => navigate(`/tickets/${t.id}`)}>
                                            <div className={styles.feedMain}>
                                                <span className={styles.feedTitle}>{t.title}</span>
                                                <span className={styles.feedMeta}>
                                                    {[t.contact, t.assignedToUserName ? `Assigned: ${t.assignedToUserName}` : null, t.dueDate ? `Due ${formatDate(t.dueDate)}` : null]
                                                        .filter(Boolean)
                                                        .join(' • ') || 'Unassigned'}
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                                                <span className={`status-badge ${getStatusBadgeClass(t.priority)}`}>{t.priority}</span>
                                                <span className={`status-badge ${getStatusBadgeClass(t.status)}`}>{formatStatusLabel(t.status)}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Upcoming & Overdue Tasks</h3>
                                <button type="button" className={styles.panelLink} onClick={() => navigate('/activities')}>
                                    Manage →
                                </button>
                            </div>
                            {dto.upcomingTasks.length === 0 ? (
                                <div className={styles.emptyPanel}>No pending tasks right now.</div>
                            ) : (
                                <div className={styles.feedList}>
                                    {dto.upcomingTasks.map((task) => (
                                        <div key={task.id} className={styles.feedItem} onClick={() => navigate(`/activities/${task.id}`)}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={false}
                                                    onClick={(e) => handleCompleteTask(e, task.id)}
                                                    onChange={() => { /* handled by onClick */ }}
                                                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary)', flexShrink: 0 }}
                                                    aria-label={`Complete ${task.subject}`}
                                                />
                                                <div className={styles.feedMain}>
                                                    <span className={styles.feedTitle}>{task.subject}</span>
                                                    <span className={styles.feedMeta}>
                                                        {[task.type, task.relatedName, task.dueDate ? `Due ${formatDate(task.dueDate)}` : null].filter(Boolean).join(' • ')}
                                                    </span>
                                                </div>
                                            </div>
                                            {task.isOverdue && <span className="status-badge badge-danger">Overdue</span>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className={styles.panel}>
                            <div className={styles.panelHeader}>
                                <h3 className={styles.panelTitle}>Recent Activity</h3>
                                <button type="button" className={styles.panelLink} onClick={() => navigate('/activities/new')}>
                                    + Log Activity
                                </button>
                            </div>
                            {dto.recentActivities.length === 0 ? (
                                <div className={styles.emptyPanel}>No recent activities logged yet.</div>
                            ) : (
                                <div className={styles.feedList}>
                                    {dto.recentActivities.map((act) => (
                                        <div key={act.id} className={styles.feedItem} onClick={() => navigate(`/activities/${act.id}`)}>
                                            <div className={styles.feedMain}>
                                                <span className={styles.feedTitle}>{act.subject}</span>
                                                <span className={styles.feedMeta}>
                                                    {[act.type, act.relatedName, act.createdBy ? `by ${act.createdBy}` : null, formatDateTime(act.createdAt)]
                                                        .filter(Boolean)
                                                        .join(' • ')}
                                                </span>
                                            </div>
                                            <span className={`status-badge ${act.isCompleted ? 'badge-success' : 'badge-neutral'}`}>
                                                {act.isCompleted ? 'Done' : 'Open'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default DashboardView;

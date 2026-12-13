import React, { useEffect, useState, useCallback } from 'react';
import { ACTIVITY_TYPES, formatDate, formatDateTime, isOverdue } from '../../utils/formatters.ts';
import { GetQuickMessageContext } from './QuickMessage.tsx';
import { GetPopupContext } from './Popup.tsx';
import { useConfirmDialog } from './ConfirmDialog.tsx';
import { ActivityEditModal } from './ActivityEditModal.tsx';
import styles from './ActivityTimeline.module.css';

export interface ActivityRecord {
    id: string;
    type: string;
    subject: string;
    description?: string;
    dueDate?: string;
    completedAt?: string;
    isCompleted: boolean;
    accountId?: string;
    accountName?: string;
    contactId?: string;
    contactName?: string;
    ticketId?: string;
    ticketTitle?: string;
    dealId?: string;
    dealTitle?: string;
    ownerId?: string;
    ownerName?: string;
    createdAt?: string;
    createdBy?: string;
}

export interface ActivityTimelineProps {
    accountId?: string;
    contactId?: string;
    ticketId?: string;
    dealId?: string;
    onCountChange?: (count: number) => void;
}

const TYPE_ICONS: Record<string, string> = {
    Call: '📞',
    Email: '✉️',
    Meeting: '📅',
    Note: '📝',
    Task: '✅'
};

export function ActivityTimeline({ accountId, contactId, ticketId, dealId, onCountChange }: ActivityTimelineProps) {
    const [items, setItems] = useState<ActivityRecord[]>([]);
    const [loading, setLoading] = useState(true);

    const [type, setType] = useState<string>('Note');
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const showMsg = GetQuickMessageContext();
    const dispatchPopup = GetPopupContext();
    const confirmDialog = useConfirmDialog();

    const loadActivities = useCallback(async () => {
        const params = new URLSearchParams();
        if (accountId) params.set('accountId', accountId);
        if (contactId) params.set('contactId', contactId);
        if (ticketId) params.set('ticketId', ticketId);
        if (dealId) params.set('dealId', dealId);
        params.set('sortBy', 'createdAt');
        params.set('sortDir', 'desc');

        setLoading(true);
        try {
            const res = await fetch(`/api/Activity?${params.toString()}`);
            if (res.ok) {
                const data = await res.json();
                const list: ActivityRecord[] = data.entities || [];
                setItems(list);
                onCountChange?.(data.count ?? list.length);
            }
        } catch (err) {
            console.error('Failed to load activities', err);
        } finally {
            setLoading(false);
        }
    }, [accountId, contactId, ticketId, dealId, onCountChange]);

    useEffect(() => {
        loadActivities();
    }, [loadActivities]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim()) return;
        setIsSaving(true);
        try {
            const res = await fetch('/api/Activity', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    Type: type,
                    Subject: subject.trim(),
                    Description: description.trim() || null,
                    DueDate: dueDate || null,
                    IsCompleted: type !== 'Task' && !dueDate,
                    AccountId: accountId || null,
                    ContactId: contactId || null,
                    TicketId: ticketId || null,
                    DealId: dealId || null
                })
            });
            if (res.ok) {
                setSubject('');
                setDescription('');
                setDueDate('');
                showMsg?.(`${type} logged!`);
                loadActivities();
            } else {
                showMsg?.('Failed to log activity.');
            }
        } finally {
            setIsSaving(false);
        }
    };

    const openEditPopup = (item: ActivityRecord) => {
        const popupId = crypto.randomUUID();
        const closePopup = () => dispatchPopup({ id: popupId, type: 'remove' });

        dispatchPopup({
            id: popupId,
            type: 'add',
            title: `Edit ${item.type || 'Activity'}`,
            content: (
                <ActivityEditModal
                    activity={item}
                    accountId={accountId}
                    contactId={contactId}
                    ticketId={ticketId}
                    dealId={dealId}
                    onCancel={closePopup}
                    onSaved={() => {
                        closePopup();
                        showMsg?.('Activity updated!');
                        loadActivities();
                    }}
                />
            )
        });
    };

    const handleToggle = async (item: ActivityRecord) => {
        const res = await fetch(`/api/Activity/${item.id}/toggle-complete`, { method: 'PATCH' });
        if (res.ok) {
            loadActivities();
        }
    };

    const handleDelete = (item: ActivityRecord) => {
        confirmDialog({
            title: 'Delete Activity',
            message: `Delete "${item.subject}" from the timeline?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Activity/${item.id}`, { method: 'DELETE' });
                if (res.ok) {
                    showMsg?.('Activity deleted');
                    loadActivities();
                }
            }
        });
    };

    return (
        <div className={styles.container}>
            <form className={styles.composer} onSubmit={handleAdd}>
                <div className={styles.typePills}>
                    {ACTIVITY_TYPES.map((t) => (
                        <button
                            key={t}
                            type="button"
                            className={`${styles.typePill} ${type === t ? styles.typePillActive : ''}`}
                            onClick={() => setType(t)}
                        >
                            <span>{TYPE_ICONS[t]}</span>
                            <span>{t}</span>
                        </button>
                    ))}
                </div>

                <div className={styles.composerRow}>
                    <input
                        type="text"
                        placeholder={type === 'Task' ? 'Follow-up task subject...' : `Log a ${type.toLowerCase()} subject...`}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        required
                        disabled={isSaving}
                    />
                    <input
                        type="date"
                        className={styles.dueDateInput}
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        title="Due date (optional)"
                        disabled={isSaving}
                    />
                </div>

                <textarea
                    rows={2}
                    placeholder="Add notes or details (optional)..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={isSaving}
                />

                <div className={styles.composerFooter}>
                    <button type="submit" disabled={isSaving || !subject.trim()}>
                        {isSaving ? 'Saving...' : `Add ${type}`}
                    </button>
                </div>
            </form>

            {loading ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 0.75rem auto' }} />
                    <span>Loading timeline...</span>
                </div>
            ) : items.length === 0 ? (
                <div className="empty-state">
                    <p>No activities logged yet. Use the form above to log a call, email, meeting, note, or task.</p>
                </div>
            ) : (
                <div className={styles.timeline}>
                    {items.map((item) => {
                        const overdue = isOverdue(item.dueDate, item.isCompleted);
                        const isStrikeCompleted = item.type === 'Task' && item.isCompleted;

                        return (
                            <div key={item.id} className={`${styles.timelineItem} ${isStrikeCompleted ? styles.completed : ''}`}>
                                <div className={styles.iconCol}>
                                    <span className={styles.typeIcon}>{TYPE_ICONS[item.type] || '•'}</span>
                                </div>
                                <div className={styles.bodyCol}>
                                    <div className={styles.itemHeader}>
                                        <div className={styles.itemTitleRow}>
                                            <label className={styles.checkWrap} title="Toggle complete">
                                                <input
                                                    type="checkbox"
                                                    checked={item.isCompleted}
                                                    onChange={() => handleToggle(item)}
                                                />
                                            </label>
                                            <span
                                                className={`${styles.subject} ${styles.subjectClickable}`}
                                                onClick={() => openEditPopup(item)}
                                                title="Click to view or edit details"
                                            >
                                                {item.subject}
                                            </span>
                                            <span className="record-badge">{item.type}</span>
                                            {overdue && <span className="status-badge badge-danger">Overdue</span>}
                                        </div>
                                        <div className={styles.itemActions}>
                                            <button
                                                type="button"
                                                className={`btn-secondary ${styles.editBtn}`}
                                                onClick={() => openEditPopup(item)}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                className="action-btn-danger"
                                                onClick={() => handleDelete(item)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                    {item.description && (
                                        <p className={styles.description}>{item.description}</p>
                                    )}
                                    <div className={styles.meta}>
                                        <span>{formatDateTime(item.createdAt)}</span>
                                        {item.createdBy && <span>• by {item.createdBy}</span>}
                                        {item.dueDate && <span>• Due {formatDate(item.dueDate)}</span>}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default ActivityTimeline;

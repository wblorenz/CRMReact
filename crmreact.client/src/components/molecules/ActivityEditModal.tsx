import React, { useState } from 'react';
import { ACTIVITY_TYPES, formatDateInput, formatDateTime } from '../../utils/formatters.ts';
import type { ActivityRecord } from './ActivityTimeline.tsx';
import styles from './ActivityTimeline.module.css';

const TYPE_ICONS: Record<string, string> = {
    Call: '📞',
    Email: '✉️',
    Meeting: '📅',
    Note: '📝',
    Task: '✅'
};

export interface ActivityEditModalProps {
    activity: ActivityRecord;
    accountId?: string;
    contactId?: string;
    ticketId?: string;
    dealId?: string;
    onSaved: () => void;
    onCancel: () => void;
}

export function ActivityEditModal({
    activity,
    accountId,
    contactId,
    ticketId,
    dealId,
    onSaved,
    onCancel
}: ActivityEditModalProps) {
    const [type, setType] = useState<string>(activity.type || 'Note');
    const [subject, setSubject] = useState<string>(activity.subject || '');
    const [description, setDescription] = useState<string>(activity.description || '');
    const [dueDate, setDueDate] = useState<string>(activity.dueDate ? formatDateInput(activity.dueDate) : '');
    const [isCompleted, setIsCompleted] = useState<boolean>(Boolean(activity.isCompleted));
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim()) return;
        setError('');
        setIsSaving(true);

        try {
            const res = await fetch('/api/Activity', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    Id: activity.id,
                    Type: type,
                    Subject: subject.trim(),
                    Description: description.trim() || null,
                    DueDate: dueDate || null,
                    IsCompleted: isCompleted,
                    AccountId: activity.accountId || accountId || null,
                    ContactId: activity.contactId || contactId || null,
                    TicketId: activity.ticketId || ticketId || null,
                    DealId: activity.dealId || dealId || null,
                    OwnerId: activity.ownerId || null
                })
            });

            if (res.ok) {
                onSaved();
            } else {
                const err = await res.json().catch(() => null);
                setError(err?.detail || err?.title || 'Failed to update activity.');
            }
        } catch {
            setError('Network error occurred while saving.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <form className={styles.editModalForm} onSubmit={handleSubmit}>
            <div className="form-field">
                <label>Activity Type</label>
                <div className={styles.typePills}>
                    {ACTIVITY_TYPES.map((t) => (
                        <button
                            key={t}
                            type="button"
                            className={`${styles.typePill} ${type === t ? styles.typePillActive : ''}`}
                            onClick={() => setType(t)}
                            disabled={isSaving}
                        >
                            <span>{TYPE_ICONS[t]}</span>
                            <span>{t}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className={styles.editModalTopRow}>
                <div className="form-field">
                    <label htmlFor="modal-act-subject">Subject</label>
                    <input
                        id="modal-act-subject"
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        required
                        autoFocus
                        disabled={isSaving}
                    />
                </div>

                <div className="form-field">
                    <label htmlFor="modal-act-due">Due Date</label>
                    <input
                        id="modal-act-due"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        disabled={isSaving}
                    />
                </div>
            </div>

            <div className="form-field">
                <label htmlFor="modal-act-desc">Description / Notes</label>
                <textarea
                    id="modal-act-desc"
                    rows={10}
                    className={styles.modalDescriptionInput}
                    placeholder="Detailed notes, call summary, meeting outcomes, or next steps..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={isSaving}
                />
            </div>

            {error && <div className="error-message" style={{ gridColumn: 'auto' }}>{error}</div>}

            <div className={styles.editFooter}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <label className={styles.editCheckLabel}>
                        <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={(e) => setIsCompleted(e.target.checked)}
                            disabled={isSaving}
                        />
                        <span>Completed</span>
                    </label>
                    <div className={styles.meta}>
                        <span>Created {formatDateTime(activity.createdAt)}</span>
                        {activity.createdBy && <span>• by {activity.createdBy}</span>}
                    </div>
                </div>

                <div className={styles.itemActions}>
                    <button type="button" className="btn-secondary" onClick={onCancel} disabled={isSaving}>
                        Cancel
                    </button>
                    <button type="submit" disabled={isSaving || !subject.trim()}>
                        {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>
        </form>
    );
}

export default ActivityEditModal;

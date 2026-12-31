import React, { useEffect, useState, useCallback, useRef } from 'react';
import { formatDateTime, formatFileSize } from '../../utils/formatters.ts';
import { GetQuickMessageContext } from './QuickMessage.tsx';
import { GetPopupContext } from './Popup.tsx';
import { useConfirmDialog } from './ConfirmDialog.tsx';
import styles from './AttachmentsPanel.module.css';

export interface AttachmentRecord {
    id: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    createdAt?: string;
    createdBy?: string;
}

export interface AttachmentsPanelProps {
    accountId?: string;
    contactId?: string;
    dealId?: string;
    ticketId?: string;
    onCountChange?: (count: number) => void;
}

export function AttachmentsPanel({ accountId, contactId, dealId, ticketId, onCountChange }: AttachmentsPanelProps) {
    const [files, setFiles] = useState<AttachmentRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [error, setError] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const onCountChangeRef = useRef(onCountChange);
    onCountChangeRef.current = onCountChange;

    const showMsg = GetQuickMessageContext();
    const dispatchPopup = GetPopupContext();
    const confirmDialog = useConfirmDialog();

    const loadFiles = useCallback(async () => {
        const params = new URLSearchParams();
        if (accountId) params.set('accountId', accountId);
        if (contactId) params.set('contactId', contactId);
        if (dealId) params.set('dealId', dealId);
        if (ticketId) params.set('ticketId', ticketId);

        setLoading(true);
        try {
            const res = await fetch(`/api/Attachment?${params.toString()}`);
            if (res.ok) {
                const list: AttachmentRecord[] = await res.json();
                setFiles(list);
                onCountChangeRef.current?.(list.length);
            }
        } catch (err) {
            console.error('Failed to load attachments', err);
        } finally {
            setLoading(false);
        }
    }, [accountId, contactId, dealId, ticketId]);

    useEffect(() => {
        loadFiles();
    }, [loadFiles]);

    const uploadFile = async (file: File) => {
        setError('');
        setUploading(true);
        try {
            const form = new FormData();
            form.append('file', file);
            if (accountId) form.append('accountId', accountId);
            if (contactId) form.append('contactId', contactId);
            if (dealId) form.append('dealId', dealId);
            if (ticketId) form.append('ticketId', ticketId);

            const res = await fetch('/api/Attachment', {
                method: 'POST',
                body: form
            });

            if (res.ok) {
                showMsg?.(`Uploaded ${file.name}`);
                loadFiles();
            } else {
                const msg = await res.text().catch(() => '');
                setError(msg || 'Failed to upload file.');
            }
        } catch {
            setError('Network error while uploading file.');
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (selected) uploadFile(selected);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) uploadFile(dropped);
    };

    const handlePreview = (item: AttachmentRecord) => {
        const popupId = crypto.randomUUID();
        const url = `/api/Attachment/${item.id}/download?inline=true`;
        const isImg = item.contentType.startsWith('image/');
        const isPdf = item.contentType === 'application/pdf';

        dispatchPopup({
            id: popupId,
            type: 'add',
            title: item.fileName,
            content: (
                <div style={{ width: 'min(820px, 85vw)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {isImg ? (
                        <img src={url} alt={item.fileName} style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 'var(--radius-md)' }} />
                    ) : isPdf ? (
                        <iframe src={url} title={item.fileName} style={{ width: '100%', height: '70vh', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }} />
                    ) : (
                        <p>Preview not available for this file type. Use download below.</p>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <a href={`/api/Attachment/${item.id}/download`} className="btn-secondary" style={{ padding: '0.45rem 0.85rem', borderRadius: 'var(--radius-md)' }}>
                            Download Original
                        </a>
                    </div>
                </div>
            )
        });
    };

    const handleDelete = (item: AttachmentRecord) => {
        confirmDialog({
            title: 'Delete Attachment',
            message: `Permanently delete "${item.fileName}"?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Attachment/${item.id}`, { method: 'DELETE' });
                if (res.ok) {
                    showMsg?.('Attachment deleted');
                    loadFiles();
                }
            }
        });
    };

    return (
        <div className={styles.container}>
            <div
                className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
            >
                <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Upload Attachments</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        Drag & drop a file here or browse (PDF, images, Office docs, CSV, ZIP — up to 10 MB).
                    </div>
                </div>
                <div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        style={{ display: 'none' }}
                        onChange={handleFileSelect}
                        disabled={uploading}
                    />
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                        {uploading ? 'Uploading...' : '+ Choose File'}
                    </button>
                </div>
            </div>

            {error && <div className="error-message" style={{ gridColumn: 'auto' }}>{error}</div>}

            {loading ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 0.75rem auto' }} />
                    <span>Loading files...</span>
                </div>
            ) : files.length === 0 ? (
                <div className="empty-state">
                    <p>No files attached to this record yet.</p>
                </div>
            ) : (
                <div className={styles.fileList}>
                    {files.map((f) => {
                        const isImage = f.contentType.startsWith('image/');
                        const canPreview = isImage || f.contentType === 'application/pdf';
                        return (
                            <div key={f.id} className={styles.fileCard}>
                                <div className={styles.fileInfo}>
                                    {isImage ? (
                                        <img src={`/api/Attachment/${f.id}/download?inline=true`} alt={f.fileName} className={styles.thumb} />
                                    ) : (
                                        <div className={styles.fileIcon}>{f.contentType === 'application/pdf' ? '📄' : '📎'}</div>
                                    )}
                                    <div style={{ minWidth: 0 }}>
                                        <div className={styles.fileName}>{f.fileName}</div>
                                        <div className={styles.fileMeta}>
                                            {formatFileSize(f.sizeBytes)} • {formatDateTime(f.createdAt)}
                                            {f.createdBy ? ` • by ${f.createdBy}` : ''}
                                        </div>
                                    </div>
                                </div>
                                <div className={styles.fileActions}>
                                    {canPreview && (
                                        <button type="button" className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }} onClick={() => handlePreview(f)}>
                                            Preview
                                        </button>
                                    )}
                                    <a
                                        href={`/api/Attachment/${f.id}/download`}
                                        className="btn-secondary"
                                        style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem', borderRadius: 'var(--radius-sm)' }}
                                    >
                                        Download
                                    </a>
                                    <button type="button" className="action-btn-danger" onClick={() => handleDelete(f)}>
                                        Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default AttachmentsPanel;

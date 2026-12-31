import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';
import { formatDateTime } from '../../utils/formatters.ts';
import { GetQuickMessageContext } from './QuickMessage.tsx';
import styles from './NotificationBell.module.css';

export interface NotificationItem {
    id: string;
    title: string;
    message: string;
    type: string;
    link?: string | null;
    isRead: boolean;
    createdAt: string;
}

export function NotificationBell() {
    const navigate = useNavigate();
    const showMsg = GetQuickMessageContext();
    const wrapperRef = useRef<HTMLDivElement>(null);

    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const loadNotifications = useCallback(async () => {
        try {
            const res = await fetch('/api/Notification');
            if (res.ok) {
                const data = await res.json();
                setItems(data.items || []);
                setUnreadCount(Number(data.unreadCount ?? 0));
            }
        } catch {
            // ignore offline fetch
        }
    }, []);

    useEffect(() => {
        loadNotifications();
    }, [loadNotifications]);

    useEffect(() => {
        let disposed = false;
        const connection = new signalR.HubConnectionBuilder()
            .withUrl('/hubs/notifications')
            .withAutomaticReconnect()
            .configureLogging(signalR.LogLevel.Error)
            .build();

        connection.on('ReceiveNotification', (incoming: NotificationItem) => {
            if (disposed) return;
            setItems((prev) => {
                const exists = prev.some((i) => i.id === incoming.id);
                if (!exists) {
                    setUnreadCount((c) => c + 1);
                }
                return [incoming, ...prev.filter((i) => i.id !== incoming.id)].slice(0, 30);
            });
            showMsg?.(`🔔 ${incoming.title}`);
        });

        connection.onreconnected(() => {
            if (!disposed) {
                loadNotifications();
            }
        });

        const startPromise = connection.start()
            .then(() => {
                if (disposed) {
                    return connection.stop();
                }
            })
            .catch(() => {
                // Gracefully ignore if WebSockets/SignalR cannot connect or unmount aborted negotiation
            });

        return () => {
            disposed = true;
            startPromise.finally(() => {
                if (connection.state !== signalR.HubConnectionState.Disconnected) {
                    connection.stop().catch(() => { /* ignore */ });
                }
            });
        };
    }, [showMsg, loadNotifications]);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const handleClickNotification = async (item: NotificationItem) => {
        if (!item.isRead) {
            await fetch(`/api/Notification/${item.id}/read`, { method: 'PATCH' }).catch(() => {});
            setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isRead: true } : x)));
            setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        setOpen(false);
        if (item.link) {
            navigate(item.link);
        }
    };

    const handleMarkAllRead = async () => {
        await fetch('/api/Notification/read-all', { method: 'PATCH' }).catch(() => {});
        setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
        setUnreadCount(0);
    };

    return (
        <div className={styles.wrapper} ref={wrapperRef}>
            <button
                type="button"
                className={styles.bellBtn}
                onClick={() => setOpen((prev) => !prev)}
                title="Notifications"
                aria-label="Notifications"
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                </svg>
                {unreadCount > 0 && <span className={styles.badge}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>

            {open && (
                <div className={styles.dropdown} role="dialog" aria-label="Notifications">
                    <div className={styles.dropdownHeader}>
                        <strong style={{ fontSize: '0.85rem' }}>Notifications ({unreadCount} unread)</strong>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                className="btn-secondary"
                                style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}
                                onClick={handleMarkAllRead}
                            >
                                Mark all read
                            </button>
                        )}
                    </div>
                    <div className={styles.dropdownList}>
                        {items.length === 0 ? (
                            <div className={styles.empty}>No notifications yet.</div>
                        ) : (
                            items.map((n) => (
                                <button
                                    key={n.id}
                                    type="button"
                                    className={`${styles.item} ${!n.isRead ? styles.itemUnread : ''}`}
                                    onClick={() => handleClickNotification(n)}
                                >
                                    <span className={styles.itemTitle}>{n.title}</span>
                                    <span className={styles.itemMsg}>{n.message}</span>
                                    <span className={styles.itemMeta}>{n.type} • {formatDateTime(n.createdAt)}</span>
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default NotificationBell;

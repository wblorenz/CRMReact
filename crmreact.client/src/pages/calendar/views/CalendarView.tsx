import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { downloadCsv } from '../../../utils/formatters.ts';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import styles from './CalendarView.module.css';

interface CalendarEvent {
    id: string;
    kind: 'Activity' | 'Ticket' | 'Deal';
    subType: string;
    title: string;
    date: string;
    subtitle?: string;
    route: string;
    isCompleted: boolean;
    isOverdue: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dateKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CalendarView() {
    const navigate = useNavigate();
    const message = GetQuickMessageContext();

    const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
    const [mode, setMode] = useState<'month' | 'week'>('month');
    const [kindFilter, setKindFilter] = useState<string>('all');
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [loading, setLoading] = useState(true);

    const days = useMemo(() => {
        const result: Date[] = [];
        if (mode === 'month') {
            const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
            const start = new Date(firstOfMonth);
            start.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());
            for (let i = 0; i < 42; i++) {
                const d = new Date(start);
                d.setDate(start.getDate() + i);
                result.push(d);
            }
        } else {
            const start = new Date(anchorDate);
            start.setDate(anchorDate.getDate() - anchorDate.getDay());
            for (let i = 0; i < 7; i++) {
                const d = new Date(start);
                d.setDate(start.getDate() + i);
                result.push(d);
            }
        }
        return result;
    }, [anchorDate, mode]);

    const rangeStart = dateKey(days[0]);
    const rangeEnd = dateKey(days[days.length - 1]);

    const loadEvents = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/Calendar?start=${rangeStart}&end=${rangeEnd}`);
            if (res.ok) {
                const data: CalendarEvent[] = await res.json();
                setEvents(data);
            }
        } catch (err) {
            console.error('Failed to load calendar events', err);
        } finally {
            setLoading(false);
        }
    }, [rangeStart, rangeEnd]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    const filteredEvents = useMemo(() => {
        if (kindFilter === 'all') return events;
        return events.filter((e) => e.kind === kindFilter);
    }, [events, kindFilter]);

    const eventsByDay = useMemo(() => {
        const map = new Map<string, CalendarEvent[]>();
        for (const ev of filteredEvents) {
            const key = ev.date.slice(0, 10);
            const list = map.get(key) || [];
            list.push(ev);
            map.set(key, list);
        }
        return map;
    }, [filteredEvents]);

    const handleStep = (dir: -1 | 1) => {
        setAnchorDate((prev) => {
            const next = new Date(prev);
            if (mode === 'month') next.setMonth(prev.getMonth() + dir);
            else next.setDate(prev.getDate() + dir * 7);
            return next;
        });
    };

    const handleExportIcs = async () => {
        const ok = await downloadCsv(`/api/Calendar/export.ics?start=${rangeStart}&end=${rangeEnd}`, 'crm-calendar.ics');
        message?.(ok ? 'Exported calendar (.ics)!' : 'Failed to export calendar.');
    };

    const todayStr = dateKey(new Date());
    const headerTitle = mode === 'month'
        ? anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : `${days[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Calendar
                        <span className="record-badge">{filteredEvents.length} events</span>
                    </h2>
                </div>
                <div className="header-actions-group">
                    <button type="button" className="btn-secondary" onClick={handleExportIcs}>
                        Export .ics
                    </button>
                    <button type="button" onClick={() => navigate('/activities/new')}>
                        + Schedule Activity
                    </button>
                </div>
            </div>

            <div className={styles.toolbar}>
                <div className={styles.navGroup}>
                    <button type="button" className="btn-secondary" onClick={() => handleStep(-1)}>← Prev</button>
                    <button type="button" className="btn-secondary" onClick={() => setAnchorDate(new Date())}>Today</button>
                    <button type="button" className="btn-secondary" onClick={() => handleStep(1)}>Next →</button>
                    <span className={styles.monthTitle}>{headerTitle}</span>
                </div>

                <div className={styles.navGroup}>
                    {([
                        { id: 'all', label: 'All' },
                        { id: 'Activity', label: 'Activities' },
                        { id: 'Ticket', label: 'Tickets' },
                        { id: 'Deal', label: 'Deals' }
                    ] as const).map((k) => (
                        <button
                            key={k.id}
                            type="button"
                            className={`filter-pill ${kindFilter === k.id ? 'active' : ''}`}
                            onClick={() => setKindFilter(k.id)}
                        >
                            {k.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        className={`filter-pill ${mode === 'month' ? 'active' : ''}`}
                        onClick={() => setMode('month')}
                    >
                        Month
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${mode === 'week' ? 'active' : ''}`}
                        onClick={() => setMode('week')}
                    >
                        Week
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 0.75rem auto' }} />
                    <span>Loading calendar...</span>
                </div>
            ) : (
                <div className={styles.calendarScroll}>
                    <div className={styles.calendarInner}>
                        <div className={styles.gridHeader}>
                            {WEEKDAYS.map((d) => (
                                <div key={d} className={styles.dayHeader}>{d}</div>
                            ))}
                        </div>
                        <div className={styles.grid}>
                            {days.map((d) => {
                                const key = dateKey(d);
                                const isToday = key === todayStr;
                                const isOtherMonth = mode === 'month' && d.getMonth() !== anchorDate.getMonth();
                                const dayEvents = eventsByDay.get(key) || [];
                                return (
                                    <div
                                        key={key}
                                        className={`${styles.cell} ${mode === 'week' ? styles.cellWeek : ''} ${isOtherMonth ? styles.cellMuted : ''} ${isToday ? styles.cellToday : ''}`}
                                    >
                                        <span className={`${styles.dayNum} ${isToday ? styles.dayNumToday : ''}`}>
                                            {d.getDate()}
                                        </span>
                                        {dayEvents.map((ev) => {
                                            const kindClass = ev.isOverdue
                                                ? styles.eventOverdue
                                                : ev.kind === 'Ticket'
                                                    ? styles.kindTicket
                                                    : ev.kind === 'Deal'
                                                        ? styles.kindDeal
                                                        : styles.kindActivity;
                                            return (
                                                <button
                                                    key={`${ev.kind}-${ev.id}`}
                                                    type="button"
                                                    className={`${styles.eventPill} ${kindClass}`}
                                                    onClick={() => navigate(ev.route)}
                                                    title={`${ev.subType}: ${ev.title}${ev.subtitle ? ` (${ev.subtitle})` : ''}`}
                                                >
                                                    {ev.kind === 'Deal' ? '💰 ' : ev.kind === 'Ticket' ? '🎫 ' : '📅 '}
                                                    {ev.title}
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default CalendarView;

import { useReducer } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ActivityTimeline } from './ActivityTimeline.tsx';
import { QuickMessageContext } from './QuickMessage.tsx';
import { Popup, PopupContext, PopupContextMethodParams, PopupModel } from './Popup.tsx';

const mockActivities = [
    {
        id: 'act-1',
        type: 'Call',
        subject: 'Intro discovery call',
        description: 'Discussed pricing',
        isCompleted: true,
        accountId: 'acc-1',
        createdAt: '2026-12-13T10:00:00Z'
    },
    {
        id: 'act-2',
        type: 'Task',
        subject: 'Send proposal deck',
        isCompleted: true,
        accountId: 'acc-1',
        createdAt: '2026-12-13T09:00:00Z'
    }
];

function popupReducer(popups: PopupModel[], action: PopupContextMethodParams): PopupModel[] {
    if (action.type === 'add') {
        return [...popups, { id: action.id, title: action.title ?? '', content: action.content }];
    }
    return popups.filter((p) => p.id !== action.id);
}

function TimelineWithPopupHost() {
    const [popups, dispatch] = useReducer(popupReducer, []);
    return (
        <PopupContext.Provider value={dispatch}>
            <QuickMessageContext.Provider value={vi.fn()}>
                <ActivityTimeline accountId="acc-1" />
                {popups.map((p) => (
                    <Popup
                        key={p.id}
                        id={p.id}
                        title={p.title}
                        content={p.content}
                        remove={() => dispatch({ id: p.id, type: 'remove' })}
                    />
                ))}
            </QuickMessageContext.Provider>
        </PopupContext.Provider>
    );
}

describe('ActivityTimeline', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('only applies completed strikethrough class to completed Task items, not Calls', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({ count: 2, entities: mockActivities })
        } as Response);

        render(<TimelineWithPopupHost />);

        const callTitle = await screen.findByText('Intro discovery call');
        const taskTitle = screen.getByText('Send proposal deck');

        expect(callTitle.closest('div[class*="timelineItem"]')?.className).not.toContain('completed');
        expect(taskTitle.closest('div[class*="timelineItem"]')?.className).toContain('completed');
    });

    it('opens a top-level Popup window when clicking Edit and saves via PUT /api/Activity', async () => {
        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({ count: 2, entities: mockActivities })
        } as Response);

        render(<TimelineWithPopupHost />);

        await screen.findByText('Intro discovery call');
        const editButtons = screen.getAllByRole('button', { name: 'Edit' });
        fireEvent.click(editButtons[0]);

        // Popup header appears on top of everything
        expect(screen.getByText('Edit Call')).toBeInTheDocument();

        const subjectInput = screen.getByLabelText('Subject');
        fireEvent.change(subjectInput, { target: { value: 'Follow-up technical call' } });

        const descInput = screen.getByLabelText('Description / Notes');
        fireEvent.change(descInput, { target: { value: 'Detailed architecture discussion notes' } });

        fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

        await waitFor(() => {
            expect(fetchSpy).toHaveBeenCalledWith(
                '/api/Activity',
                expect.objectContaining({
                    method: 'PUT',
                    body: expect.stringContaining('Detailed architecture discussion notes')
                })
            );
        });

        // Popup closes automatically after saving
        await waitFor(() => {
            expect(screen.queryByText('Edit Call')).not.toBeInTheDocument();
        });
    });
});

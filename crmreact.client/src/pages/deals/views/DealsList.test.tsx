import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DealsList } from './DealsList.tsx';
import { QuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { PopupContext } from '../../../components/molecules/Popup.tsx';

const sampleDeals = [
    {
        id: 'd-1',
        title: 'Acme Annual License',
        stage: 'Proposal',
        value: 15000.5,
        probability: 60,
        accountName: 'Acme Corp'
    },
    {
        id: 'd-2',
        title: 'Globex Pilot',
        stage: 'Won',
        value: 5000,
        probability: 100,
        accountName: 'Globex'
    }
];

function renderDealsList() {
    return render(
        <MemoryRouter>
            <PopupContext.Provider value={vi.fn()}>
                <QuickMessageContext.Provider value={vi.fn()}>
                    <DealsList />
                </QuickMessageContext.Provider>
            </PopupContext.Provider>
        </MemoryRouter>
    );
}

describe('DealsList', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('renders Kanban columns with monetary cents formatting and switches to Table view', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({ count: 2, entities: sampleDeals })
        } as Response);

        renderDealsList();

        expect(await screen.findByText('Acme Annual License')).toBeInTheDocument();
        // Always displays cents on monetary amounts
        expect(screen.getAllByText('$15,000.50').length).toBeGreaterThan(0);
        expect(screen.getAllByText('$5,000.00').length).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole('button', { name: 'Table' }));
        await waitFor(() => {
            expect(screen.getByRole('table')).toBeInTheDocument();
        });
    });

    it('calls PATCH stage endpoint when changing deal stage dropdown', async () => {
        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({ count: 2, entities: sampleDeals })
        } as Response);

        renderDealsList();

        const stageSelect = await screen.findByLabelText('Move Acme Annual License stage');
        fireEvent.change(stageSelect, { target: { value: 'Negotiation' } });

        await waitFor(() => {
            expect(fetchSpy).toHaveBeenCalledWith(
                '/api/Deal/d-1/stage',
                expect.objectContaining({
                    method: 'PATCH',
                    body: JSON.stringify({ stage: 'Negotiation' })
                })
            );
        });
    });
});

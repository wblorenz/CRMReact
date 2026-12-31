import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Menu } from './Menu.tsx';

describe('Menu sidebar groups', () => {
    it('renders all 4 workflow-based navigation groups and their items', () => {
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Menu />
            </MemoryRouter>
        );

        expect(screen.getByText('Workspace')).toBeInTheDocument();
        expect(screen.getByText('Sales & CRM')).toBeInTheDocument();
        expect(screen.getByText('Support & Outreach')).toBeInTheDocument();
        expect(screen.getByText('Operations & Admin')).toBeInTheDocument();

        for (const label of [
            'Dashboard', 'Calendar', 'Activities',
            'Accounts', 'Contacts', 'Deals', 'Products',
            'Tickets', 'Email Templates',
            'Automations', 'Data Tools', 'Team & Users'
        ]) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
    });

    it('closes the mobile drawer when an item or close button is clicked', () => {
        const onMobileClose = vi.fn();
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Menu mobileOpen={true} onMobileClose={onMobileClose} />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByText('Deals'));
        expect(onMobileClose).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByLabelText('Close navigation menu'));
        expect(onMobileClose).toHaveBeenCalledTimes(2);
    });
});

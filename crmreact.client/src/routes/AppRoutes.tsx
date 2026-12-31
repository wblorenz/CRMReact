import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardView } from '../pages/dashboard/views/DashboardView.tsx';
import { AccountsList } from '../pages/accounts/views/AccountsList.tsx';
import { AccountEdit } from '../pages/accounts/views/AccountEdit.tsx';
import { ContactsList } from '../pages/contacts/views/ContactsList.tsx';
import { ContactEdit } from '../pages/contacts/views/ContactEdit.tsx';
import { DealsList } from '../pages/deals/views/DealsList.tsx';
import { DealEdit } from '../pages/deals/views/DealEdit.tsx';
import { TicketsList } from '../pages/tickets/views/TicketsList.tsx';
import { TicketEdit } from '../pages/tickets/views/TicketEdit.tsx';
import { ActivitiesList } from '../pages/activities/views/ActivitiesList.tsx';
import { ActivityEdit } from '../pages/activities/views/ActivityEdit.tsx';
import { UsersList } from '../pages/users/views/UsersList.tsx';
import { UserEdit } from '../pages/users/views/UserEdit.tsx';
import { ProfileView } from '../pages/users/views/ProfileView.tsx';
import { CalendarView } from '../pages/calendar/views/CalendarView.tsx';
import { ProductsList } from '../pages/products/views/ProductsList.tsx';
import { ProductEdit } from '../pages/products/views/ProductEdit.tsx';
import { EmailTemplatesPage } from '../pages/templates/views/EmailTemplatesPage.tsx';
import { AutomationsPage } from '../pages/automations/views/AutomationsPage.tsx';
import { DataToolsPage } from '../pages/datatools/views/DataToolsPage.tsx';
import { APP_ROUTES } from './paths.ts';

export const AppRoutes: React.FC = () => {
    return (
        <Routes>
            {/* Dashboard */}
            <Route path={APP_ROUTES.HOME} element={<Navigate to={APP_ROUTES.DASHBOARD} replace />} />
            <Route path={APP_ROUTES.DASHBOARD} element={<DashboardView />} />

            {/* Accounts */}
            <Route path={APP_ROUTES.ACCOUNTS} element={<AccountsList showEditing={true} />} />
            <Route path={APP_ROUTES.ACCOUNT_EDIT} element={<AccountEdit />} />

            {/* Contacts */}
            <Route path={APP_ROUTES.CONTACTS} element={<ContactsList showEditing={true} />} />
            <Route path={APP_ROUTES.CONTACT_EDIT} element={<ContactEdit />} />

            {/* Deals */}
            <Route path={APP_ROUTES.DEALS} element={<DealsList />} />
            <Route path={APP_ROUTES.DEAL_EDIT} element={<DealEdit />} />

            {/* Tickets */}
            <Route path={APP_ROUTES.TICKETS} element={<TicketsList showEditing={true} />} />
            <Route path={APP_ROUTES.TICKET_EDIT} element={<TicketEdit />} />

            {/* Activities */}
            <Route path={APP_ROUTES.ACTIVITIES} element={<ActivitiesList />} />
            <Route path={APP_ROUTES.ACTIVITY_EDIT} element={<ActivityEdit />} />

            {/* Calendar */}
            <Route path={APP_ROUTES.CALENDAR} element={<CalendarView />} />

            {/* Products Catalog */}
            <Route path={APP_ROUTES.PRODUCTS} element={<ProductsList />} />
            <Route path={APP_ROUTES.PRODUCT_EDIT} element={<ProductEdit />} />

            {/* Email Templates */}
            <Route path={APP_ROUTES.EMAIL_TEMPLATES} element={<EmailTemplatesPage />} />

            {/* Automations */}
            <Route path={APP_ROUTES.AUTOMATIONS} element={<AutomationsPage />} />

            {/* Data Tools (Import & Duplicates) */}
            <Route path={APP_ROUTES.DATA_TOOLS} element={<DataToolsPage />} />

            {/* Users & Profile */}
            <Route path={APP_ROUTES.USERS} element={<UsersList />} />
            <Route path={APP_ROUTES.USER_EDIT} element={<UserEdit />} />
            <Route path={APP_ROUTES.PROFILE} element={<ProfileView />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to={APP_ROUTES.DASHBOARD} replace />} />
        </Routes>
    );
};

export default AppRoutes;

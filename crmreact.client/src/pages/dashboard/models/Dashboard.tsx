export interface LabelCount {
    label: string;
    count: number;
}

export interface StageMetric {
    stage: string;
    count: number;
    totalValue: number;
}

export interface TicketTrendPoint {
    month: string;
    opened: number;
    resolved: number;
}

export interface DashboardTicketItem {
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate?: string;
    contact?: string;
    assignedToUserName?: string;
    isAssignedToMe: boolean;
}

export interface DashboardTaskItem {
    id: string;
    type: string;
    subject: string;
    dueDate?: string;
    isOverdue: boolean;
    relatedName?: string;
}

export interface DashboardActivityItem {
    id: string;
    type: string;
    subject: string;
    isCompleted: boolean;
    createdAt?: string;
    createdBy?: string;
    relatedName?: string;
}

export interface Dashboard {
    numberOfAccounts: number;
    numberOfContacts: number;
    numberOfTicketsClosed: number;
    numberOfTicketsOpen: number;
    numberOfActiveDeals: number;
    totalPipelineValue: number;
    weightedPipelineValue: number;
    wonDealsCount: number;
    wonDealsValue: number;
    openTasksCount: number;
    overdueTasksCount: number;
    ticketsByStatus: LabelCount[];
    ticketsByPriority: LabelCount[];
    dealsByStage: StageMetric[];
    ticketsTrend: TicketTrendPoint[];
    myOpenTickets: DashboardTicketItem[];
    upcomingTasks: DashboardTaskItem[];
    recentActivities: DashboardActivityItem[];
    notLoaded?: boolean;
}

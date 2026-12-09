export interface TicketComment {
    id: string;
    ticketId: string;
    authorUserId?: string;
    authorName?: string;
    content: string;
    isInternal: boolean;
    createdAt?: string;
}

export class Ticket {
    public id: string = "";
    public title: string = "";
    public contactId?: string;
    public contact?: string;
    public accountId?: string;
    public account?: string;
    public description: string = "";
    public solution?: string;
    public date?: Date | string;
    public status: string = "Open";
    public priority: string = "Medium";
    public category?: string;
    public tags?: string;
    public dueDate?: Date | string;
    public assignedToUserId?: string;
    public assignedToUserName?: string;
    public commentCount?: number;
    public createdAt?: string;
    public updatedAt?: string;
    public createdBy?: string;

    constructor(title = "", description = "") {
        this.title = title;
        this.description = description;
    }
}

export class Account {
    public id: string = "";
    public name: string = "";
    public industry?: string;
    public website?: string;
    public phone?: string;
    public address?: string;
    public status: string = "Prospect";
    public notes?: string;
    public ownerId?: string;
    public ownerName?: string;
    public contactCount?: number;
    public createdAt?: string;
    public updatedAt?: string;
    public createdBy?: string;
}

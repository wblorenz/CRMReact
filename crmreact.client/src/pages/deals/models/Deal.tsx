export class Deal {
    public id: string = "";
    public title: string = "";
    public stage: string = "Lead";
    public value: number = 0;
    public currency: string = "USD";
    public probability: number = 20;
    public expectedCloseDate?: string;
    public accountId?: string;
    public accountName?: string;
    public contactId?: string;
    public contactName?: string;
    public ownerId?: string;
    public ownerName?: string;
    public notes?: string;
    public createdAt?: string;
    public updatedAt?: string;
    public createdBy?: string;
}

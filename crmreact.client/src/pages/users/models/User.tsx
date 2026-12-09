export class UserModel {
    public id: string = "";
    public name: string = "";
    public email?: string;
    public role: string = "User";
    public isActive: boolean = true;
    public createdAt?: string;
    public updatedAt?: string;
}

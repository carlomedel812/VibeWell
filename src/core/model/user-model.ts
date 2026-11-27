import { IFirestoreDocumentModel } from "./firestore-document-model";
import { UserRole } from "../enum/user-role";

export interface IUserModel extends IFirestoreDocumentModel {
    email: string;
    firstName: string;
    lastName: string;
    profilePictureUrl?: string | null;
    createdAt: Date;
    updatedAt: Date;
    isActive: boolean;
    role: UserRole;
    acceptedTermsAndPrivacyAgreement: boolean;
    /** Company the user belongs to (owner's own company, or the company an employee joined). Null/absent for standalone/personal accounts. */
    companyId?: string | null;
}
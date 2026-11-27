import { IFirestoreDocumentModel } from "./firestore-document-model";
import { UserRole } from "../enum/user-role";
import { MembershipStatus } from "../enum/membership-status";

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
    /**
     * Employee membership state within their company. Absent/ACTIVE = a real member;
     * REJECTED = removed/blocked by the owner (hidden from roster, compare and counts).
     * Not applicable to owners/personal accounts.
     */
    membershipStatus?: MembershipStatus | null;
}
import { IFirestoreDocumentModel } from "./firestore-document-model";

/**
 * A company-issued invitation that allows ONE person to join a specific company as an employee.
 * The Firestore doc id is the invite code itself, so it can be validated by a public `get` pre-signup.
 * Single-use: `consumed` flips to true the moment an account joins with it.
 */
export interface IEmployeeInviteModel extends IFirestoreDocumentModel {
    code: string;
    companyId: string;
    companyName?: string | null;
    note?: string | null;
    createdBy: string;
    createdByEmail?: string | null;
    createdAt: Date;
    updatedAt: Date;
    consumed: boolean;
    consumedByUserId?: string | null;
    consumedByEmail?: string | null;
    consumedAt?: Date | null;
}

import { IFirestoreDocumentModel } from "./firestore-document-model";

/**
 * A platform-issued invitation that allows ONE person to create a company (become an OWNER).
 * The Firestore doc id is the invite code itself, so it can be validated by a public `get` pre-signup.
 * Single-use: `consumed` flips to true the moment a company is created with it.
 */
export interface IOwnerInviteModel extends IFirestoreDocumentModel {
    code: string;
    note?: string | null;
    createdBy: string;
    createdByEmail?: string | null;
    createdAt: Date;
    updatedAt: Date;
    consumed: boolean;
    consumedByUserId?: string | null;
    consumedByEmail?: string | null;
    companyId?: string | null;
    consumedAt?: Date | null;
}

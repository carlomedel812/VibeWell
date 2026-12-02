import { IFirestoreDocumentModel } from "./firestore-document-model";

export interface ICompanyModel extends IFirestoreDocumentModel {
    name: string;
    ownerUserId: string;
    /** Deprecated: the shared join code from the old self-join flow (now invite-only). Kept for legacy docs. */
    joinCode?: string;
    logoUrl?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

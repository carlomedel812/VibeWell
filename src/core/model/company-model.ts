import { IFirestoreDocumentModel } from "./firestore-document-model";

export interface ICompanyModel extends IFirestoreDocumentModel {
    name: string;
    ownerUserId: string;
    /** Short code employees use to self-join the company. */
    joinCode: string;
    logoUrl?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

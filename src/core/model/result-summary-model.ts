import { IFirestoreDocumentModel } from "./firestore-document-model";

export interface IResultOcean {
  o: number; c: number; e: number; a: number; n: number;
}

/**
 * Denormalized snapshot of a completed assessment result, so the owner dashboard and
 * compare view can load everyone's archetype/OCEAN in one query instead of re-walking
 * answer -> outcome -> archetype per employee. Doc id = `${userId}_${assessmentId}`.
 */
export interface IResultSummaryModel extends IFirestoreDocumentModel {
  userId: string;
  companyId: string | null;
  assessmentId: string;
  archetypeName: string;
  primaryTrait: string;
  secondaryTrait: string;
  archetypeImageUrl: string;
  ocean?: IResultOcean | null;
  updatedAt: number;
}

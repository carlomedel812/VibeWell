import { IFirestoreDocumentModel } from "./firestore-document-model";
import { AssignmentStatus } from "../enum/assignment-status";

export interface IAssessmentAssignmentModel extends IFirestoreDocumentModel {
    companyId: string;
    assessmentId: string;
    employeeId: string;
    /** UID of the owner who assigned the test. */
    assignedBy: string;
    status: AssignmentStatus;
    assignedAt: Date;
    completedAt?: Date | null;
    /** Links to the assessment-answer once the employee starts/finishes. */
    answerId?: string | null;
}

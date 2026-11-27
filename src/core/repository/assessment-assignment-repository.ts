import { Injectable } from '@angular/core';
import { QueryConstraint, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { IAssessmentAssignmentModel } from '../model/assessment-assignment-model';
import { FirestoreService } from '../service/firestore.service';

@Injectable({
  providedIn: 'root',
})
export class AssessmentAssignmentRepository {
  private readonly collectionPath = 'assessment-assignments';

  constructor(private readonly firestoreService: FirestoreService) {}

  createAssignment(assignment: Omit<IAssessmentAssignmentModel, 'id'>): Promise<string> {
    return this.firestoreService.create<Omit<IAssessmentAssignmentModel, 'id'>>(this.collectionPath, assignment);
  }

  updateAssignment(assignmentId: string, updates: Partial<IAssessmentAssignmentModel>): Promise<void> {
    return this.firestoreService.update<IAssessmentAssignmentModel>(this.collectionPath, assignmentId, updates);
  }

  deleteAssignment(assignmentId: string): Promise<void> {
    return this.firestoreService.delete(this.collectionPath, assignmentId);
  }

  getAssignmentById(assignmentId: string): Observable<IAssessmentAssignmentModel | undefined> {
    return this.firestoreService.getOne<IAssessmentAssignmentModel>(this.collectionPath, assignmentId);
  }

  getAssignmentsByCompany(companyId: string): Observable<IAssessmentAssignmentModel[]> {
    const constraints: QueryConstraint[] = [where('companyId', '==', companyId)];
    return this.firestoreService.getByQuery<IAssessmentAssignmentModel>(this.collectionPath, constraints);
  }

  getAssignmentsByEmployee(employeeId: string): Observable<IAssessmentAssignmentModel[]> {
    const constraints: QueryConstraint[] = [where('employeeId', '==', employeeId)];
    return this.firestoreService.getByQuery<IAssessmentAssignmentModel>(this.collectionPath, constraints);
  }

  getAssignmentsByCompanyAndAssessment(companyId: string, assessmentId: string): Observable<IAssessmentAssignmentModel[]> {
    const constraints: QueryConstraint[] = [
      where('companyId', '==', companyId),
      where('assessmentId', '==', assessmentId),
    ];
    return this.firestoreService.getByQuery<IAssessmentAssignmentModel>(this.collectionPath, constraints);
  }
}

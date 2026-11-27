import { Injectable } from '@angular/core';
import { QueryConstraint, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { IResultSummaryModel } from '../model/result-summary-model';
import { FirestoreService } from '../service/firestore.service';

@Injectable({
  providedIn: 'root',
})
export class ResultSummaryRepository {
  private readonly collectionPath = 'result-summaries';

  /** Deterministic id so a given user+assessment has exactly one summary. */
  static docId(userId: string, assessmentId: string): string {
    return `${userId}_${assessmentId}`;
  }

  constructor(private readonly firestoreService: FirestoreService) {}

  upsert(summary: Omit<IResultSummaryModel, 'id'>): Promise<void> {
    const id = ResultSummaryRepository.docId(summary.userId, summary.assessmentId);
    return this.firestoreService.set<Omit<IResultSummaryModel, 'id'>>(this.collectionPath, id, summary);
  }

  getByCompanyAndAssessment(companyId: string, assessmentId: string): Observable<IResultSummaryModel[]> {
    const constraints: QueryConstraint[] = [
      where('companyId', '==', companyId),
      where('assessmentId', '==', assessmentId),
    ];
    return this.firestoreService.getByQuery<IResultSummaryModel>(this.collectionPath, constraints);
  }

  getByUser(userId: string): Observable<IResultSummaryModel[]> {
    const constraints: QueryConstraint[] = [where('userId', '==', userId)];
    return this.firestoreService.getByQuery<IResultSummaryModel>(this.collectionPath, constraints);
  }
}

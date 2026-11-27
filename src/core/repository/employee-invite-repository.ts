import { Injectable } from '@angular/core';
import { where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { IEmployeeInviteModel } from '../model/employee-invite-model';
import { FirestoreService } from '../service/firestore.service';

@Injectable({
  providedIn: 'root',
})
export class EmployeeInviteRepository {
  private readonly collectionPath = 'employee-invites';

  constructor(private readonly firestoreService: FirestoreService) {}

  /** Creates an invite with the code as the document id. */
  createInvite(code: string, invite: Omit<IEmployeeInviteModel, 'id'>): Promise<void> {
    return this.firestoreService.set<Omit<IEmployeeInviteModel, 'id'>>(this.collectionPath, code, invite);
  }

  getInviteByCode(code: string): Observable<IEmployeeInviteModel | undefined> {
    return this.firestoreService.getOne<IEmployeeInviteModel>(this.collectionPath, code);
  }

  /** All invites for one company (owner-scoped listing). */
  getInvitesByCompany(companyId: string): Observable<IEmployeeInviteModel[]> {
    return this.firestoreService.getByQuery<IEmployeeInviteModel>(this.collectionPath, [
      where('companyId', '==', companyId),
    ]);
  }

  updateInvite(code: string, updates: Partial<IEmployeeInviteModel>): Promise<void> {
    return this.firestoreService.update<IEmployeeInviteModel>(this.collectionPath, code, updates);
  }

  deleteInvite(code: string): Promise<void> {
    return this.firestoreService.delete(this.collectionPath, code);
  }
}

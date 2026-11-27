import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { IOwnerInviteModel } from '../model/owner-invite-model';
import { FirestoreService } from '../service/firestore.service';

@Injectable({
  providedIn: 'root',
})
export class OwnerInviteRepository {
  private readonly collectionPath = 'owner-invites';

  constructor(private readonly firestoreService: FirestoreService) {}

  /** Creates an invite with the code as the document id. */
  createInvite(code: string, invite: Omit<IOwnerInviteModel, 'id'>): Promise<void> {
    return this.firestoreService.set<Omit<IOwnerInviteModel, 'id'>>(this.collectionPath, code, invite);
  }

  getInviteByCode(code: string): Observable<IOwnerInviteModel | undefined> {
    return this.firestoreService.getOne<IOwnerInviteModel>(this.collectionPath, code);
  }

  getAllInvites(): Observable<IOwnerInviteModel[]> {
    return this.firestoreService.getAll<IOwnerInviteModel>(this.collectionPath);
  }

  updateInvite(code: string, updates: Partial<IOwnerInviteModel>): Promise<void> {
    return this.firestoreService.update<IOwnerInviteModel>(this.collectionPath, code, updates);
  }

  deleteInvite(code: string): Promise<void> {
    return this.firestoreService.delete(this.collectionPath, code);
  }
}

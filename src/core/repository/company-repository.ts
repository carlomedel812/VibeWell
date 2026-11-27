import { Injectable } from '@angular/core';
import { QueryConstraint, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { ICompanyModel } from '../model/company-model';
import { FirestoreService } from '../service/firestore.service';

export interface ICompanyCodeDoc {
  id?: string;
  companyId: string;
  companyName: string;
}

@Injectable({
  providedIn: 'root',
})
export class CompanyRepository {
  private readonly collectionPath = 'companies';
  /** Public lookup: doc id = join code, reveals only companyId + name so guests can validate a code without reading the company. */
  private readonly codesPath = 'company-codes';

  constructor(private readonly firestoreService: FirestoreService) {}

  setJoinCode(code: string, data: Omit<ICompanyCodeDoc, 'id'>): Promise<void> {
    return this.firestoreService.set<Omit<ICompanyCodeDoc, 'id'>>(this.codesPath, code, data);
  }

  getJoinCode(code: string): Observable<ICompanyCodeDoc | undefined> {
    return this.firestoreService.getOne<ICompanyCodeDoc>(this.codesPath, code);
  }

  deleteJoinCode(code: string): Promise<void> {
    return this.firestoreService.delete(this.codesPath, code);
  }

  createCompany(company: Omit<ICompanyModel, 'id'>): Promise<string> {
    return this.firestoreService.create<Omit<ICompanyModel, 'id'>>(this.collectionPath, company);
  }

  updateCompany(companyId: string, updates: Partial<ICompanyModel>): Promise<void> {
    return this.firestoreService.update<ICompanyModel>(this.collectionPath, companyId, updates);
  }

  getCompanyById(companyId: string): Observable<ICompanyModel | undefined> {
    return this.firestoreService.getOne<ICompanyModel>(this.collectionPath, companyId);
  }

  /** All companies (admin-only use — the rules restrict broad company reads to admins). */
  getAllCompanies(): Observable<ICompanyModel[]> {
    return this.firestoreService.getAll<ICompanyModel>(this.collectionPath);
  }

  getCompaniesByOwner(ownerUserId: string): Observable<ICompanyModel[]> {
    const constraints: QueryConstraint[] = [where('ownerUserId', '==', ownerUserId)];
    return this.firestoreService.getByQuery<ICompanyModel>(this.collectionPath, constraints);
  }

  getCompaniesByJoinCode(joinCode: string): Observable<ICompanyModel[]> {
    const constraints: QueryConstraint[] = [where('joinCode', '==', joinCode)];
    return this.firestoreService.getByQuery<ICompanyModel>(this.collectionPath, constraints);
  }
}

import { Injectable } from '@angular/core';
import { QueryConstraint, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { ICompanyModel } from '../model/company-model';
import { FirestoreService } from '../service/firestore.service';

@Injectable({
  providedIn: 'root',
})
export class CompanyRepository {
  private readonly collectionPath = 'companies';

  constructor(private readonly firestoreService: FirestoreService) {}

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
}

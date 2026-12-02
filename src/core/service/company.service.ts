import { Injectable, inject } from '@angular/core';

import { CompanyRepository } from '../repository/company-repository';

@Injectable({
  providedIn: 'root',
})
export class CompanyService {
  private readonly companyRepository = inject(CompanyRepository);

  /** Creates a company owned by the given user. Returns the new company id. */
  async createCompanyForOwner(name: string, ownerUserId: string): Promise<{ id: string }> {
    const now = new Date();
    const id = await this.companyRepository.createCompany({
      name: name.trim(),
      ownerUserId,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }
}


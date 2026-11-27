import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CompanyRepository } from '../repository/company-repository';

export interface IResolvedCompany {
  companyId: string;
  companyName: string;
}

@Injectable({
  providedIn: 'root',
})
export class CompanyService {
  private readonly companyRepository = inject(CompanyRepository);

  // Unambiguous alphabet (no 0/O, 1/I) for human-typed join codes.
  private static readonly CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  private static readonly CODE_LENGTH = 6;

  /** Creates a company for an owner with a freshly generated unique join code. Returns the new company id + code. */
  async createCompanyForOwner(name: string, ownerUserId: string): Promise<{ id: string; joinCode: string }> {
    const joinCode = await this.generateUniqueJoinCode();
    const now = new Date();
    const id = await this.companyRepository.createCompany({
      name: name.trim(),
      ownerUserId,
      joinCode,
      createdAt: now,
      updatedAt: now,
    });
    await this.companyRepository.setJoinCode(joinCode, { companyId: id, companyName: name.trim() });
    return { id, joinCode };
  }

  /** Resolves a company by its join code (case-insensitive) via the public lookup doc. Returns null if none match. */
  async resolveCompanyByJoinCode(code: string): Promise<IResolvedCompany | null> {
    const normalized = this.normalizeCode(code);
    if (!normalized) return null;
    const doc = await firstValueFrom(this.companyRepository.getJoinCode(normalized));
    return doc ? { companyId: doc.companyId, companyName: doc.companyName } : null;
  }

  /** Regenerates a company's join code (updates company + lookup docs). Returns the new code. */
  async regenerateJoinCode(companyId: string, companyName: string, oldCode: string): Promise<string> {
    const joinCode = await this.generateUniqueJoinCode();
    await this.companyRepository.setJoinCode(joinCode, { companyId, companyName });
    await this.companyRepository.updateCompany(companyId, { joinCode });
    if (oldCode && oldCode !== joinCode) {
      await this.companyRepository.deleteJoinCode(this.normalizeCode(oldCode));
    }
    return joinCode;
  }

  normalizeCode(code: string): string {
    return (code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  private async generateUniqueJoinCode(attempts = 6): Promise<string> {
    for (let i = 0; i < attempts; i++) {
      const code = this.randomCode();
      const existing = await firstValueFrom(this.companyRepository.getJoinCode(code));
      if (!existing) return code;
    }
    return this.randomCode() + Date.now().toString(36).slice(-2).toUpperCase();
  }

  private randomCode(): string {
    const a = CompanyService.CODE_ALPHABET;
    let out = '';
    for (let i = 0; i < CompanyService.CODE_LENGTH; i++) {
      out += a.charAt(Math.floor(Math.random() * a.length));
    }
    return out;
  }
}

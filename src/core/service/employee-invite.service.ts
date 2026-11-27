import { Injectable, inject } from '@angular/core';
import { Firestore, doc, runTransaction } from '@angular/fire/firestore';
import { firstValueFrom } from 'rxjs';

import { IEmployeeInviteModel } from '../model/employee-invite-model';
import { EmployeeInviteRepository } from '../repository/employee-invite-repository';

@Injectable({
  providedIn: 'root',
})
export class EmployeeInviteService {
  private readonly inviteRepo = inject(EmployeeInviteRepository);
  private readonly firestore = inject(Firestore);

  // Unambiguous alphabet (no 0/O, 1/I); long enough to be unguessable.
  private static readonly ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  private static readonly LENGTH = 10;

  /** Owner: creates a new single-use invite into their company. Returns the code. */
  async generateInvite(
    companyId: string,
    companyName: string | null,
    createdByUid: string,
    createdByEmail: string | null,
    note?: string,
  ): Promise<string> {
    const code = await this.generateUniqueCode();
    const now = new Date();
    await this.inviteRepo.createInvite(code, {
      code,
      companyId,
      companyName: companyName ?? null,
      note: note?.trim() || null,
      createdBy: createdByUid,
      createdByEmail: createdByEmail ?? null,
      createdAt: now,
      updatedAt: now,
      consumed: false,
    });
    return code;
  }

  /** Returns the invite if it exists and is still usable, otherwise null. */
  async resolveUsableInvite(code: string): Promise<IEmployeeInviteModel | null> {
    const normalized = this.normalizeCode(code);
    if (!normalized) return null;
    const invite = await firstValueFrom(this.inviteRepo.getInviteByCode(normalized));
    if (!invite || invite.consumed) return null;
    return invite;
  }

  /**
   * Atomically marks an invite used. Returns true if this call consumed it, false if it was
   * already used / missing. The check-and-set runs inside a transaction so the same invite
   * cannot be consumed twice concurrently.
   */
  async consumeInvite(code: string, userId: string, email: string): Promise<boolean> {
    const ref = doc(this.firestore, 'employee-invites', this.normalizeCode(code));
    try {
      await runTransaction(this.firestore, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('invite-missing');
        if (snap.data()?.['consumed'] === true) throw new Error('invite-already-used');
        tx.update(ref, {
          consumed: true,
          consumedByUserId: userId,
          consumedByEmail: email,
          consumedAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
      return true;
    } catch {
      return false;
    }
  }

  normalizeCode(code: string): string {
    return (code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  private async generateUniqueCode(attempts = 6): Promise<string> {
    for (let i = 0; i < attempts; i++) {
      const code = this.randomCode();
      const existing = await firstValueFrom(this.inviteRepo.getInviteByCode(code));
      if (!existing) return code;
    }
    return this.randomCode() + Date.now().toString(36).slice(-3).toUpperCase();
  }

  private randomCode(): string {
    const a = EmployeeInviteService.ALPHABET;
    let out = '';
    for (let i = 0; i < EmployeeInviteService.LENGTH; i++) {
      out += a.charAt(Math.floor(Math.random() * a.length));
    }
    return out;
  }
}

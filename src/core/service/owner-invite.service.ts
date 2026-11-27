import { Injectable, inject } from '@angular/core';
import { Firestore, doc, runTransaction } from '@angular/fire/firestore';
import { firstValueFrom } from 'rxjs';

import { IOwnerInviteModel } from '../model/owner-invite-model';
import { OwnerInviteRepository } from '../repository/owner-invite-repository';

@Injectable({
  providedIn: 'root',
})
export class OwnerInviteService {
  private readonly inviteRepo = inject(OwnerInviteRepository);
  private readonly firestore = inject(Firestore);

  // Longer, harder-to-guess code than employee join codes, since it grants company creation.
  private static readonly ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  private static readonly LENGTH = 10;

  /** Admin: creates a new single-use owner invite. Returns the code. */
  async generateInvite(adminUid: string, adminEmail: string | null, note?: string): Promise<string> {
    const code = await this.generateUniqueCode();
    const now = new Date();
    await this.inviteRepo.createInvite(code, {
      code,
      note: note?.trim() || null,
      createdBy: adminUid,
      createdByEmail: adminEmail ?? null,
      createdAt: now,
      updatedAt: now,
      consumed: false,
    });
    return code;
  }

  /** Returns the invite if it exists and is still usable, otherwise null. */
  async resolveUsableInvite(code: string): Promise<IOwnerInviteModel | null> {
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
  async consumeInvite(code: string, userId: string, email: string, companyId: string): Promise<boolean> {
    const ref = doc(this.firestore, 'owner-invites', this.normalizeCode(code));
    try {
      await runTransaction(this.firestore, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('invite-missing');
        if (snap.data()?.['consumed'] === true) throw new Error('invite-already-used');
        tx.update(ref, {
          consumed: true,
          consumedByUserId: userId,
          consumedByEmail: email,
          companyId,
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
    const a = OwnerInviteService.ALPHABET;
    let out = '';
    for (let i = 0; i < OwnerInviteService.LENGTH; i++) {
      out += a.charAt(Math.floor(Math.random() * a.length));
    }
    return out;
  }
}

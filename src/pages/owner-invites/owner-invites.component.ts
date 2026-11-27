import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import {
  IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, copyOutline, checkmarkOutline, trashOutline, linkOutline, mailOpenOutline } from 'ionicons/icons';

import { IOwnerInviteModel } from '../../core/model/owner-invite-model';
import { OwnerInviteRepository } from '../../core/repository/owner-invite-repository';
import { OwnerInviteService } from '../../core/service/owner-invite.service';
import { TokenStorageService } from '../../core/service/token-storage.service';

@Component({
  selector: 'app-owner-invites',
  standalone: true,
  templateUrl: './owner-invites.component.html',
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
  ],
})
export class OwnerInvitesComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly inviteRepo = inject(OwnerInviteRepository);
  private readonly inviteService = inject(OwnerInviteService);
  private readonly tokenStorage = inject(TokenStorageService);

  invites: IOwnerInviteModel[] = [];
  loading = true;
  loadError = '';

  note = '';
  generating = false;
  copiedCode = '';

  ngOnInit(): void {
    addIcons({ addOutline, copyOutline, checkmarkOutline, trashOutline, linkOutline, mailOpenOutline });
    this.load();
  }

  private load(): void {
    this.loading = true;
    this.inviteRepo.getAllInvites()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (invites) => {
          this.invites = invites.sort((a, b) => this.ts(b) - this.ts(a));
          this.loading = false;
        },
        error: () => { this.loadError = 'Failed to load invitations.'; this.loading = false; },
      });
  }

  async generate(): Promise<void> {
    this.generating = true;
    try {
      const uid = this.tokenStorage.getCurrentUserUid();
      const email = this.tokenStorage.decodeToken()?.email ?? null;
      if (!uid) return;
      await this.inviteService.generateInvite(uid, email, this.note);
      this.note = '';
      this.load();
    } finally {
      this.generating = false;
    }
  }

  inviteLink(code: string): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/register-company/${code}`;
  }

  async copyLink(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.inviteLink(code));
      this.copiedCode = code;
      setTimeout(() => { if (this.copiedCode === code) this.copiedCode = ''; }, 1800);
    } catch { /* ignore */ }
  }

  async revoke(invite: IOwnerInviteModel): Promise<void> {
    if (invite.consumed || !invite.code) return;
    await this.inviteRepo.deleteInvite(invite.code);
    this.load();
  }

  private ts(invite: IOwnerInviteModel): number {
    const v = (invite as { createdAt?: unknown }).createdAt;
    if (v instanceof Date) return v.getTime();
    if (typeof v === 'number') return v;
    // Firestore Timestamp
    if (v && typeof (v as { toMillis?: () => number }).toMillis === 'function') return (v as { toMillis: () => number }).toMillis();
    if (v && typeof (v as { seconds?: number }).seconds === 'number') return (v as { seconds: number }).seconds * 1000;
    return 0;
  }
}

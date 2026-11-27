import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { mailUnreadOutline } from 'ionicons/icons';
import { Auth, user, sendEmailVerification } from '@angular/fire/auth';

/**
 * Soft email-verification nudge. Shows a dismissable-free banner while the signed-in Firebase
 * user hasn't verified their email, with Resend + "I've verified" actions. Never blocks access.
 */
@Component({
  selector: 'app-email-verify-banner',
  standalone: true,
  imports: [IonIcon],
  template: `
    @if (show) {
      <div class="evb">
        <ion-icon name="mail-unread-outline"></ion-icon>
        <div class="evb-text">
          <b>Verify your email.</b> We sent a link to {{ email }}. Confirm it to secure your account.
          @if (message) { <span class="evb-msg">{{ message }}</span> }
        </div>
        <div class="evb-actions">
          <button class="primary" (click)="resend()" [disabled]="sending">{{ sending ? 'Sending…' : 'Resend' }}</button>
          <button (click)="refresh()" [disabled]="checking">{{ checking ? 'Checking…' : "I've verified" }}</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .evb { display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
      background: rgba(244,212,124,.12); border: 1px solid rgba(244,212,124,.3);
      border-radius: 12px; padding: 12px 16px; margin: 0 0 16px; }
    .evb ion-icon { font-size: 20px; color: #f4d47c; flex: 0 0 auto; }
    .evb-text { flex: 1 1 240px; font-size: 14px; color: #cdd5e2; }
    .evb-text b { color: #f0f4f8; }
    .evb-msg { color: #7ff0b6; margin-left: 8px; font-weight: 600; }
    .evb-actions { display: flex; gap: 8px; }
    .evb-actions button { background: transparent; border: 1px solid rgba(255,255,255,.18);
      color: #f0f4f8; border-radius: 8px; padding: 7px 13px; font-size: 13px; font-weight: 600;
      cursor: pointer; font-family: inherit; }
    .evb-actions button.primary { background: #f4d47c; color: #1b2330; border-color: #f4d47c; }
    .evb-actions button:disabled { opacity: .6; cursor: default; }
  `],
})
export class EmailVerifyBannerComponent {
  private readonly auth = inject(Auth);

  show = false;
  email = '';
  sending = false;
  checking = false;
  message = '';

  constructor() {
    addIcons({ mailUnreadOutline });
    user(this.auth).pipe(takeUntilDestroyed()).subscribe((u) => {
      this.show = !!u && !u.emailVerified;
      this.email = u?.email ?? '';
    });
  }

  async resend(): Promise<void> {
    const current = this.auth.currentUser;
    if (!current || this.sending) return;
    this.sending = true;
    this.message = '';
    try {
      await sendEmailVerification(current);
      this.message = 'Sent — check your inbox.';
    } catch {
      this.message = 'Could not send right now. Try again shortly.';
    } finally {
      this.sending = false;
    }
  }

  async refresh(): Promise<void> {
    const current = this.auth.currentUser;
    if (!current || this.checking) return;
    this.checking = true;
    try {
      await current.reload();
      const refreshed = this.auth.currentUser;
      this.show = !!refreshed && !refreshed.emailVerified;
      this.message = this.show ? 'Not verified yet — click the link in your email first.' : '';
    } finally {
      this.checking = false;
    }
  }
}

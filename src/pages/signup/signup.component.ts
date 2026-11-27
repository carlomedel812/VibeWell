import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth, createUserWithEmailAndPassword, sendEmailVerification } from '@angular/fire/auth';
import { IonContent, IonIcon, IonSpinner, ViewWillEnter } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
  businessOutline,
  keyOutline,
} from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';
import { UserRepository } from '../../core/repository/user-repository';
import { UserRole } from '../../core/enum/user-role';
import { MembershipStatus } from '../../core/enum/membership-status';
import { TokenStorageService } from '../../core/service/token-storage.service';
import { CompanyService } from '../../core/service/company.service';
import { OwnerInviteService } from '../../core/service/owner-invite.service';
import { EmployeeInviteService } from '../../core/service/employee-invite.service';

type SignupMode = 'personal' | 'owner' | 'employee';

@Component({
  selector: 'app-signup',
  standalone: true,
  templateUrl: 'signup.component.html',
  styleUrls: ['signup.component.scss'],
  imports: [FormsModule, RouterLink, IonContent, IonIcon, IonSpinner],
})
export class SignupComponent implements ViewWillEnter {
  private readonly auth = inject(Auth);
  private readonly route = inject(ActivatedRoute);
  private readonly companyService = inject(CompanyService);
  private readonly ownerInviteService = inject(OwnerInviteService);
  private readonly employeeInviteService = inject(EmployeeInviteService);

  mode: SignupMode = 'personal';

  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';
  companyName = '';
  inviteCode = '';

  showPassword = false;
  showConfirmPassword = false;
  acceptPrivacy = false;
  isLoading = false;
  errorMessage = '';

  constructor(
    private readonly router: Router,
    private readonly userRepository: UserRepository,
    private readonly tokenStorageService: TokenStorageService,
  ) {
    addIcons({
      personOutline,
      mailOutline,
      lockClosedOutline,
      eyeOutline,
      eyeOffOutline,
      businessOutline,
      keyOutline,
    });
  }

  ionViewWillEnter(): void {
    this.clearInputs();
    this.mode = (this.route.snapshot.data['signupMode'] as SignupMode) ?? 'personal';
    const code = this.route.snapshot.paramMap.get('code') || this.route.snapshot.queryParamMap.get('code');
    if (code) {
      if (this.mode === 'owner') {
        this.inviteCode = this.ownerInviteService.normalizeCode(code);
      } else if (this.mode === 'employee') {
        this.inviteCode = this.employeeInviteService.normalizeCode(code);
      }
    }
  }

  get headingTitle(): string {
    return this.mode === 'owner' ? 'Create a Company'
      : this.mode === 'employee' ? 'Join Your Team'
      : 'Create Account';
  }
  get headingTagline(): string {
    return this.mode === 'owner' ? 'Set up your company to give tests to your team.'
      : this.mode === 'employee' ? 'Enter your invitation code to join your team.'
      : 'Join OpenKeyID and begin your journey.';
  }
  get submitLabel(): string {
    return this.mode === 'owner' ? 'Create Company'
      : this.mode === 'employee' ? 'Join & Continue'
      : 'Create Account';
  }
  get brandIcon(): string {
    return this.mode === 'owner' ? 'business-outline'
      : this.mode === 'employee' ? 'key-outline'
      : 'person-outline';
  }

  clearInputs(): void {
    this.firstName = '';
    this.lastName = '';
    this.email = '';
    this.password = '';
    this.confirmPassword = '';
    this.companyName = '';
    this.inviteCode = '';
    this.errorMessage = '';
    this.showPassword = false;
    this.showConfirmPassword = false;
    this.isLoading = false;
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  async onSubmit(): Promise<void> {
    if (!this.firstName || !this.lastName || !this.email || !this.password || !this.confirmPassword) {
      this.errorMessage = 'Please complete all required fields.';
      return;
    }
    if (this.mode === 'owner' && !this.companyName.trim()) {
      this.errorMessage = 'Please enter your company name.';
      return;
    }
    if (this.mode === 'owner' && !this.ownerInviteService.normalizeCode(this.inviteCode)) {
      this.errorMessage = 'An invitation code is required to create a company.';
      return;
    }
    if (this.mode === 'employee' && !this.employeeInviteService.normalizeCode(this.inviteCode)) {
      this.errorMessage = 'An invitation code is required to join a company.';
      return;
    }
    if (this.password.length < 8) {
      this.errorMessage = 'Password must be at least 8 characters.';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }
    if (!this.acceptPrivacy) {
      this.errorMessage = 'Please accept the Privacy Policy and Terms of Service.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    try {
      // For employees, validate the single-use invitation BEFORE creating the account (public lookup doc).
      let employeeCompanyId: string | null = null;
      if (this.mode === 'employee') {
        const invite = await this.employeeInviteService.resolveUsableInvite(this.inviteCode);
        if (!invite) {
          this.errorMessage = 'This invitation is invalid or has already been used. Please ask your company for a new one.';
          this.isLoading = false;
          return;
        }
        employeeCompanyId = invite.companyId;
      }

      // For owners, the invitation must exist and be unused BEFORE creating the account.
      if (this.mode === 'owner') {
        const invite = await this.ownerInviteService.resolveUsableInvite(this.inviteCode);
        if (!invite) {
          this.errorMessage = 'This invitation is invalid or has already been used. Please request a new invite.';
          this.isLoading = false;
          return;
        }
      }

      const credential = await createUserWithEmailAndPassword(
        this.auth,
        this.email,
        this.password,
      );

      // Soft email verification: send the link; never block signup if it fails to send.
      try { await sendEmailVerification(credential.user); } catch { /* non-blocking */ }

      let role = UserRole.USER;
      let companyId: string | null = null;

      if (this.mode === 'owner') {
        role = UserRole.OWNER;
        const company = await this.companyService.createCompanyForOwner(this.companyName, credential.user.uid);
        companyId = company.id;
      } else if (this.mode === 'employee') {
        role = UserRole.USER;
        companyId = employeeCompanyId;
      }

      const now = new Date();
      await this.userRepository.setUser(credential.user.uid, {
        email: this.email,
        firstName: this.firstName,
        lastName: this.lastName,
        isActive: true,
        role,
        companyId,
        membershipStatus: this.mode === 'employee' ? MembershipStatus.ACTIVE : null,
        createdAt: now,
        updatedAt: now,
        acceptedTermsAndPrivacyAgreement: true,
      });

      const user = await firstValueFrom(this.userRepository.getUserById(credential.user.uid));

      if (!user) {
        this.errorMessage = 'User profile not found. Please contact support.';
        return;
      }

      // Mark the invite used only after the profile exists; never let this block a valid signup.
      if (this.mode === 'owner' && companyId) {
        try {
          await this.ownerInviteService.consumeInvite(this.inviteCode, credential.user.uid, this.email, companyId);
        } catch { /* invite stays active; an admin can revoke it manually */ }
      } else if (this.mode === 'employee') {
        try {
          await this.employeeInviteService.consumeInvite(this.inviteCode, credential.user.uid, this.email);
        } catch { /* invite stays active; the owner can revoke it manually */ }
      }

      this.tokenStorageService.createToken(credential.user.uid, user);
      await this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error: unknown) {
      this.errorMessage = this.parseAuthError(error);
    } finally {
      this.isLoading = false;
    }
  }

  private parseAuthError(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password is too weak. Please choose a stronger password.';
      default:
        return 'Registration failed. Please try again.';
    }
  }
}

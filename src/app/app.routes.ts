import { Routes } from '@angular/router';

import { authChildGuard, authGuard } from '../core/guards/auth.guard';
import { UserRole } from '../core/enum/user-role';
import { guestGuard } from '../core/guards/guest.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../pages/landing/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../pages/signup/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: 'register-company',
    canActivate: [guestGuard],
    data: { signupMode: 'owner' },
    loadComponent: () =>
      import('../pages/signup/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: 'register-company/:code',
    canActivate: [guestGuard],
    data: { signupMode: 'owner' },
    loadComponent: () =>
      import('../pages/signup/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: 'join-company',
    canActivate: [guestGuard],
    data: { signupMode: 'employee' },
    loadComponent: () =>
      import('../pages/signup/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: 'join-company/:code',
    canActivate: [guestGuard],
    data: { signupMode: 'employee' },
    loadComponent: () =>
      import('../pages/signup/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../pages/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: 'home',
    canActivate: [authGuard],
    canActivateChild: [authChildGuard],
    data: { roles: [UserRole.ADMIN, UserRole.USER, UserRole.OWNER] },
    loadComponent: () =>
      import('../pages/home/home.component').then((m) => m.HomeComponent),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        data: { roles: [UserRole.ADMIN, UserRole.USER] },
        loadComponent: () =>
          import('../pages/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'users-management',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/users-management/users-management.component').then(
            (m) => m.UsersManagementComponent,
          ),
      },
      {
        path: 'profile',
        data: { roles: [UserRole.ADMIN, UserRole.USER] },
        loadComponent: () =>
          import('../pages/profile/profile.component').then(
            (m) => m.ProfileComponent,
          ),
      },
      {
        path: 'assessment/:id',
        data: { roles: [UserRole.ADMIN, UserRole.USER, UserRole.OWNER] },
        loadComponent: () =>
          import('../pages/assessment/assessment.component').then(
            (m) => m.AssessmentComponent,
          ),
      },
      {
        path: 'assessment-result/:id',
        data: { roles: [UserRole.ADMIN, UserRole.USER, UserRole.OWNER] },
        loadComponent: () =>
          import('../pages/assessment-result/assessment-result.page').then(
            (m) => m.AssessmentResultPage,
          ),
      },
      {
        path: 'manage-assessment',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/manage-assessment/manage-assessment.component').then(
            (m) => m.ManageAssessmentComponent,
          ),
      },
      {
        path: 'manage-outcomes',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/manage-outcomes/manage-outcomes.component').then(
            (m) => m.ManageOutcomesComponent,
          ),
      },
      {
        path: 'company-dashboard',
        data: { roles: [UserRole.OWNER] },
        loadComponent: () =>
          import('../pages/company-dashboard/company-dashboard.component').then(
            (m) => m.CompanyDashboardComponent,
          ),
      },
      {
        path: 'company-compare',
        data: { roles: [UserRole.OWNER] },
        loadComponent: () =>
          import('../pages/company-compare/company-compare.component').then(
            (m) => m.CompanyCompareComponent,
          ),
      },
      {
        path: 'owner-invites',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/owner-invites/owner-invites.component').then(
            (m) => m.OwnerInvitesComponent,
          ),
      },
      {
        path: 'matching-guide',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/matching-guide/matching-guide.component').then(
            (m) => m.MatchingGuideComponent,
          ),
      },
      {
        path: 'manage-assessment/:id/profiles',
        data: { roles: [UserRole.ADMIN] },
        loadComponent: () =>
          import('../pages/manage-assessment/assessment-profiles/assessment-profiles.component').then(
            (m) => m.AssessmentProfilesComponent,
          ),
      },
    ],
  },
];

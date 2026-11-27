import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import {
  IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkOutline, addOutline, closeOutline, createOutline, openOutline, businessOutline, sparklesOutline, timeOutline, linkOutline, trashOutline, personRemoveOutline } from 'ionicons/icons';

import { ICompanyModel } from '../../core/model/company-model';
import { IUserModel } from '../../core/model/user-model';
import { IAssessmentModel } from '../../core/model/assessment-model';
import { IAssessmentAnswerModel } from '../../core/model/assessment-answer-model';
import { IAssessmentAssignmentModel } from '../../core/model/assessment-assignment-model';
import { IEmployeeInviteModel } from '../../core/model/employee-invite-model';
import { AssignmentStatus } from '../../core/enum/assignment-status';
import { MembershipStatus } from '../../core/enum/membership-status';
import { CompanyRepository } from '../../core/repository/company-repository';
import { UserRepository } from '../../core/repository/user-repository';
import { AssessmentRepository } from '../../core/repository/assessment-repository';
import { AssessmentAnswerRepository } from '../../core/repository/assessment-answer-repository';
import { AssessmentAssignmentRepository } from '../../core/repository/assessment-assignment-repository';
import { EmployeeInviteRepository } from '../../core/repository/employee-invite-repository';
import { EmployeeInviteService } from '../../core/service/employee-invite.service';
import { TokenStorageService } from '../../core/service/token-storage.service';
import { EmailVerifyBannerComponent } from '../shared/email-verify-banner/email-verify-banner.component';
import { displayFullName } from '../../core/utils/string.util';

interface RosterItem {
  assignment: IAssessmentAssignmentModel;
  assessmentTitle: string;
  status: AssignmentStatus;
}
interface RosterRow {
  employee: IUserModel;
  items: RosterItem[];
}
type SelfTestState = 'new' | 'resume' | 'completed';
interface SelfTestCard {
  assessment: IAssessmentModel;
  status: SelfTestState;
}

@Component({
  selector: 'app-company-dashboard',
  standalone: true,
  templateUrl: './company-dashboard.component.html',
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
    EmailVerifyBannerComponent,
  ],
})
export class CompanyDashboardComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly companyRepo = inject(CompanyRepository);
  private readonly userRepo = inject(UserRepository);
  private readonly assessmentRepo = inject(AssessmentRepository);
  private readonly answerRepo = inject(AssessmentAnswerRepository);
  private readonly assignmentRepo = inject(AssessmentAssignmentRepository);
  private readonly inviteRepo = inject(EmployeeInviteRepository);
  private readonly inviteService = inject(EmployeeInviteService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);

  readonly AssignmentStatus = AssignmentStatus;

  company: ICompanyModel | null = null;
  employees: IUserModel[] = [];
  assessments: IAssessmentModel[] = [];
  assignments: IAssessmentAssignmentModel[] = [];
  roster: RosterRow[] = [];
  myTests: SelfTestCard[] = [];

  // employee invites
  invites: IEmployeeInviteModel[] = [];
  inviteNote = '';
  generatingInvite = false;
  copiedInviteCode = '';
  removingMemberId = '';

  loading = true;
  loadError = '';

  // assign panel
  selectedAssessmentId = '';
  selectedEmployeeIds = new Set<string>();
  assigning = false;
  assignMessage = '';

  // rename
  editingName = false;
  nameDraft = '';
  savingName = false;

  constructor() {
    addIcons({ checkmarkOutline, addOutline, closeOutline, createOutline, openOutline, businessOutline, sparklesOutline, timeOutline, linkOutline, trashOutline, personRemoveOutline });
  }

  ngOnInit(): void {
    this.load();
  }

  private async load(): Promise<void> {
    this.loading = true;
    this.loadError = '';
    try {
      const uid = this.tokenStorage.getCurrentUserUid();
      if (!uid) { this.loadError = 'Not signed in.'; this.loading = false; return; }

      const companies = await firstValueFrom(this.companyRepo.getCompaniesByOwner(uid));
      this.company = companies[0] ?? null;
      if (!this.company?.id) { this.loadError = 'No company found for this owner.'; this.loading = false; return; }

      const [employees, assessments, assignments, myAnswers, invites] = await Promise.all([
        firstValueFrom(this.userRepo.getUsersByCompanyId(this.company.id)),
        firstValueFrom(this.assessmentRepo.getEnabledAssessments()),
        firstValueFrom(this.assignmentRepo.getAssignmentsByCompany(this.company.id)),
        firstValueFrom(this.answerRepo.getAssessmentAnswersByUserId(uid)),
        firstValueFrom(this.inviteRepo.getInvitesByCompany(this.company.id)),
      ]);

      this.employees = this.activeMembers(employees, uid);
      this.assessments = assessments;
      this.assignments = assignments;
      this.invites = this.sortInvites(invites);
      this.buildMyTests(myAnswers);

      await this.buildRoster();
      this.loading = false;
    } catch {
      this.loadError = 'Failed to load the company dashboard.';
      this.loading = false;
    }
  }

  private async buildRoster(): Promise<void> {
    const titleOf = (id: string) => this.assessments.find((a) => a.id === id)?.title ?? 'Assessment';
    const rows: RosterRow[] = [];
    for (const employee of this.employees) {
      const answers = await firstValueFrom(this.answerRepo.getAssessmentAnswersByUserId(employee.id!));
      const answerByAssessment = new Map(answers.map((ans) => [ans.assessmentId, ans]));
      const items = this.assignments
        .filter((asg) => asg.employeeId === employee.id)
        .map((asg) => {
          const ans = answerByAssessment.get(asg.assessmentId);
          const status = ans?.completed ? AssignmentStatus.COMPLETED
            : ans ? AssignmentStatus.IN_PROGRESS
            : AssignmentStatus.ASSIGNED;
          return { assignment: asg, assessmentTitle: titleOf(asg.assessmentId), status };
        })
        .sort((a, b) => a.assessmentTitle.localeCompare(b.assessmentTitle));
      rows.push({ employee, items });
    }
    this.roster = rows;
  }

  // ----- Owner's own tests (owner as participant) -----
  private buildMyTests(answers: IAssessmentAnswerModel[]): void {
    // Keep the most telling answer per assessment (a completed one wins over an in-progress one).
    const latest = new Map<string, IAssessmentAnswerModel>();
    for (const ans of answers) {
      const existing = latest.get(ans.assessmentId);
      if (!existing || (ans.completed && !existing.completed)) latest.set(ans.assessmentId, ans);
    }
    this.myTests = this.assessments.map((assessment) => {
      const ans = assessment.id ? latest.get(assessment.id) : undefined;
      const status: SelfTestState = ans?.completed ? 'completed' : ans ? 'resume' : 'new';
      return { assessment, status };
    });
  }

  takeTest(assessmentId: string): void {
    this.router.navigate(['/home/assessment', assessmentId]);
  }
  viewMyResult(assessmentId: string): void {
    const uid = this.tokenStorage.getCurrentUserUid();
    this.router.navigate(['/home/assessment-result', assessmentId], uid ? { queryParams: { userId: uid } } : {});
  }
  selfStatusLabel(s: SelfTestState): string {
    return s === 'completed' ? 'Completed' : s === 'resume' ? 'In progress' : 'Not started';
  }

  // ----- Membership helpers -----
  /** Company members minus the owner and anyone removed/blocked. */
  private activeMembers(users: IUserModel[], ownerUid: string): IUserModel[] {
    return users
      .filter((e) => e.id !== ownerUid && e.membershipStatus !== MembershipStatus.REJECTED)
      .sort((a, b) => (a.firstName || '').localeCompare(b.firstName || ''));
  }

  // ----- Employee invites -----
  private sortInvites(invites: IEmployeeInviteModel[]): IEmployeeInviteModel[] {
    return [...invites].sort((a, b) => this.inviteTs(b) - this.inviteTs(a));
  }
  private inviteTs(invite: IEmployeeInviteModel): number {
    const v = (invite as { createdAt?: unknown }).createdAt;
    if (v instanceof Date) return v.getTime();
    if (typeof v === 'number') return v;
    if (v && typeof (v as { toMillis?: () => number }).toMillis === 'function') return (v as { toMillis: () => number }).toMillis();
    if (v && typeof (v as { seconds?: number }).seconds === 'number') return (v as { seconds: number }).seconds * 1000;
    return 0;
  }

  async generateInvite(): Promise<void> {
    if (!this.company?.id) return;
    this.generatingInvite = true;
    try {
      const uid = this.tokenStorage.getCurrentUserUid();
      const email = this.tokenStorage.decodeToken()?.email ?? null;
      if (!uid) return;
      await this.inviteService.generateInvite(this.company.id, this.company.name, uid, email, this.inviteNote);
      this.inviteNote = '';
      this.invites = this.sortInvites(await firstValueFrom(this.inviteRepo.getInvitesByCompany(this.company.id)));
    } finally {
      this.generatingInvite = false;
    }
  }

  inviteLink(code: string): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/join-company/${code}`;
  }

  async copyInviteLink(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.inviteLink(code));
      this.copiedInviteCode = code;
      setTimeout(() => { if (this.copiedInviteCode === code) this.copiedInviteCode = ''; }, 1800);
    } catch { /* ignore */ }
  }

  async revokeInvite(invite: IEmployeeInviteModel): Promise<void> {
    if (invite.consumed || !invite.code || !this.company?.id) return;
    await this.inviteRepo.deleteInvite(invite.code);
    this.invites = this.sortInvites(await firstValueFrom(this.inviteRepo.getInvitesByCompany(this.company.id)));
  }

  // ----- Remove a member (blocks + hides them) -----
  async removeMember(employee: IUserModel): Promise<void> {
    if (!employee.id || !this.company?.id) return;
    const ok = typeof window === 'undefined' || window.confirm(
      `Remove ${this.fullName(employee)} from your company? They'll be blocked and hidden from your roster and comparisons.`,
    );
    if (!ok) return;
    const uid = this.tokenStorage.getCurrentUserUid();
    this.removingMemberId = employee.id;
    try {
      await this.userRepo.updateUser(employee.id, { membershipStatus: MembershipStatus.REJECTED });
      const users = await firstValueFrom(this.userRepo.getUsersByCompanyId(this.company.id));
      this.employees = this.activeMembers(users, uid ?? '');
      await this.buildRoster();
    } finally {
      this.removingMemberId = '';
    }
  }

  // ----- Assign -----
  toggleEmployee(id: string): void {
    if (this.selectedEmployeeIds.has(id)) this.selectedEmployeeIds.delete(id);
    else this.selectedEmployeeIds.add(id);
  }
  allSelected(): boolean {
    return this.employees.length > 0 && this.selectedEmployeeIds.size === this.employees.length;
  }
  toggleAll(): void {
    if (this.allSelected()) this.selectedEmployeeIds.clear();
    else this.employees.forEach((e) => this.selectedEmployeeIds.add(e.id!));
  }
  isAssignedAlready(employeeId: string, assessmentId: string): boolean {
    return this.assignments.some((a) => a.employeeId === employeeId && a.assessmentId === assessmentId);
  }
  canAssign(): boolean {
    return !!this.selectedAssessmentId && this.selectedEmployeeIds.size > 0 && !this.assigning;
  }
  async assign(): Promise<void> {
    if (!this.company?.id || !this.canAssign()) return;
    this.assigning = true;
    this.assignMessage = '';
    const uid = this.tokenStorage.getCurrentUserUid()!;
    const now = new Date();
    try {
      const targets = [...this.selectedEmployeeIds].filter((eid) => !this.isAssignedAlready(eid, this.selectedAssessmentId));
      await Promise.all(targets.map((eid) => this.assignmentRepo.createAssignment({
        companyId: this.company!.id!,
        assessmentId: this.selectedAssessmentId,
        employeeId: eid,
        assignedBy: uid,
        status: AssignmentStatus.ASSIGNED,
        assignedAt: now,
        completedAt: null,
        answerId: null,
      })));
      const skipped = this.selectedEmployeeIds.size - targets.length;
      this.assignMessage = `Assigned to ${targets.length} employee${targets.length === 1 ? '' : 's'}.` + (skipped ? ` ${skipped} already had it.` : '');
      this.selectedEmployeeIds.clear();
      this.selectedAssessmentId = '';
      this.assignments = await firstValueFrom(this.assignmentRepo.getAssignmentsByCompany(this.company.id));
      await this.buildRoster();
    } catch {
      this.assignMessage = 'Something went wrong while assigning. Please try again.';
    } finally {
      this.assigning = false;
    }
  }

  // ----- Roster actions -----
  viewResult(employeeId: string, assessmentId: string): void {
    this.router.navigate(['/home/assessment-result', assessmentId], {
      queryParams: { userId: employeeId, ref: 'admin' },
    });
  }

  async unassign(item: RosterItem): Promise<void> {
    if (!item.assignment.id) return;
    const ok = typeof window === 'undefined' || window.confirm(`Remove "${item.assessmentTitle}" from this employee?`);
    if (!ok) return;
    await this.assignmentRepo.deleteAssignment(item.assignment.id);
    if (this.company?.id) {
      this.assignments = await firstValueFrom(this.assignmentRepo.getAssignmentsByCompany(this.company.id));
      await this.buildRoster();
    }
  }

  // ----- Rename company -----
  startEditName(): void {
    this.nameDraft = this.company?.name ?? '';
    this.editingName = true;
  }
  cancelEditName(): void {
    this.editingName = false;
    this.nameDraft = '';
  }
  async saveName(): Promise<void> {
    const next = this.nameDraft.trim();
    if (!this.company?.id || !next || next === this.company.name) { this.editingName = false; return; }
    this.savingName = true;
    try {
      await this.companyRepo.updateCompany(this.company.id, { name: next });
      // Keep the public join-code lookup's company name in sync.
      if (this.company.joinCode) {
        await this.companyRepo.setJoinCode(this.company.joinCode, { companyId: this.company.id, companyName: next });
      }
      this.company = { ...this.company, name: next };
      this.editingName = false;
    } finally {
      this.savingName = false;
    }
  }

  statusLabel(s: AssignmentStatus): string {
    return s === AssignmentStatus.COMPLETED ? 'Completed'
      : s === AssignmentStatus.IN_PROGRESS ? 'In progress'
      : 'Assigned';
  }
  statusClass(s: AssignmentStatus): string {
    return s === AssignmentStatus.COMPLETED ? 'done'
      : s === AssignmentStatus.IN_PROGRESS ? 'progress'
      : 'assigned';
  }
  fullName(u: IUserModel): string {
    return displayFullName(u.firstName, u.lastName, u.email);
  }
}

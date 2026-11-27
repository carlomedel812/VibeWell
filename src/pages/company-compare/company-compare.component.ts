import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { downloadOutline, peopleOutline } from 'ionicons/icons';

import { IUserModel } from '../../core/model/user-model';
import { MembershipStatus } from '../../core/enum/membership-status';
import { displayFullName } from '../../core/utils/string.util';
import { IAssessmentModel } from '../../core/model/assessment-model';
import {
  ITraitListOutcomeModel as ITraitListLayerOutcome,
  IBigFivePersonalityTraitOutcomeModel as IBigFiveLayerOutcome,
} from '../../core/model/assessment-outcome-model';
import { AssessmentLayerType } from '../../core/enum/assessment-layer-type';
import { CompanyRepository } from '../../core/repository/company-repository';
import { UserRepository } from '../../core/repository/user-repository';
import { AssessmentRepository } from '../../core/repository/assessment-repository';
import { AssessmentAnswerRepository } from '../../core/repository/assessment-answer-repository';
import { AssessmentOutcomeRepository } from '../../core/repository/assessment-outcome-repository';
import { TraitListOutcomeRepository } from '../../core/repository/trait-list-outcome-repository';
import { ResultSummaryRepository } from '../../core/repository/result-summary-repository';
import { TokenStorageService } from '../../core/service/token-storage.service';
import { MatchingService, ArchLite, Band } from '../../core/service/matching.service';
import { GdriveImgPipe } from '../../core/utils/gdrive-img.pipe';

interface Ocean { o: number; c: number; e: number; a: number; n: number; }
interface Participant {
  employee: IUserModel;
  arch: ArchLite;
  ocean: Ocean | null;
}
interface FamilyStat { key: string; name: string; stone: string; color: string; count: number; }

@Component({
  selector: 'app-company-compare',
  standalone: true,
  templateUrl: './company-compare.component.html',
  imports: [
    CommonModule, FormsModule, GdriveImgPipe,
    IonHeader, IonToolbar, IonButtons, IonMenuButton, IonTitle, IonContent, IonSpinner, IonIcon,
  ],
})
export class CompanyCompareComponent implements OnInit {
  private readonly companyRepo = inject(CompanyRepository);
  private readonly userRepo = inject(UserRepository);
  private readonly assessmentRepo = inject(AssessmentRepository);
  private readonly answerRepo = inject(AssessmentAnswerRepository);
  private readonly outcomeRepo = inject(AssessmentOutcomeRepository);
  private readonly traitOutcomeRepo = inject(TraitListOutcomeRepository);
  private readonly summaryRepo = inject(ResultSummaryRepository);
  private readonly tokenStorage = inject(TokenStorageService);
  readonly match = inject(MatchingService);

  readonly OCEAN_KEYS: { k: keyof Ocean; label: string }[] = [
    { k: 'o', label: 'O' }, { k: 'c', label: 'C' }, { k: 'e', label: 'E' }, { k: 'a', label: 'A' }, { k: 'n', label: 'N' },
  ];

  companyId: string | null = null;
  assessments: IAssessmentModel[] = [];
  selectedAssessmentId = '';
  selectedAssessmentTitle = '';

  loading = true;
  loadError = '';
  computing = false;

  participants: Participant[] = [];
  pendingNames: string[] = [];
  cellReason = '';
  focusId = '';            // "best teammates for" selection

  constructor() { addIcons({ downloadOutline, peopleOutline }); }

  ngOnInit(): void { this.init(); }

  private async init(): Promise<void> {
    this.loading = true;
    try {
      const uid = this.tokenStorage.getCurrentUserUid();
      if (!uid) { this.loadError = 'Not signed in.'; this.loading = false; return; }
      const companies = await firstValueFrom(this.companyRepo.getCompaniesByOwner(uid));
      this.companyId = companies[0]?.id ?? null;
      if (!this.companyId) { this.loadError = 'No company found for this owner.'; this.loading = false; return; }
      this.assessments = await firstValueFrom(this.assessmentRepo.getEnabledAssessments());
      this.loading = false;
    } catch {
      this.loadError = 'Failed to load the compare view.';
      this.loading = false;
    }
  }

  async onAssessmentChange(): Promise<void> {
    this.participants = [];
    this.pendingNames = [];
    this.cellReason = '';
    this.focusId = '';
    this.selectedAssessmentTitle = this.assessments.find((a) => a.id === this.selectedAssessmentId)?.title ?? '';
    if (!this.selectedAssessmentId || !this.companyId) return;

    this.computing = true;
    try {
      // Include everyone active on the company — the owner is a participant too (shown as "You").
      // Removed/blocked members (membershipStatus REJECTED) are excluded.
      const employees = (await firstValueFrom(this.userRepo.getUsersByCompanyId(this.companyId)))
        .filter((e) => !!e.id && e.membershipStatus !== MembershipStatus.REJECTED);

      // Fast path: load denormalized summaries in ONE query; fall back to the per-employee
      // answer→outcome→archetype chain only for employees who don't have a summary yet.
      let summaryByUser = new Map<string, { arch: ArchLite; ocean: Ocean | null }>();
      try {
        const summaries = await firstValueFrom(this.summaryRepo.getByCompanyAndAssessment(this.companyId, this.selectedAssessmentId));
        summaryByUser = new Map(summaries
          .filter((s) => s.primaryTrait)
          .map((s) => [s.userId, {
            arch: { name: s.archetypeName, p: s.primaryTrait, s: s.secondaryTrait || 'NONE', imageUrl: s.archetypeImageUrl || '' },
            ocean: s.ocean ?? null,
          }]));
      } catch { /* missing index / rules — fall back entirely to the chain */ }

      const resolved = await Promise.all(employees.map(async (e) => {
        const cached = summaryByUser.get(e.id!);
        return cached ?? await this.resolveProfile(e);
      }));

      const participants: Participant[] = [];
      const pending: string[] = [];
      for (let i = 0; i < employees.length; i++) {
        const prof = resolved[i];
        if (prof) participants.push({ employee: employees[i], arch: prof.arch, ocean: prof.ocean });
        else pending.push(this.fullName(employees[i]));
      }
      this.participants = participants.sort((a, b) => this.fullName(a.employee).localeCompare(this.fullName(b.employee)));
      this.pendingNames = pending.sort();
    } catch {
      this.loadError = 'Failed to compute the comparison.';
    } finally {
      this.computing = false;
    }
  }

  /** Resolves an employee's archetype + OCEAN for the selected assessment, or null if not completed. */
  private async resolveProfile(employee: IUserModel): Promise<{ arch: ArchLite; ocean: Ocean | null } | null> {
    const answers = await firstValueFrom(
      this.answerRepo.getAssessmentAnswersByUserIdAndAssessmentId(employee.id!, this.selectedAssessmentId),
    );
    const answer = answers.find((a) => a.completed) ?? null;
    if (!answer?.id) return null;

    const outcomes = await firstValueFrom(this.outcomeRepo.getAssessmentOutcomesByAnswerId(answer.id));
    const outcome = outcomes[0];
    if (!outcome) return null;

    const traitLayer = outcome.layerOutcomes?.find((lo) => lo.layerType === AssessmentLayerType.TRAIT_LIST);
    const traitListOutcomeId = (traitLayer?.outcome as ITraitListLayerOutcome | undefined)?.traitListOutcomeId;
    if (!traitListOutcomeId) return null;

    const archetype = await firstValueFrom(this.traitOutcomeRepo.getTraitListOutcomeById(traitListOutcomeId));
    if (!archetype?.primaryTrait) return null;

    const bigFive = outcome.layerOutcomes?.find((lo) => lo.layerType === AssessmentLayerType.BIG_FIVE_PERSONALITY_TRAIT)
      ?.outcome as IBigFiveLayerOutcome | undefined;
    const ocean: Ocean | null = bigFive ? {
      o: Math.round(bigFive.opennesPercentile ?? 0),
      c: Math.round(bigFive.conscientiousnessPercentile ?? 0),
      e: Math.round(bigFive.extraversionPercentile ?? 0),
      a: Math.round(bigFive.agreeablenessPercentile ?? 0),
      n: Math.round(bigFive.neuroticismPercentile ?? 0),
    } : null;

    return {
      arch: {
        name: archetype.archetypeName,
        p: archetype.primaryTrait as unknown as string,
        s: (archetype.secondaryTrait as unknown as string) || 'NONE',
        imageUrl: archetype.animalPictureUrl || '',
      },
      ocean,
    };
  }

  get hasOcean(): boolean { return this.participants.some((p) => p.ocean); }

  // ----- Team insights -----
  get familyStats(): FamilyStat[] {
    const counts: Record<string, number> = {};
    for (const p of this.participants) counts[p.arch.p] = (counts[p.arch.p] ?? 0) + 1;
    return this.match.order
      .map((k) => ({ key: k, name: this.match.fam[k].name, stone: this.match.fam[k].stone, color: this.match.fam[k].color, count: counts[k] ?? 0 }))
      .filter((f) => f.count > 0)
      .sort((a, b) => b.count - a.count);
  }
  get driverCount(): number { return this.participants.filter((p) => this.match.fam[p.arch.p].role === 'driver').length; }
  get executorCount(): number { return this.participants.filter((p) => this.match.fam[p.arch.p].role === 'executor').length; }
  famColor(key: string): string { return this.match.fam[key].color; }

  // ----- Best teammates (role-fit, focused) -----
  get focus(): Participant | null { return this.participants.find((p) => p.employee.id === this.focusId) ?? null; }
  get rankedForFocus(): { p: Participant; band: Band; reason: string }[] {
    const f = this.focus;
    if (!f) return [];
    const ord: Record<string, number> = { ideal: 0, strong: 1, workable: 2, friction: 3 };
    return this.participants
      .filter((p) => p.employee.id !== f.employee.id)
      .map((p) => {
        const t = this.match.score(f.arch, p.arch);
        return { p, band: this.match.band(t), reason: this.match.reason(f.arch, p.arch) };
      })
      .sort((x, y) => ord[x.band] - ord[y.band] || this.fullName(x.p.employee).localeCompare(this.fullName(y.p.employee)));
  }

  // ----- Matrix helpers (row = client, col = assistant) -----
  cellBand(client: Participant, assistant: Participant): Band {
    return this.match.band(this.match.score(client.arch, assistant.arch));
  }
  cellLabel(client: Participant, assistant: Participant): string {
    return this.match.label(this.cellBand(client, assistant));
  }
  setCellReason(client: Participant, assistant: Participant): void {
    if (client.employee.id === assistant.employee.id) {
      this.cellReason = `${this.fullName(client.employee)} compared with themselves — pick two different people.`;
      return;
    }
    this.cellReason = `${this.fullName(client.employee)} as client → ${this.fullName(assistant.employee)} as assistant: ${this.match.reason(client.arch, assistant.arch)}`;
  }
  label(b: string): string { return this.match.label(b); }

  // ----- Export -----
  exportCsv(): void {
    const header = ['Employee', 'Email', 'Archetype', 'Primary', 'Secondary', 'O', 'C', 'E', 'A', 'N'];
    const rows = this.participants.map((p) => [
      this.fullName(p.employee), p.employee.email || '', p.arch.name,
      this.match.fam[p.arch.p].stone, p.arch.s !== 'NONE' ? this.match.fam[p.arch.s].stone : 'Apex',
      p.ocean ? String(p.ocean.o) : '', p.ocean ? String(p.ocean.c) : '', p.ocean ? String(p.ocean.e) : '',
      p.ocean ? String(p.ocean.a) : '', p.ocean ? String(p.ocean.n) : '',
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => this.csvCell(c)).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(this.selectedAssessmentTitle || 'compare').replace(/[^a-z0-9]+/gi, '-')}-team.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  private csvCell(v: string): string {
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }

  stoneStr(a: ArchLite): string { return this.match.stoneStr(a); }
  fullName(u: IUserModel): string { return displayFullName(u.firstName, u.lastName, u.email); }
  /** Visible label — marks the signed-in owner as "You". (CSV export keeps the plain name.) */
  displayName(u: IUserModel): string {
    const name = this.fullName(u);
    return u.id && u.id === this.tokenStorage.getCurrentUserUid() ? `${name} (You)` : name;
  }
}

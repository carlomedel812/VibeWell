import { Component, DestroyRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { informationCircleOutline } from 'ionicons/icons';
import { arrowForwardOutline } from 'ionicons/icons';

import { IAssessmentLayerModel } from '../../../../core/model/assessment-layer-model';
import { IAssessmentLayerAnswerTraitListModel } from '../../../../core/model/assessment-answer-model';
import { ITraitListAdjectiveModel } from '../../../../core/model/trait-list-adjective-model';
import { ITraitListConfigModel } from '../../../../core/model/trait-list-config-model';
import { TraitListAdjectiveRepository } from '../../../../core/repository/trait-list-adjective-repository';

type AssessmentLayerRecord = IAssessmentLayerModel & { id?: string };

@Component({
  selector: 'app-trait-list-layer',
  standalone: true,
  templateUrl: './trait-list-layer.component.html',
  styleUrls: ['./trait-list-layer.component.scss'],
  imports: [IonIcon, IonSpinner, FormsModule],
})
export class TraitListLayerComponent implements OnChanges {
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) layer!: AssessmentLayerRecord;
  @Input() initialSelectedTraits: ITraitListAdjectiveModel[] = [];
  @Input() displayTitle = 'Layer';
  @Output() back = new EventEmitter<void>();
  @Output() answerChange = new EventEmitter<IAssessmentLayerAnswerTraitListModel>();
  @Output() next = new EventEmitter<IAssessmentLayerAnswerTraitListModel>();

  traitListOptions: ITraitListAdjectiveModel[] = [];
  selectedTraitIds = new Set<string>();
  isLoading = false;
  loadError = '';
  searchText = '';
  private userHasInteracted = false;

  constructor(private readonly traitListAdjectiveRepository: TraitListAdjectiveRepository) {
    addIcons({ arrowForwardOutline, informationCircleOutline });
  }

  ngOnInit(): void {
    console.log(this.initialSelectedTraits);
  }

  get config(): ITraitListConfigModel {
    return this.layer.config as ITraitListConfigModel;
  }

  get selectedTraitCount(): number {
    return this.selectedTraitIds.size;
  }

  get selectionTarget(): number {
    return this.config?.selectionCount ?? 0;
  }

  get canProceed(): boolean {
    return this.selectionTarget > 0 && this.selectedTraitCount === this.selectionTarget;
  }

  get displayLayerNumber(): number {
    const parsedLayer = Number(this.layer?.layer);
    return Number.isFinite(parsedLayer) && parsedLayer > 0 ? parsedLayer : 1;
  }

  /** Words shown on the board, filtered by the search box (case-insensitive substring). */
  get filteredOptions(): ITraitListAdjectiveModel[] {
    const q = this.searchText.trim().toLowerCase();
    if (!q) return this.traitListOptions;
    return this.traitListOptions.filter((o) => (o.adjective || '').toLowerCase().includes(q));
  }

  /** Currently-selected words, for the selection tray. */
  get selectedOptions(): ITraitListAdjectiveModel[] {
    return this.traitListOptions.filter((o) => this.isTraitSelected(o));
  }

  /** Selection progress as a percentage of the target, for the progress bar. */
  get progressPercent(): number {
    if (this.selectionTarget <= 0) return 0;
    return Math.min(100, Math.round((this.selectedTraitCount / this.selectionTarget) * 100));
  }

  canSelectMore(option: ITraitListAdjectiveModel): boolean {
    if (this.isTraitSelected(option)) {
      return true;
    }

    if (this.selectionTarget <= 0) {
      return true;
    }

    return this.selectedTraitCount < this.selectionTarget;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['layer']?.currentValue) {
      this.userHasInteracted = false;
      this.loadTraitOptions();
      return;
    }

    if (changes['initialSelectedTraits'] && !this.userHasInteracted) {
      this.applyInitialSelections();
    }
  }

  toggleTraitSelection(option: ITraitListAdjectiveModel): void {
    this.userHasInteracted = true;
    const nextSelections = new Set(this.selectedTraitIds);
    const selectionKey = this.getOptionKey(option);

    if (nextSelections.has(selectionKey)) {
      nextSelections.delete(selectionKey);
    } else {
      if (!this.canSelectMore(option)) {
        return;
      }

      nextSelections.add(selectionKey);
    }

    this.selectedTraitIds = nextSelections;
    this.answerChange.emit(this.buildAnswerPayload());
  }

  isTraitSelected(option: ITraitListAdjectiveModel): boolean {
    return this.selectedTraitIds.has(this.getOptionKey(option));
  }

  onBack(): void {
    this.back.emit();
  }

  onNext(): void {
    if (!this.canProceed) {
      return;
    }

    this.next.emit(this.buildAnswerPayload());
  }

  private loadTraitOptions(): void {
    this.traitListOptions = [];
    this.selectedTraitIds = new Set<string>();
    this.loadError = '';

    const layerId = this.layer?.id;
    if (!layerId) {
      this.isLoading = false;
      this.loadError = 'Unable to load this layer choices right now.';
      return;
    }

    this.isLoading = true;
    this.traitListAdjectiveRepository.getTraitListAdjectivesByLayerId(layerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          this.traitListOptions = this.orderAllInterleaved(options);
          this.applyInitialSelections();
          this.isLoading = false;
        },
        error: (error) => {
          console.log('Error loading layer choices:', error);
          this.traitListOptions = [];
          this.isLoading = false;
          this.loadError = 'Unable to load this layer choices right now.';
        },
      });
  }

  /**
   * Show ALL adjectives in a STABLE, deterministic order (no per-session random sampling — a
   * random menu made results unreproducible across takes). Words are grouped by attribute,
   * sorted within each group, then round-robin interleaved so traits aren't visibly clustered
   * and no trait labels are implied. Duplicate words (a few adjectives are cross-loaded under
   * two attributes) are shown once, keeping the first occurrence, so the board has no visible
   * repeats. The order is identical on every take.
   */
  private orderAllInterleaved(options: ITraitListAdjectiveModel[]): ITraitListAdjectiveModel[] {
    const grouped = new Map<string, ITraitListAdjectiveModel[]>();
    for (const option of options) {
      const key = option.attribute ?? 'NONE';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(option);
    }

    const groups = [...grouped.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, arr]) => arr.slice().sort((x, y) => (x.adjective || '').localeCompare(y.adjective || '')));

    const seen = new Set<string>();
    const result: ITraitListAdjectiveModel[] = [];
    let index = 0;
    let added = true;
    while (added) {
      added = false;
      for (const group of groups) {
        if (index < group.length) {
          added = true;
          const option = group[index];
          const word = (option.adjective || '').toLowerCase();
          if (!seen.has(word)) {
            seen.add(word);
            result.push(option);
          }
        }
      }
      index++;
    }
    return result;
  }

  private applyInitialSelections(): void {
    if (this.traitListOptions.length === 0) {
      return;
    }

    const nextSelections = new Set(
      this.initialSelectedTraits
        .map((trait) => this.getOptionKey(trait))
        .filter((selectionKey) => !!selectionKey),
    );

    this.selectedTraitIds = nextSelections;
  }

  private buildAnswerPayload(): IAssessmentLayerAnswerTraitListModel {
    return {
      selectedTraits: this.traitListOptions.filter((option) => this.selectedTraitIds.has(this.getOptionKey(option))),
    };
  }

  private getOptionKey(option: ITraitListAdjectiveModel): string {
    return option.id || option.adjective;
  }
}

import { Component, DestroyRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonSpinner } from '@ionic/angular/standalone';

import { IAssessmentLayerModel } from '../../../../core/model/assessment-layer-model';
import {
  IAssessmentLayerAnswerBigFivePersonalityModel,
  IAssessmentLayerAnswerBigFivePersonalityOption,
} from '../../../../core/model/assessment-answer-model';
import { IBigFivePersonalityQuestionModel } from '../../../../core/model/big-five-personality-question';
import { IBigFivePersonalityTraitConfigModel } from '../../../../core/model/big-five-personality-trait-config-model';
import { BigFivePersonalityQuestionRepository } from '../../../../core/repository/big-five-personality-question-repository';

type AssessmentLayerRecord = IAssessmentLayerModel & { id?: string };

@Component({
  selector: 'app-big-five-personality-layer',
  standalone: true,
  templateUrl: './big-five-personality-layer.component.html',
  styleUrls: ['./big-five-personality-layer.component.scss'],
  imports: [IonSpinner],
})
export class BigFivePersonalityLayerComponent implements OnChanges {
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) layer!: AssessmentLayerRecord;
  @Input() initialSelectedOptions: IAssessmentLayerAnswerBigFivePersonalityOption[] = [];
  @Input() displayTitle = 'Layer';
  @Input() layerTypeLabel = 'Big Five Personality Trait';
  @Output() back = new EventEmitter<void>();
  @Output() answerChange = new EventEmitter<IAssessmentLayerAnswerBigFivePersonalityModel>();
  @Output() next = new EventEmitter<IAssessmentLayerAnswerBigFivePersonalityModel>();

  readonly scaleOptions = [1, 2, 3, 4, 5];

  questions: IBigFivePersonalityQuestionModel[] = [];
  questionResponses = new Map<number, number>();
  currentQuestionIndex = 0;
  isLoading = false;
  loadError = '';
  private userHasInteracted = false;

  constructor(private readonly bigFivePersonalityQuestionRepository: BigFivePersonalityQuestionRepository) {}

  get config(): IBigFivePersonalityTraitConfigModel {
    return this.layer.config as IBigFivePersonalityTraitConfigModel;
  }

  get totalQuestions(): number {
    return this.questions.length;
  }

  get currentQuestionNumber(): number {
    return this.totalQuestions === 0 ? 0 : this.currentQuestionIndex + 1;
  }

  get currentQuestion(): IBigFivePersonalityQuestionModel | null {
    return this.questions[this.currentQuestionIndex] ?? null;
  }

  get selectedScaleValue(): number | null {
    return this.questionResponses.get(this.currentQuestionIndex) ?? null;
  }

  get canGoPrevious(): boolean {
    return this.currentQuestionIndex > 0;
  }

  get canGoNext(): boolean {
    return this.selectedScaleValue !== null;
  }

  get hasSelectedScale(): boolean {
    return this.selectedScaleValue !== null;
  }

  get nextButtonLabel(): string {
    return this.isLastQuestion ? 'Finish Layer' : 'Next Question';
  }

  get isLastQuestion(): boolean {
    return this.currentQuestionIndex >= this.totalQuestions - 1;
  }

  get selectedProgressWidth(): number {
    if (this.selectedScaleValue === null) {
      return 0;
    }

    return ((this.selectedScaleValue - 1) / (this.scaleOptions.length - 1)) * 100;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['layer']?.currentValue) {
      this.userHasInteracted = false;
      this.loadQuestions();
      return;
    }

    if (changes['initialSelectedOptions'] && !this.userHasInteracted) {
      this.applyInitialSelections();
    }
  }

  selectScaleValue(value: number): void {
    this.userHasInteracted = true;
    this.questionResponses.set(this.currentQuestionIndex, value);
    this.questionResponses = new Map(this.questionResponses);
  }

  onBack(): void {
    if (this.canGoPrevious) {
      this.currentQuestionIndex -= 1;
      return;
    }

    this.back.emit();
  }

  onNext(): void {
    if (!this.canGoNext) {
      return;
    }

    const answerPayload = this.buildAnswerPayload();

    if (this.isLastQuestion) {
      this.next.emit(answerPayload);
      return;
    }

    this.answerChange.emit(answerPayload);
    this.currentQuestionIndex += 1;
  }

  trackScaleOption(_: number, option: number): number {
    return option;
  }

  private loadQuestions(): void {
    this.questions = [];
    this.questionResponses = new Map<number, number>();
    this.currentQuestionIndex = 0;
    this.loadError = '';

    const layerId = this.layer?.id;
    if (!layerId) {
      this.isLoading = false;
      this.loadError = 'Unable to load this question set right now.';
      return;
    }

    this.isLoading = true;
    this.bigFivePersonalityQuestionRepository.getBigFivePersonalityQuestionsByLayerId(layerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (questions) => {
          // Collect IDs of previously answered questions so they're always included
          const answeredIds = new Set(
            this.initialSelectedOptions.map((o) => o.questionId).filter(Boolean),
          );

          const pinned = questions.filter((q) => q.id && answeredIds.has(q.id));
          const rest = questions.filter((q) => !q.id || !answeredIds.has(q.id));
          this.shuffleArray(rest);

          // Always show ALL questions. The percentile formula assumes the full, fixed item set per
          // trait, so showing a random subset would miscalibrate scores AND make results
          // unreproducible across takes. Order stays randomized (it never affects scoring, which
          // sums per trait) to reduce response-set bias.
          this.questions = [...pinned, ...rest];

          this.applyInitialSelections();
          this.isLoading = false;
          this.loadError = this.questions.length === 0 ? 'No questions are configured for this layer yet.' : '';
        },
        error: (error) => {
          console.log('Error loading Big Five questions:', error);
          this.questions = [];
          this.isLoading = false;
          this.loadError = 'Unable to load this question set right now.';
        },
      });
  }

  private shuffleArray<T>(array: T[]): void {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  private applyInitialSelections(): void {
    const nextResponses = new Map<number, number>();

    this.questions.forEach((question, index) => {
      const questionId = question.id;
      if (!questionId) {
        return;
      }

      const savedOption = this.initialSelectedOptions.find((option) => option.questionId === questionId);
      if (savedOption) {
        nextResponses.set(index, savedOption.score);
      }
    });

    this.questionResponses = nextResponses;

    const firstUnansweredIndex = this.questions.findIndex((_, index) => !this.questionResponses.has(index));
    this.currentQuestionIndex = firstUnansweredIndex >= 0 ? firstUnansweredIndex : 0;
  }

  private buildAnswerPayload(): IAssessmentLayerAnswerBigFivePersonalityModel {
    return {
      selectedOption: this.questions
        .map((question, index) => {
          const score = this.questionResponses.get(index);
          if (!question.id || score === undefined) {
            return null;
          }

          return {
            questionId: question.id,
            score: question.scoringTypePositive ? score : 6 - score,
            trait: question.trait,
          } satisfies IAssessmentLayerAnswerBigFivePersonalityOption;
        })
        .filter((option): option is IAssessmentLayerAnswerBigFivePersonalityOption => option !== null),
    };
  }
}

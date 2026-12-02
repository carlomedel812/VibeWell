import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { shieldCheckmark, checkmarkCircle, warning, business, construct, people, flash, personCircle, shuffle } from 'ionicons/icons';
import { ITraitListOutcomesModel } from '../../../../core/model/trait-list-outcomes-model';
import { GdriveImgPipe } from '../../../../core/utils/gdrive-img.pipe';


@Component({
  selector: 'app-trait-list-outcome',
  templateUrl: './trait-list-outcome.component.html',
  styleUrls: ['./trait-list-outcome.component.scss'],
  standalone: true,
  imports: [CommonModule, IonIcon, IonSpinner, GdriveImgPipe]
})
export class TraitListOutcomeComponent implements OnChanges {
  @Input() outcome: ITraitListOutcomesModel | null = null;
  /** True when the archetype is a balanced blend (top traits scored closely) rather than a sharply-defined type. */
  @Input() isBlend: boolean | null | undefined = null;
  /** Full attribute score vector, used to name the closely-matched traits behind a blend. */
  @Input() traitScores: Record<string, number> | null | undefined = null;

  imageLoading = true;
  dynamicsCards: { icon: string; tag: string; title: string; value: string }[] = [];
  frictionPoint: { title: string; value: string } | null = null;

  private readonly fieldConfig: Record<string, { icon: string; tag: string; title: string }> = {
    optimalWorkEnvironment: { icon: 'business', tag: 'ENVIRONMENT', title: 'Optimal Work Environment' },
    conflictAndMeetingStyle: { icon: 'construct', tag: '', title: 'Friction Management' },
    delegationProfile: { icon: 'people', tag: '', title: 'Delegation' },
  };

  constructor() {
    addIcons({ shieldCheckmark, checkmarkCircle, warning, business, construct, people, flash, personCircle, shuffle });
  }

  /** The closely-scored traits (top 2) to name in the blend note, formatted for display. */
  get blendTraitLabels(): string[] {
    if (!this.traitScores) return [];
    return Object.entries(this.traitScores)
      .filter(([key, value]) => key !== 'NONE' && value > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([key]) => key.toLowerCase().split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['outcome'] && this.outcome?.operationalDynamics) {
      this.imageLoading = !!this.outcome.animalPictureUrl;
      const dyn = this.outcome.operationalDynamics;
      this.dynamicsCards = Object.keys(this.fieldConfig).filter(k => (dyn as any)[k]).map(k => ({
        ...this.fieldConfig[k],
        value: (dyn as any)[k] as string
      }));
      this.frictionPoint = dyn.frictionPoint
        ? { title: 'Friction Point', value: dyn.frictionPoint }
        : null;
    }
  }

  toArray(value: any): any[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object') return Object.values(value);
    return [];
  }
}

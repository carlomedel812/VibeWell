import { TraitAttribute } from '../enum/trait-attribute';
import { BigFivePersonalityTraitType } from '../enum/big-five-personality-trait-type';
import { BigFiveTraitScoreType } from '../enum/big-five-trait-score-type';
import { ITraitListAdjectiveModel } from '../model/trait-list-adjective-model';
import { IAssessmentLayerAnswerBigFivePersonalityOption } from '../model/assessment-answer-model';

export type TraitScoreMap = Record<TraitAttribute, number>;

function computeTraitListScores(selectedTraits: ITraitListAdjectiveModel[]): TraitScoreMap {
  const scores = Object.values(TraitAttribute).reduce((acc, attribute) => {
    acc[attribute] = 0;
    return acc;
  }, {} as TraitScoreMap);

  for (const trait of selectedTraits) {
    if (trait.attribute in scores) {
      scores[trait.attribute] += trait.scoringWeight;
    }
  }

  return scores;
}

/**
 * A secondary (and primary) trait is only committed when it beats the next-ranked attribute by
 * at least this many points. Within the margin the ranking is a statistical tie and would flip on
 * a trivially different answer set, so we return a "blend" instead of an arbitrary pick.
 * Tune this as the adjective weighting is calibrated: higher = stricter (more blends, fewer flips).
 */
export const TRAIT_SECONDARY_MARGIN = 1;

export interface TopTraitResult {
  /** Highest-scoring attribute (the archetype's primary). */
  primary: TraitAttribute;
  /** Second attribute — NONE when it isn't clearly ahead of the third (a single-trait blend). */
  secondary: TraitAttribute;
  /**
   * True when the archetype isn't cleanly separated: either the secondary ties the third
   * (no clear secondary) or the top two are within the margin (a balanced pair). Surface this
   * to present "a blend of X and Y" / "primarily X" rather than a falsely precise single archetype.
   */
  isBlend: boolean;
  /** Full attribute score vector — the stable, continuous signal underneath the categorical archetype. */
  scores: TraitScoreMap;
}

function getTopTraitAttributes(scores: TraitScoreMap): TopTraitResult {
  const ranked = Object.entries(scores)
    .filter(([key]) => key !== TraitAttribute.NONE)
    .map(([attr, score]) => ({ attr: attr as TraitAttribute, score }))
    // Score descending; ties broken deterministically by attribute name (documented, not enum order).
    .sort((a, b) => b.score - a.score || a.attr.localeCompare(b.attr));

  const s1 = ranked[0]?.score ?? 0;
  const s2 = ranked[1]?.score ?? 0;
  const s3 = ranked[2]?.score ?? 0;

  const primary = ranked[0]?.attr ?? TraitAttribute.NONE;
  // Secondary only when it clearly clears the third attribute; otherwise it's an arbitrary tie.
  const hasClearSecondary = s2 > 0 && (s2 - s3) >= TRAIT_SECONDARY_MARGIN;
  const secondary = hasClearSecondary ? ranked[1].attr : TraitAttribute.NONE;
  // Flag a blend when there's no clear secondary, or the top two are too close to order confidently.
  const isBlend = !hasClearSecondary || (s1 - s2) < TRAIT_SECONDARY_MARGIN;

  return { primary, secondary, isBlend, scores };
}

export function computeTopTraitAttributes(selectedTraits: ITraitListAdjectiveModel[]): TopTraitResult {
  const scores = computeTraitListScores(selectedTraits);
  return getTopTraitAttributes(scores);
}

export type BigFiveScoreMap = Record<BigFivePersonalityTraitType, number>;

export interface BigFiveTraitResult {
  percentile: number;
  level: BigFiveTraitScoreType;
}

export type BigFiveResultMap = Record<BigFivePersonalityTraitType, BigFiveTraitResult>;

export function computeBigFiveScores(selectedOptions: IAssessmentLayerAnswerBigFivePersonalityOption[]): BigFiveResultMap {
  const rawScores = Object.values(BigFivePersonalityTraitType).reduce((acc, trait) => {
    acc[trait] = 0;
    return acc;
  }, {} as BigFiveScoreMap);

  for (const option of selectedOptions) {
    if (option.trait in rawScores) {
      rawScores[option.trait] += option.score;
    }
  }

  const results = Object.values(BigFivePersonalityTraitType).reduce((acc, trait) => {
    const percentile = ((rawScores[trait] - 10) / 40) * 100;
    let level: BigFiveTraitScoreType;

    if (percentile > 66) {
      level = BigFiveTraitScoreType.HIGH;
    } else if (percentile >= 34) {
      level = BigFiveTraitScoreType.MEDIUM;
    } else {
      level = BigFiveTraitScoreType.LOW;
    }

    acc[trait] = { percentile: Math.round(percentile), level };
    return acc;
  }, {} as BigFiveResultMap);

  return results;
}

export function formatBigFiveProfile(results: BigFiveResultMap): string {
  return [
    `O:${results[BigFivePersonalityTraitType.OPENNESS].level}`,
    `C:${results[BigFivePersonalityTraitType.CONSCIENTIOUSNESS].level}`,
    `E:${results[BigFivePersonalityTraitType.EXTRAVERSION].level}`,
    `A:${results[BigFivePersonalityTraitType.AGREEABLENESS].level}`,
    `N:${results[BigFivePersonalityTraitType.NEUROTICISM].level}`,
  ].join(' | ');
}

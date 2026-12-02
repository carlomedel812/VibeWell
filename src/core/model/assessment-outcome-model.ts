import { AssessmentLayerType } from "../enum/assessment-layer-type";
import { IFirestoreDocumentModel } from "./firestore-document-model";

export interface IAssessmentOutcomeModel extends IFirestoreDocumentModel {
    assessmentAnswerId: string;
    generationComplete: boolean;
    layerOutcomes: ILayerOutcomeModel[];
}

export interface ILayerOutcomeModel {
    layerId: string;
    layerOrder: number;
    layerType: AssessmentLayerType;
    outcome: ITraitListOutcomeModel | IBigFivePersonalityTraitOutcomeModel;
}

export interface ITraitListOutcomeModel {
    traitListOutcomeId: string;
    /** Full attribute score vector — the stable continuous signal behind the archetype (for display/comparison). */
    traitScores?: Record<string, number>;
    /** True when the archetype is a blend (no clearly-separated secondary, or a balanced top pair). */
    isBlend?: boolean;
}

export interface IBigFivePersonalityTraitOutcomeModel {
    opennesPercentile: number;
    conscientiousnessPercentile: number;
    extraversionPercentile: number;
    neuroticismPercentile: number;
    agreeablenessPercentile: number;
    bigFiveTraitOutcomeId: string;
}
/**
 * Biological sex values accepted by anthropometric, dosing, and clinical
 * evaluation endpoints.
 */
export const BiologicalSex = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  INTERSEX: 'INTERSEX',
  UNKNOWN: 'UNKNOWN',
} as const;
/** Biological sex identifier string accepted by clinical endpoints. */
export type BiologicalSex = (typeof BiologicalSex)[keyof typeof BiologicalSex];

/**
 * Runtime UI module identifiers exposed by crosdat clinical embeds.
 */
export const EmbedModuleKind = {
  CLERKING: 'clerking',
  GROWTH_CHART: 'growth-chart',
  CLINICAL_CALCULATORS: 'clinical-calculators',
  DOSE_PRESCRIBER: 'dose-prescriber',
  NEONATAL_TPN: 'neonatal-tpn',
  CLINICAL_GUIDE: 'clinical-guide',
  EVIDENCE_ASK: 'evidence-ask',
  LABOUR_CARE_GUIDE: 'labour-care-guide',
  IMAGING_REPORT: 'imaging-report',
  LAB_RESULT_CHECK: 'lab-result-check',
  VACCINE_SCHEDULE: 'vaccine-schedule',
  EARLY_WARNING: 'early-warning',
  BLOOD_COMPATIBILITY: 'blood-compatibility',
  SCAN_VIEWER: 'scan-viewer',
  CAREGIVER_RETURN_SHEET: 'caregiver-return-sheet',
} as const;
/** Canonical runtime clinical embed module slug. */
export type EmbedModuleKind = (typeof EmbedModuleKind)[keyof typeof EmbedModuleKind];

/**
 * Canonical metadata for a runtime clinical embed module.
 */
export interface EmbedModuleCatalogEntry {
  /** Canonical module slug (`EmbedModuleKind`). */
  readonly id: EmbedModuleKind;
  /** Human-readable display label for UI pickers and directories. */
  readonly label: string;
  /** Exported React wrapper component name in `@crosdat/react`. */
  readonly reactComponent: string;
}

/**
 * Canonical catalog keyed by {@link EmbedModuleKind}. Adding a new member to
 * `EmbedModuleKind` requires adding its entry here so downstream tools (like
 * Studio and docs) stay in sync automatically.
 */
export const EMBED_MODULE_CATALOG: Readonly<Record<EmbedModuleKind, EmbedModuleCatalogEntry>> = {
  [EmbedModuleKind.CLERKING]: {
    id: EmbedModuleKind.CLERKING,
    label: 'Clerking Wizard',
    reactComponent: 'ClerkingEmbed',
  },
  [EmbedModuleKind.GROWTH_CHART]: {
    id: EmbedModuleKind.GROWTH_CHART,
    label: 'Growth Chart',
    reactComponent: 'GrowthChartEmbed',
  },
  [EmbedModuleKind.CLINICAL_CALCULATORS]: {
    id: EmbedModuleKind.CLINICAL_CALCULATORS,
    label: 'Clinical Calculators',
    reactComponent: 'ClinicalCalculatorsEmbed',
  },
  [EmbedModuleKind.DOSE_PRESCRIBER]: {
    id: EmbedModuleKind.DOSE_PRESCRIBER,
    label: 'Dose Prescriber',
    reactComponent: 'DosePrescriberEmbed',
  },
  [EmbedModuleKind.NEONATAL_TPN]: {
    id: EmbedModuleKind.NEONATAL_TPN,
    label: 'Neonatal TPN',
    reactComponent: 'NeonatalTpnEmbed',
  },
  [EmbedModuleKind.CLINICAL_GUIDE]: {
    id: EmbedModuleKind.CLINICAL_GUIDE,
    label: 'Clinical Guide',
    reactComponent: 'ClinicalGuideEmbed',
  },
  [EmbedModuleKind.EVIDENCE_ASK]: {
    id: EmbedModuleKind.EVIDENCE_ASK,
    label: 'Evidence Ask',
    reactComponent: 'ClinicalEvidenceAskEmbed',
  },
  [EmbedModuleKind.LABOUR_CARE_GUIDE]: {
    id: EmbedModuleKind.LABOUR_CARE_GUIDE,
    label: 'Labour Care Guide',
    reactComponent: 'LabourCareGuideEmbed',
  },
  [EmbedModuleKind.IMAGING_REPORT]: {
    id: EmbedModuleKind.IMAGING_REPORT,
    label: 'Imaging Report',
    reactComponent: 'ImagingReportEmbed',
  },
  [EmbedModuleKind.LAB_RESULT_CHECK]: {
    id: EmbedModuleKind.LAB_RESULT_CHECK,
    label: 'Lab Result Check',
    reactComponent: 'LabResultCheckEmbed',
  },
  [EmbedModuleKind.VACCINE_SCHEDULE]: {
    id: EmbedModuleKind.VACCINE_SCHEDULE,
    label: 'Vaccine Schedule',
    reactComponent: 'VaccineScheduleEmbed',
  },
  [EmbedModuleKind.EARLY_WARNING]: {
    id: EmbedModuleKind.EARLY_WARNING,
    label: 'Early Warning',
    reactComponent: 'EarlyWarningEmbed',
  },
  [EmbedModuleKind.BLOOD_COMPATIBILITY]: {
    id: EmbedModuleKind.BLOOD_COMPATIBILITY,
    label: 'Blood Compatibility',
    reactComponent: 'BloodCompatibilityEmbed',
  },
  [EmbedModuleKind.SCAN_VIEWER]: {
    id: EmbedModuleKind.SCAN_VIEWER,
    label: 'Scan Viewer (DICOM)',
    reactComponent: 'ScanViewerEmbed',
  },
  [EmbedModuleKind.CAREGIVER_RETURN_SHEET]: {
    id: EmbedModuleKind.CAREGIVER_RETURN_SHEET,
    label: 'Caregiver Return Sheet',
    reactComponent: 'CaregiverReturnSheetEmbed',
  },
};

/**
 * Ordered list of all runtime clinical embed modules derived from
 * {@link EMBED_MODULE_CATALOG}.
 */
export const EMBED_MODULE_LIST: readonly EmbedModuleCatalogEntry[] = Object.values(EMBED_MODULE_CATALOG);

/**
 * Pregnancy state used to choose reference ranges and early-warning scales.
 */
export const PregnancyContext = {
  NOT_PREGNANT: 'NOT_PREGNANT',
  PREGNANT: 'PREGNANT',
  TRIMESTER_1: 'TRIMESTER_1',
  TRIMESTER_2: 'TRIMESTER_2',
  TRIMESTER_3: 'TRIMESTER_3',
  INTRAPARTUM: 'INTRAPARTUM',
  POSTPARTUM: 'POSTPARTUM',
  LACTATING: 'LACTATING',
} as const;
/** Pregnancy context identifier string. */
export type PregnancyContext = (typeof PregnancyContext)[keyof typeof PregnancyContext];

/**
 * How a laboratory value compares with the reference range for the patient.
 * `INDETERMINATE` means no range fits the facts given.
 */
export const ResultInterpretation = {
  NORMAL: 'NORMAL',
  LOW: 'LOW',
  HIGH: 'HIGH',
  CRITICAL_LOW: 'CRITICAL_LOW',
  CRITICAL_HIGH: 'CRITICAL_HIGH',
  ABNORMAL_OTHER: 'ABNORMAL_OTHER',
  INDETERMINATE: 'INDETERMINATE',
} as const;
/** Laboratory value interpretation band string. */
export type ResultInterpretation = (typeof ResultInterpretation)[keyof typeof ResultInterpretation];

/**
 * AI assistance integration mode configured by a host application for crosdat embeds.
 *
 * - `crosdat-cloud`: Routes evidence Q&A and voice assistance through crosdat's managed gateway.
 * - `custom-endpoint`: Routes AI requests to a customer-configured inference endpoint URL.
 * - `host-callbacks`: Delegates AI prompts and voice capture to host-supplied callbacks.
 * - `disabled`: Hides AI assistance triggers while keeping deterministic clinical workflows active.
 */
export const ClinicalAiMode = {
  CROSDAT_CLOUD: 'crosdat-cloud',
  CUSTOM_ENDPOINT: 'custom-endpoint',
  HOST_CALLBACKS: 'host-callbacks',
  DISABLED: 'disabled',
} as const;
/** Host AI integration mode string. */
export type ClinicalAiMode = (typeof ClinicalAiMode)[keyof typeof ClinicalAiMode];

/**
 * Outcome status returned by citation-locked clinical evidence Q&A queries.
 *
 * - `ANSWERED`: Curated reference evidence supported a cited answer.
 * - `INSUFFICIENT_CURATED_EVIDENCE`: Curated bundle lacked sufficient evidence and abstained safely.
 */
export const EvidenceAnswerStatus = {
  ANSWERED: 'ANSWERED',
  INSUFFICIENT_CURATED_EVIDENCE: 'INSUFFICIENT_CURATED_EVIDENCE',
} as const;
/** Citation-locked evidence Q&A answer status string. */
export type EvidenceAnswerStatus =
  (typeof EvidenceAnswerStatus)[keyof typeof EvidenceAnswerStatus];

/**
 * Privacy-tiered telemetry mode configured on a licensee account or embed session.
 */
export const TelemetryMode = {
  OFF: 'off',
  ANONYMOUS_UX: 'anonymous_ux',
  CLINICAL_INSIGHTS: 'clinical_insights',
} as const;
/** Privacy-tiered telemetry mode string. */
export type TelemetryMode = (typeof TelemetryMode)[keyof typeof TelemetryMode];

/**
 * Built-in visual theme presets supported by crosdat runtime UI embeds.
 */
export const AppearanceThemePreset = {
  CROSDAT_LIGHT: 'crosdat-light',
  CROSDAT_DARK: 'crosdat-dark',
  NEUTRAL_DARK: 'neutral-dark',
  NEUTRAL_CLINICAL: 'neutral-clinical',
  HIGH_CONTRAST: 'high-contrast',
} as const;
/** Built-in visual theme preset identifier string. */
export type AppearanceThemePreset = (typeof AppearanceThemePreset)[keyof typeof AppearanceThemePreset];

/**
 * WHO 2025 AWaRe antibiotic stewardship classification categories.
 */
export const AwareStewardshipCategory = {
  ACCESS: 'ACCESS',
  WATCH: 'WATCH',
  RESERVE: 'RESERVE',
} as const;
/** WHO AWaRe antibiotic stewardship classification string. */
export type AwareStewardshipCategory =
  (typeof AwareStewardshipCategory)[keyof typeof AwareStewardshipCategory];

/**
 * Severity levels attached to clinical alerts, red flags, and dosing warnings.
 */
export const ClinicalAlertSeverity = {
  INFO: 'INFO',
  WARNING: 'WARNING',
  CRITICAL: 'CRITICAL',
} as const;
/** Clinical alert severity tier string. */
export type ClinicalAlertSeverity =
  (typeof ClinicalAlertSeverity)[keyof typeof ClinicalAlertSeverity];

/**
 * Standard medical terminology system identifiers returned in coded concepts.
 */
export const TerminologySystem = {
  SNOMED_CT: 'snomed',
  ICD_10: 'icd10',
  ICD_11: 'icd11',
  LOINC: 'loinc',
  RXNORM: 'rxnorm',
  WHO_ATC: 'atc',
} as const;
/** Standard medical terminology system identifier string. */
export type TerminologySystem = (typeof TerminologySystem)[keyof typeof TerminologySystem];

/**
 * Supported early-warning clinical deterioration scales.
 */
export const EarlyWarningScale = {
  PEWS: 'PEWS',
  NEWS2: 'NEWS2',
  MEOWS: 'MEOWS',
} as const;
/** Early-warning deterioration scale identifier string. */
export type EarlyWarningScale = (typeof EarlyWarningScale)[keyof typeof EarlyWarningScale];

/**
 * Risk severity tier returned by early-warning evaluation.
 */
export const EarlyWarningRiskTier = {
  LOW: 'LOW',
  LOW_MEDIUM: 'LOW_MEDIUM',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;
/** Early-warning clinical risk severity tier string. */
export type EarlyWarningRiskTier =
  (typeof EarlyWarningRiskTier)[keyof typeof EarlyWarningRiskTier];

/**
 * Canonical prescribing safety alert codes returned by `/v1/prescribing/check-safety`.
 */
export const PrescribingAlertCode = {
  EXCEEDS_MAX_SINGLE_DOSE: 'EXCEEDS_MAX_SINGLE_DOSE',
  EXCEEDS_MAX_DAILY_DOSE: 'EXCEEDS_MAX_DAILY_DOSE',
  ALLERGY_MATCH: 'ALLERGY_MATCH',
  ALLERGY_CROSS_REACTIVITY: 'ALLERGY_CROSS_REACTIVITY',
  PREGNANCY_SAFETY_ADVISORY: 'PREGNANCY_SAFETY_ADVISORY',
  RENAL_DOSE_ADJUSTMENT: 'RENAL_DOSE_ADJUSTMENT',
  RENAL_CONTRAINDICATED: 'RENAL_CONTRAINDICATED',
  ROUTE_FORMULATION_MISMATCH: 'ROUTE_FORMULATION_MISMATCH',
  ROUTE_NOT_DEFAULT_FOR_DRUG: 'ROUTE_NOT_DEFAULT_FOR_DRUG',
  DUPLICATE_ACTIVE_ORDER: 'DUPLICATE_ACTIVE_ORDER',
  INTERACTION: 'INTERACTION',
} as const;
/** Canonical prescribing safety alert code string. */
export type PrescribingAlertCode =
  (typeof PrescribingAlertCode)[keyof typeof PrescribingAlertCode];

// Review localized caregiver return criteria before enabling non-English caregiver sheet locales.
/**
 * Locale identifier accepted by the caregiver urgent-return sheet API.
 * Restricted to English (`'en'`) until localized sources are clinically verified.
 */
export const CaregiverSheetLanguage = {
  EN: 'en',
} as const;
/** Union of active caregiver urgent-return sheet locale identifier strings. */
export type CaregiverSheetLanguage =
  (typeof CaregiverSheetLanguage)[keyof typeof CaregiverSheetLanguage];

/**
 * Age group identifier accepted by the caregiver urgent-return sheet API.
 */
export const CaregiverSheetAgeGroup = {
  NEONATE: 'NEONATE',
  INFANT: 'INFANT',
  CHILD: 'CHILD',
  ADOLESCENT: 'ADOLESCENT',
  MATERNAL: 'MATERNAL',
  ADULT: 'ADULT',
} as const;
/** Caregiver urgent-return sheet patient age group string. */
export type CaregiverSheetAgeGroup =
  (typeof CaregiverSheetAgeGroup)[keyof typeof CaregiverSheetAgeGroup];

/**
 * Governance status describing whether requested copy used a clinically reviewed source.
 */
export const CaregiverSheetTranslationStatus = {
  CLINICALLY_REVIEWED_SOURCE: 'CLINICALLY_REVIEWED_SOURCE',
  ENGLISH_FALLBACK_PENDING_CLINICAL_REVIEW: 'ENGLISH_FALLBACK_PENDING_CLINICAL_REVIEW',
} as const;
/** Caregiver urgent-return sheet translation governance status string. */
export type CaregiverSheetTranslationStatus =
  (typeof CaregiverSheetTranslationStatus)[keyof typeof CaregiverSheetTranslationStatus];

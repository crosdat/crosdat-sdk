import type {
  AppearanceThemePreset,
  AwareStewardshipCategory,
  BiologicalSex,
  CaregiverSheetAgeGroup,
  CaregiverSheetLanguage,
  CaregiverSheetTranslationStatus,
  ClinicalAiMode,
  ClinicalAlertSeverity,
  EarlyWarningRiskTier,
  EarlyWarningScale,
  EmbedModuleKind,
  EvidenceAnswerStatus,
  PregnancyContext,
  PrescribingAlertCode,
  ResultInterpretation,
  TelemetryMode,
  TerminologySystem,
} from './enums.js';

/**
 * Verified standard terminology concept attached to a clinical finding,
 * diagnosis, investigation, or medication.
 */
export interface CodedTerm {
  /** Vocabulary key (`snomed`, `icd10`, `icd11`, `loinc`, `rxnorm`, `atc`). */
  system: TerminologySystem;
  /** Canonical system URI (for example `http://snomed.info/sct`). */
  systemUri: string;
  /** Verified concept code in the target vocabulary. */
  code: string;
  /** Unmodified display term from the authoritative terminology release. */
  display: string;
  /** Optional term type (such as RxNorm `IN`, `MIN`, `SCD`, `SCDF`). */
  tty?: string;
  /** Semantic fit between the crosdat concept and the external code. */
  match?: 'EXACT' | 'BROADER' | 'NARROWER';
}

/**
 * Evidence provenance attached to every clinical output returned by crosdat.
 */
export interface ClinicalBasisCitation {
  /** Stable identifier of the cited clinical authority within the bundle. */
  sourceId: string;
  /** Human-readable guideline title and edition (for example WHO Pocket Book). */
  title: string;
  /** Specific chapter, section, or page locator within the cited authority. */
  section?: string;
  /** Bundle content version and SHA-256 digest used to compute the output. */
  bundleVersion?: string;
  /** Required third-party terminology notice when SNOMED CT GPS codes are present. */
  terminologyNotice?: string;
}

/**
 * Structured clinical warning or safety notice returned alongside calculations.
 */
export interface ClinicalSafetyAlert {
  /** Stable machine-readable alert code. */
  code: string;
  /** Alert severity tier (`INFO`, `WARNING`, `CRITICAL`). */
  severity: ClinicalAlertSeverity;
  /** Plain-English clinical message suitable for bedside display. */
  message: string;
  /** Supporting guideline citation when sourced from a reference threshold. */
  citation?: ClinicalBasisCitation;
}

/**
 * Provenance record stamped whenever a hospital's local facility clinical
 * override modifies formulary availability, drug substitution, or lab bounds.
 */
export interface AppliedFacilityOverride {
  /** Category of facility override applied (`FORMULARY`, `SUBSTITUTION`, `INVESTIGATION`). */
  kind: 'FORMULARY' | 'SUBSTITUTION' | 'INVESTIGATION';
  /** Target medication or investigation key affected by the local rule. */
  targetKey: string;
  /** Plain-English summary of what changed locally and why. */
  summary: string;
  /** Authorising committee or facility policy label when recorded. */
  approvedBy?: string;
}

/**
 * Hospital-local clinical customisation overlay supplied per facility.
 */
export interface FacilityClinicalOverridesInput {
  /** Optional facility identifier for audit provenance. */
  facilityId?: string;
  /**Formulary stock status and preferred formulations keyed by medication key. */
  formulary?: Record<
    string,
    {
      inStock: boolean;
      stockedFormulationIds?: string[];
      preferredFormulationId?: string;
      localNote?: string;
    }
  >;
  /** Pharmacy-and-Therapeutics approved substitutions when a drug is unavailable. */
  substitutions?: Array<{
    unavailableDrugKey: string;
    substituteDrugKey: string;
    rationale: string;
    approvedByCommittee?: string;
  }>;
  /** Local laboratory availability, turnaround time, and reference range overrides. */
  investigations?: Record<
    string,
    {
      availableLocally: boolean;
      turnaroundHours?: number;
      localUnit?: string;
      lowNormal?: number;
      highNormal?: number;
    }
  >;
}

/**
 * Design-token variables accepted by `AppearanceConfig.variables` for theming
 * embedded crosdat clinical modules without writing custom CSS stylesheets.
 */
export interface AppearanceVariables {
  /** Primary brand accent colour (CSS colour value, e.g. `#0f766e`). */
  colorPrimary?: string;
  /** Surface background colour. */
  colorBackground?: string;
  /** Card/panel container colour. */
  colorSurface?: string;
  /** Primary body text colour. */
  colorText?: string;
  /** Muted secondary label colour. */
  colorTextMuted?: string;
  /** Danger / critical alert accent colour. */
  colorDanger?: string;
  /** Warning alert accent colour. */
  colorWarning?: string;
  /** Border colour token. */
  colorBorder?: string;
  /** Primary UI font family stack. */
  fontFamily?: string;
  /** Monospace font family stack for doses, lab values, and scores. */
  fontFamilyMono?: string;
  /** Base border radius CSS length (for example `0.5rem` or `6px`). */
  borderRadius?: string;
  /** Base spacing scale multiplier (`compact`, `comfortable`, `touch`). */
  density?: 'compact' | 'comfortable' | 'touch';
}

/**
 * Progressive developer customisation contract for crosdat UI embeds.
 */
export interface AppearanceConfig {
  /** Named base preset (`crosdat-light`, `crosdat-dark`, `neutral-clinical`, `high-contrast`). */
  theme?: AppearanceThemePreset;
  /** Semantic CSS design tokens injected onto the embed root. */
  variables?: AppearanceVariables;
  /** Semantic slot class overrides keyed by documented element slot names. */
  elements?: Record<string, string>;
  /**
   * Hides the "Powered by crosdat" footer badge when enabled on an eligible
   * white-label commercial plan. Clinical source citations remain accessible.
   */
  hideBranding?: boolean;
  /** Suppress inline clinical feedback triggers inside embedded workbenches. */
  hideFeedback?: boolean;
  /** Optional string overrides for button labels and headings. */
  labels?: Record<string, string>;
}

/**
 * PHI-free analytics event emitted to the host application's optional
 * `onAnalyticsEvent` callback.
 */
export interface SanitizedAnalyticsEvent {
  /** Snake-case event name (for example `dose_calculated`). */
  eventName: string;
  /** Module that produced the event. */
  module: EmbedModuleKind;
  /** ISO-8601 timestamp when the event occurred. */
  occurredAt: string;
  /** Non-PHI metadata (content keys, durations, counts—never patient identifiers). */
  metadata: Record<string, string | number | boolean>;
}

/**
 * PHI-free clinical feedback submission payload sent to `POST /v1/feedback`.
 */
export interface SubmitEmbedFeedbackInput {
  /** Feedback category (for example `CLINICAL_ACCURACY`, `USABILITY`, `MISSING_GUIDELINE`). */
  category: string;
  /** Structured reason code within the chosen category. */
  reasonCode: string;
  /** UI surface key where the feedback trigger was invoked. */
  surfaceKey: string;
  /** Optional medication, calculator, playbook, or catalog key targeted by the report. */
  targetKey?: string;
  /** Plain-text clinician feedback message (must be PHI-free). */
  message: string;
  /** Optional client-generated idempotency key to prevent duplicate submissions. */
  idempotencyKey?: string;
  /** Optional non-PHI contextual metadata (versions, surface state, content keys). */
  contextMetadata?: Record<string, unknown>;
}

/**
 * Confirmation returned after accepting a PHI-free clinical feedback submission.
 */
export interface SubmitEmbedFeedbackResult {
  /** Always `true` when the feedback report has been accepted for triage. */
  accepted: true;
  /** Stable ticket reference identifier for tracking the submitted feedback. */
  ticketRef: string;
  /** Initial or current HQ triage status (for example `NEW` or `IN_REVIEW`). */
  hqStatus?: string;
  /** ISO-8601 timestamp when the feedback ticket was recorded at HQ. */
  createdAt?: string;
  /** `true` when an identical `idempotencyKey` replay returned an existing ticket. */
  deduplicated?: boolean;
}

/**
 * PHI-free clinical feedback event emitted from an embedded crosdat module to
 * the host application.
 */
export interface ClinicalFeedbackEvent {
  /** Embedded module where the feedback was submitted. */
  module: EmbedModuleKind;
  /** Feedback category selected by the clinician. */
  category: string;
  /** Structured reason code within the category. */
  reasonCode: string;
  /** UI surface key where the feedback trigger was invoked. */
  surfaceKey: string;
  /** Optional medication, calculator, playbook, or catalog key targeted by the report. */
  targetKey?: string;
  /** Ticket reference identifier returned by the gateway when persisted. */
  ticketRef?: string;
  /** Optional non-PHI contextual metadata attached to the event. */
  contextMetadata?: Record<string, unknown>;
}

/**
 * Patient biological context (de-identified: age, sex, weight, gestation—never
 * patient names, hospital numbers, addresses, or phone numbers).
 */
export interface PatientClinicalContext {
  /** Chronological age in days (`0` for newborn on day of birth). */
  ageDays: number;
  /** Biological sex used to select sex-specific reference curves and bounds. */
  sex: BiologicalSex;
  /** Latest measured body weight in kilograms when known. */
  weightKg?: number;
  /** Measured stature/length in centimetres when known. */
  heightCm?: number;
  /** Head circumference in centimetres when known. */
  headCircumferenceCm?: number;
  /** Mid-upper arm circumference in centimetres when known. */
  muacCm?: number;
  /** Biological mother's adult height in centimetres for mid-parental target height. */
  motherHeightCm?: number;
  /** Biological father's adult height in centimetres for mid-parental target height. */
  fatherHeightCm?: number;
  /** Gestational age at birth in completed weeks + days (total days) for neonates. */
  gestationalAgeDays?: number;
  /** Longitudinal anthropometric visits for trajectory plotting on growth charts. */
  growthSeries?: GrowthMeasurementPoint[];
  /** Recorded drug allergy keys (`UPPER_SNAKE_CASE` catalog/medication keys). */
  allergyKeys?: string[];
  /** Pregnancy state, for reference ranges and early-warning scales. */
  pregnancyContext?: PregnancyContext;
  /** Readings for one labour, shown on the Labour Care Guide. */
  labourObservations?: LabourObservation[];
  /** ISO-8601 time of birth. Stops the clock on the Labour Care Guide. */
  birthAt?: string;
  /** Vaccine doses already given, marked off the schedule. */
  immunisations?: ImmunisationDose[];
  /** Latest vital signs, used to fill in the early-warning score. */
  vitalSigns?: VitalSignsReading;
}

/**
 * One set of Labour Care Guide readings. Leave out anything that was not
 * recorded. Free-text fields must not name or identify anyone.
 */
export interface LabourObservation {
  /** Stable identifier of the reading in the host system. */
  id: string;
  /** ISO-8601 time the readings were taken. */
  observedAt: string;
  supportiveCompanionPresent?: boolean | null;
  painReliefGiven?: string | null;
  oralFluidsTaken?: boolean | null;
  posture?: string | null;
  fetalHeartRateBpm?: number | null;
  fetalHeartBaselineStatus?: string | null;
  amnioticFluid?: string | null;
  fetalPosition?: string | null;
  caputGrade?: string | null;
  mouldingGrade?: string | null;
  maternalPulseBpm?: number | null;
  maternalBpSystolic?: number | null;
  maternalBpDiastolic?: number | null;
  maternalTempC?: number | null;
  urineProtein?: string | null;
  urineAcetone?: string | null;
  contractionsPer10Min?: number | null;
  contractionDurationSec?: number | null;
  cervicalDilationCm?: number | null;
  descentStation?: string | null;
  oxytocinMiuPerMin?: number | null;
  medicine?: string | null;
  ivFluids?: string | null;
  assessment?: string | null;
  plan?: string | null;
}

/** One vaccine dose already given. */
export interface ImmunisationDose {
  /** Vaccine name, matched against the schedule when no code is held. */
  vaccineName: string;
  /** Schedule code of the vaccine, or `null` when not held. */
  vaccineCode: string | null;
  /** Dose number within the series, or `null` when not held. */
  doseNumber: number | null;
  /** ISO-8601 date the dose was given. */
  dateGiven: string;
}

/** Vital signs taken together. Leave out anything that was not measured. */
export interface VitalSignsReading {
  respiratoryRate?: number;
  /** Oxygen saturation in percent. */
  spo2?: number;
  supplementalOxygen?: boolean;
  temperatureC?: number;
  systolicBp?: number;
  diastolicBp?: number;
  pulseRate?: number;
  consciousness?: 'ALERT' | 'CVPU';
  /** Score from 0 to 10. */
  painScore?: number;
  /** Urine protein as a number of `+`. */
  proteinuriaPlus?: number;
  /** Confirmed hypercapnic respiratory failure. */
  hypercapnicRespiratoryFailure?: boolean;
}

// -- Laboratory Result Checking -----------------------------------------------

/** A test whose values can be graded against reference ranges. */
export interface InvestigationSummary {
  /** Stable test key (for example `FULL_BLOOD_COUNT`). */
  key: string;
  /** Test name. */
  name: string;
  /** Values that have reference ranges. */
  fields: Array<{ key: string; name: string; unit?: string }>;
}

/** Values to grade for one test. */
export interface InvestigationEvaluationInput {
  /** Test key from {@link InvestigationSummary}. */
  investigationKey: string;
  /** Numbers keyed by field, in the units the test lists. */
  values: Record<string, number>;
  /** Patient facts that choose the range. A fact left out is never assumed. */
  patient: {
    ageDays?: number;
    sex?: BiologicalSex;
    pregnancyContext?: PregnancyContext;
  };
}

/** One graded value. */
export interface InvestigationValueGrade {
  key: string;
  name: string;
  value: number;
  unit?: string;
  interpretation: ResultInterpretation;
  isCritical: boolean;
  /** Reference range used. Both left out when no range fits the patient. */
  low?: number;
  high?: number;
}

/** Grades for one test with safety alerts and citations. */
export interface InvestigationEvaluationResult {
  investigationKey: string;
  name: string;
  values: InvestigationValueGrade[];
  isCritical: boolean;
  alerts: ClinicalSafetyAlert[];
  citations: ClinicalBasisCitation[];
}

// -- Vaccine Schedule ---------------------------------------------------------

/** The routine vaccine schedule. */
export interface ImmunisationSchedule {
  entries: Array<{
    vaccineName: string;
    vaccineCode: string;
    recommendedAgeDays: number;
    doseNumber: number;
    /** Days after the recommended age from which the dose is overdue. */
    overdueAfterDays: number;
  }>;
  citations: ClinicalBasisCitation[];
}

// -- Thin-Slice Clerking & Differentials --------------------------------------

/**
 * Request payload to mint a short-lived browser embed or thin-slice session.
 */
export interface CreateEmbedSessionInput {
  /** Target embed module or `'all'` for multi-module sessions. */
  module: EmbedModuleKind | 'all';
  /** Browser origin where the embed will be framed (verified against allowed origins). */
  origin: string;
  /** Base64url RFC 7638 SHA-256 thumbprint of the browser's WebCrypto DPoP public key. */
  dpopJwkThumbprint?: string;
  /** Initial de-identified patient context when launching for an active patient. */
  patientContext?: PatientClinicalContext;
  /** Optional facility clinical overrides for this session. */
  facilityOverrides?: FacilityClinicalOverridesInput;
  /** Requested telemetry mode (bounded by the licensee account ceiling). */
  telemetryMode?: TelemetryMode;
}

/**
 * Short-lived DPoP-bound session credentials returned by `/v1/sessions`.
 */
export interface EmbedSessionCredentials {
  /** Unique session identifier. */
  sessionId: string;
  /** Short-lived JWT bearer token bound to `dpopJwkThumbprint` when provided. */
  sessionToken: string;
  /** ISO-8601 expiration timestamp. */
  expiresAt: string;
  /** Runtime embed host URL for mounting `<iframe>` modules. */
  embedBaseUrl: string;
  /** Effective white-label entitlement resolved from the licensee's billing plan. */
  allowWhiteLabel: boolean;
  /** Effective telemetry mode active for this session. */
  telemetryMode: TelemetryMode;
}

/**
 * Stateless thin-slice differential & triage evaluation request.
 */
export interface EvaluateDifferentialsInput {
  /** De-identified patient demographics and anthropometry. */
  patient: PatientClinicalContext;
  /** Active presenting complaint slugs (for example `['paediatric-fever']`). */
  complaintSlugs: string[];
  /** Catalog keys positively recorded as present (`UPPER_SNAKE_CASE`). */
  presentKeys: string[];
  /** Catalog keys explicitly recorded as absent (`UPPER_SNAKE_CASE`). */
  absentKeys?: string[];
  /** Quantitative observation values keyed by catalog key (e.g. `{ AXILLARY_TEMP_C: 39.2 }`). */
  measurements?: Record<string, number | string>;
  /** Optional hospital-local clinical overrides. */
  facilityOverrides?: FacilityClinicalOverridesInput;
}

/**
 * Single ranked differential diagnosis candidate returned in a thin slice.
 */
export interface RankedDifferentialCandidate {
  /** Canonical clinical playbook slug. */
  playbookSlug: string;
  /** Human-readable condition title. */
  title: string;
  /** Relative likelihood tier (`HIGH`, `MODERATE`, `CONSIDER`). */
  likelihoodTier: 'HIGH' | 'MODERATE' | 'CONSIDER';
  /** Supporting bedside findings that matched this candidate. */
  supportingFindings: string[];
  /** High-yield unasked questions that would sharpen or rule out this condition. */
   discriminatingQuestions: Array<{
    key: string;
    prompt: string;
    valueType: 'BOOLEAN' | 'NUMBER' | 'CHOICE';
    options?: Array<{ value: string; label: string }>;
  }>;
  /** Standard terminology codes (`ICD-11`, `SNOMED CT`, `ICD-10`). */
  codes: CodedTerm[];
  /** Supporting guideline citations. */
  citations: ClinicalBasisCitation[];
}

/**
 * Thin-slice triage, follow-up question, and ranked differential response.
 * Raw rule ASTs and proprietary scoring weights are never included.
 */
export interface DifferentialEvaluationResult {
  /** Emergency / priority triage status derived from recorded danger signs. */
  triagePriority: 'EMERGENCY' | 'PRIORITY' | 'NON_URGENT';
  /** Triggered danger-sign alerts requiring immediate bedside action. */
  redFlags: ClinicalSafetyAlert[];
  /** Ranked differential candidates with next discriminating questions. */
  differentials: RankedDifferentialCandidate[];
  /** Recommended bedside investigations given current findings. */
  recommendedInvestigations: Array<{
    investigationKey: string;
    label: string;
    rationale: string;
    availableLocally: boolean;
    codes: CodedTerm[];
    citations: ClinicalBasisCitation[];
  }>;
  /** Provenance of any hospital-local overrides applied. */
  appliedFacilityOverrides: AppliedFacilityOverride[];
  /** Bundle version & mandatory terminology attribution notices. */
  citations: ClinicalBasisCitation[];
}

// -- Paediatric & Neonatal Dosing + Infusions ---------------------------------

/**
 * Request to compute a weight-, age-, and indication-specific medication dose.
 */
export interface DoseEvaluationInput {
  /** De-identified patient context (`weightKg` and `ageDays` required for weight-based dosing). */
  patient: PatientClinicalContext;
  /** Canonical medication key or slug (for example `'amoxicillin'` or `'gentamicin'`). */
  medicationKey: string;
  /** Optional clinical indication or playbook slug to select indication-specific regimens. */
  indication?: string;
  /** Preferred administration route (`ORAL`, `IV`, `IM`, `RECTAL`, `NEBULISED`, etc.). */
  route?: string;
  /** Specific formulation identifier when overriding the default stocked strength. */
  formulationId?: string;
  /** Optional hospital-local formulary and substitution overrides. */
  facilityOverrides?: FacilityClinicalOverridesInput;
}

/**
 * Deterministic paediatric/neonatal dose & practical administration output.
 */
export interface DoseEvaluationResult {
  /** Resolved medication key (may reflect an approved substitution when out of stock). */
  medicationKey: string;
  /** Display name including ISMP Tall-Man lettering metadata where applicable. */
  medicationName: string;
  /** Tall-Man highlighted display string (for example `DOBUTamine`). */
  tallManName?: string;
  /** WHO 2025 AWaRe antibiotic stewardship category when systemic antibacterial. */
  awareCategory?: AwareStewardshipCategory;
  /** Selected administration route. */
  route: string;
  /** Dose per kilogram (`mg/kg/dose` or `mg/kg/day` as specified by `doseBasis`). */
  dosePerKg: number;
  /** Unit of the per-kg rule (for example `mg/kg/dose`). */
  doseBasis: string;
  /** Calculated single administration mass/amount after max-dose capping. */
  calculatedSingleDose: number;
  /** Unit of `calculatedSingleDose` (for example `mg`, `mcg`, `units`). */
  doseUnit: string;
  /** True when `calculatedSingleDose` was clamped at the adult/ceiling maximum. */
  cappedAtMaxSingleDose: boolean;
  /** Practical measurable volume in `mL` (or tablet fraction) for the chosen formulation. */
  administrationVolumeMl?: number;
  /** Strength description of the matched formulation (for example `250 mg / 5 mL`). */
  formulationLabel?: string;
  /** Dosing interval / frequency instruction (for example `Every 12 hours`). */
  frequencyLabel: string;
  /** Recommended treatment duration when specified by the guideline. */
  durationLabel?: string;
  /** Optional continuous IV infusion preparation recipe when applicable. */
  infusionRecipe?: {
    diluent: string;
    finalVolumeMl: number;
    drugAmountAdded: number;
    drugUnit: string;
    infusionRateMlPerHour: number;
    deliveredRateLabel: string;
  };
  /** Standard terminology codes (`RxNorm`, `SNOMED CT`, `WHO ATC`). */
  codes: CodedTerm[];
  /** Prescribing safety alerts (allergy cross-checks, neonatal warnings, renal notes). */
  alerts: ClinicalSafetyAlert[];
  /** Hospital-local formulary or substitution overrides applied. */
  appliedFacilityOverrides: AppliedFacilityOverride[];
  /** Authoritative source citations for the selected regimen. */
  citations: ClinicalBasisCitation[];
}

// -- Neonatal Total Parenteral Nutrition (TPN) --------------------------------

/**
 * Input parameters for neonatal Total Parenteral Nutrition (TPN) compounding.
 */
export interface NeonatalTpnEvaluationInput {
  /** Neonatal patient context (`weightKg` and `ageDays` required). */
  patient: PatientClinicalContext;
  /** Venous access route (`PERIPHERAL` caps osmolarity vs. `CENTRAL`). */
  accessRoute: 'PERIPHERAL' | 'CENTRAL';
  /** Total daily fluid target in `mL/kg/day`. */
  totalFluidMlPerKgDay: number;
  /** Enteral feed volume in `mL/kg/day` subtracted from total fluid target. */
  enteralFeedsMlPerKgDay?: number;
  /** Amino acid target in `g/kg/day`. */
  aminoAcidsGPerKgDay: number;
  /** Intravenous lipid emulsion target in `g/kg/day`. */
  lipidsGPerKgDay: number;
  /** Target glucose infusion rate (GIR) in `mg/kg/min` (or dextrose % target). */
  targetGirMgKgMin: number;
  /** Sodium requirement in `mmol/kg/day`. */
  sodiumMmolPerKgDay?: number;
  /** Potassium requirement in `mmol/kg/day`. */
  potassiumMmolPerKgDay?: number;
  /** Calcium requirement in `mmol/kg/day`. */
  calciumMmolPerKgDay?: number;
  /** Phosphate requirement in `mmol/kg/day`. */
  phosphateMmolPerKgDay?: number;
  /** Magnesium requirement in `mmol/kg/day`. */
  magnesiumMmolPerKgDay?: number;
}

/**
 * Deterministic neonatal TPN compounding table, delivered nutrients, and
 * calcium-phosphate / osmolarity safety warnings.
 */
export interface NeonatalTpnEvaluationResult {
  /** Engine specification version used to compute the bag. */
  engineVersion: string;
  /** Net parenteral aqueous + lipid volume in `mL/day`. */
  parenteralVolumeMlPerDay: number;
  /** Aqueous bag infusion rate in `mL/hour`. */
  aqueousRateMlPerHour: number;
  /** Separate syringe-driver lipid infusion rate in `mL/hour`. */
  lipidRateMlPerHour: number;
  /** Estimated aqueous bag osmolarity in `mOsm/L`. */
  estimatedOsmolarityMosmPerL: number;
  /** Delivered total energy in `kcal/kg/day`. */
  deliveredKcalPerKgDay: number;
  /** Delivered glucose infusion rate in `mg/kg/min`. */
  deliveredGirMgKgMin: number;
  /** Ordered pharmacy compounding lines with additive volumes in `mL`. */
  compoundingLines: Array<{
    ingredientKey: string;
    label: string;
    stockConcentrationLabel: string;
    volumeMl: number;
  }>;
  /** Non-blocking clinical advisory warnings (osmolarity, Ca-PO4 precipitation, GIR). */
  warnings: ClinicalSafetyAlert[];
  /** Guideline citations (ESPGHAN / NICE / WHO neonatal nutrition). */
  citations: ClinicalBasisCitation[];
}

// -- Anthropometric Growth Z-Scores -------------------------------------------

/**
 * Display and export options for embedded growth-chart modules.
 */
export interface GrowthChartEmbedOptions {
  /** Initial anthropometric measurement indicator key to select on load. */
  initialMeasurement?: string;
  /** Curve plotting scale (`centile` percentiles or `sd` z-score standard deviations). */
  curveScale?: 'centile' | 'sd';
  /** Preferred display unit system (`metric` or `imperial`). */
  unitSystem?: 'metric' | 'imperial';
  /** Simplified caregiver-friendly view with plain-language explanations. */
  caregiverMode?: boolean;
  /** Age axis mode for preterm infants (`corrected`, `chronological`, or `both`). */
  ageMode?: 'corrected' | 'chronological' | 'both';
  /** Enables printable/downloadable chart export controls when `true`. */
  allowExports?: boolean;
}

/**
 * Single anthropometric measurement point for growth chart evaluation and
 * longitudinal trajectory plotting.
 */
export interface GrowthMeasurementPoint {
  /** Chronological age in days at measurement. */
  ageDays: number;
  /** Postmenstrual age in days for preterm infants evaluated on preterm curves. */
  postmenstrualAgeDays?: number;
  /** Weight in kilograms. */
  weightKg?: number;
  /** Length (recumbent) or standing height in centimetres. */
  heightCm?: number;
  /** Occipitofrontal head circumference in centimetres. */
  headCircumferenceCm?: number;
  /** Mid-upper arm circumference in centimetres. */
  muacCm?: number;
  /** ISO-8601 capture timestamp for longitudinal visit records. */
  recordedAt?: string;
  /** Optional clinical visit or measurement note. */
  label?: string;
}

/**
 * Request to evaluate one or longitudinal anthropometric measurements.
 */
export interface GrowthEvaluationInput {
  /** Biological sex (`MALE` or `FEMALE` required for LMS lookup). */
  sex: BiologicalSex;
  /** Gestational age at birth in total days (triggers preterm curves when `<259` days). */
  gestationalAgeDays?: number;
  /** Optional specialized clinical reference profile. */
  conditionProfile?: 'STANDARD' | 'PRETERM' | 'DOWN_SYNDROME' | 'TURNER_SYNDROME';
  /** One or more chronological measurements. */
  measurements: GrowthMeasurementPoint[];
}

/**
 * Computed z-scores, percentiles, and nutritional classifications.
 */
export interface GrowthEvaluationResult {
  /** Growth reference standard selected (`WHO_CHILD_GROWTH` or `FENTON_PRETERM`). */
  standardUsed: 'WHO_CHILD_GROWTH' | 'FENTON_PRETERM';
  /** Specific growth reference family applied when evaluating specialized curves. */
  standardFamily?:
    | 'WHO_CHILD_GROWTH'
    | 'CDC_GROWTH'
    | 'FENTON_PRETERM'
    | 'INTERGROWTH_21'
    | 'DOWN_SYNDROME'
    | 'TURNER_SYNDROME';
  /** Per-indicator z-score results for the latest measurement. */
  indicators: Array<{
    indicator:
      | 'WEIGHT_FOR_AGE'
      | 'LENGTH_HEIGHT_FOR_AGE'
      | 'WEIGHT_FOR_LENGTH_HEIGHT'
      | 'BMI_FOR_AGE'
      | 'HEAD_CIRCUMFERENCE_FOR_AGE'
      | 'MUAC_FOR_AGE';
    zScore: number;
    percentile: number;
    classification: string;
    loincCode: string;
  }>;
  /** Nutritional danger alerts (for example Severe Acute Malnutrition `WLZ < -3`). */
  alerts: ClinicalSafetyAlert[];
  /** Authoritative standard citations. */
  citations: ClinicalBasisCitation[];
}

// -- Clinical Calculators -----------------------------------------------------

/**
 * Summary metadata for one bedside clinical calculator.
 */
export interface CalculatorSummary {
  /** Stable URL-safe calculator slug (for example `'apgar'`, `'blantyre-coma-scale'`). */
  slug: string;
  /** Human-readable calculator title. */
  title: string;
  /** Clinical category (`NEONATAL`, `NEUROLOGICAL`, `RESPIRATORY`, `FLUIDS_RENAL`, `SEPSIS`, etc.). */
  category: string;
  /** Input field definitions. */
  inputs: Array<{
    key: string;
    label: string;
    type: 'NUMBER' | 'CHOICE' | 'BOOLEAN';
    unit?: string;
    options?: Array<{ value: string | number; label: string }>;
  }>;
}

/**
 * Request to execute one of the 34 deterministic bedside calculators.
 */
export interface CalculatorEvaluationInput {
  /** Calculator slug (for example `'ballard-maturational'`, `'downes-rds'`, `'psofa'`). */
  calculatorSlug: string;
  /** Key-value map of calculator inputs. */
  inputs: Record<string, number | string | boolean>;
  /** Optional patient context for age/sex-dependent calculators (such as Schwartz eGFR). */
  patient?: PatientClinicalContext;
}

/**
 * Deterministic calculator score, clinical band interpretation, and citations.
 */
export interface CalculatorEvaluationResult {
  /** Calculator slug evaluated. */
  calculatorSlug: string;
  /** Calculator title. */
  title: string;
  /** Computed primary numeric score or value. */
  score: number;
  /** Unit of `score` when dimensional (for example `mL/min/1.73m2` or `points`). */
  unit?: string;
  /** Clinical risk/severity band label (for example `Severe respiratory distress`). */
  interpretation: string;
  /** Recommended bedside action if defined by the scoring guideline. */
  recommendedAction?: string;
  /** Safety alerts when inputs are out of physiological bounds or critical. */
  alerts: ClinicalSafetyAlert[];
  /** Guideline citations. */
  citations: ClinicalBasisCitation[];
}

// -- Guideline Search ---------------------------------------------------------

/**
 * Request to search curated clinical guidelines and playbooks with citations.
 */
export interface GuidelineSearchInput {
  /** Clinical search phrase (never include patient-identifiable information). */
  query: string;
  /** Optional age filter in days. */
  ageDays?: number;
  /** Maximum passages to return (default `5`, max `20`). */
  limit?: number;
}

/**
 * Cited passage snippet returned from the curated clinical reference corpus.
 */
export interface GuidelineSearchResult {
  /** Matching excerpts ordered by clinical relevance. */
  hits: Array<{
    slug: string;
    kind: 'clinicalPlaybook' | 'presentingComplaint' | 'medication' | 'investigation' | 'medicalStandard';
    title: string;
    excerpt: string;
    codes: CodedTerm[];
    citation: ClinicalBasisCitation;
  }>;
}

// -- Runtime Embed Catalog Summaries ------------------------------------------

/** LMS growth standard table keyed by standard id (`WHO_WEIGHT_FOR_AGE_BOYS_0_5Y`, etc.). */
export type GrowthStandardsMap = Record<
  string,
  {
    standardKey: string;
    axes: string[];
    data: Array<Record<string, number | string>>;
    sources?: Array<{ id: string; citation?: string; title?: string; year?: number; section?: string }>;
  }
>;

/** Presenting complaint metadata for structured clerking UIs. */
export interface ClerkingComplaintSummary {
  slug: string;
  title: string;
  category: string;
  ageBands: string[];
  keyQuestions: string[];
  redFlagKeys: string[];
  associatedSymptomKeys: string[];
}

/** Curated medication summary for interactive dose prescribers. */
export interface DosingMedicationSummary {
  key: string;
  slug: string;
  name: string;
  genericName: string;
  category: string;
  defaultRoutes: string[];
  defaultFrequencies: string[];
  ageBands: string[];
}

/** Playbook / guideline catalog entry surfaced as browseable clinical hints. */
export interface GuidelineCatalogEntry {
  slug: string;
  title: string;
  category: string;
  ageBands: string[];
  summary: string;
}

// -- Citation-Locked Clinical Evidence Q&A & Host AI Options ------------------

/**
 * Request payload for asking a citation-locked question against the curated
 * clinical reference evidence corpus (`POST /evidence/ask`).
 */
export interface AskClinicalEvidenceInput {
  /** Clinical question or guideline query (never include patient-identifiable data). */
  question: string;
  /** Optional de-identified patient biological context for age/weight-aware grounding. */
  patient?: PatientClinicalContext;
  /** Optional active presenting complaint or playbook slugs to bias retrieval. */
  contextSlugs?: string[];
  /** Optional explicit tool hints (`dosing`, `growth`, `calculator:<slug>`, `early-warning`). */
  toolHints?: string[];
  /** Optional explicitly measured vital signs enabling deterministic early-warning scoring. */
  vitals?: EarlyWarningEvaluationInput['vitals'];
  /** Optional explicit calculator input map enabling deterministic calculator evaluation. */
  calculatorInputs?: Record<string, number | string | boolean>;
  /** Optional hospital-local formulary, substitution, and lab overrides. */
  facilityOverrides?: FacilityClinicalOverridesInput;
  /** Maximum number of supporting passage citations to return. */
  maxCitations?: number;
}

/**
 * Verified citation attached to an inline `[n]` footnote in a curated clinical
 * evidence Q&A response.
 */
export interface ClinicalEvidenceCitation {
  /** 1-based inline footnote index matching `[1]`, `[2]` markers in `answerMarkdown`. */
  footnoteIndex: number;
  /** Stable passage identifier from the compiled reference passage index. */
  passageId: string;
  /** Authoritative source citation key declared in the guideline bundle. */
  sourceId: string;
  /** Human-readable title of the guideline, playbook, or monograph. */
  title: string;
  /** Short verbatim excerpt supporting the cited claim. */
  excerpt: string;
  /** Optional 1-based PDF page number when citing a guideline document. */
  pageNumber?: number;
  /** Optional chapter or section heading within the cited source. */
  sectionHeading?: string;
}

/**
 * Deterministic calculator, dosing, growth, or early-warning engine result
 * invoked during clinical evidence synthesis.
 */
export interface ClinicalEvidenceToolResult {
  /** Canonical tool identifier invoked by the gateway. */
  toolName: string;
  /** Plain-English summary of the deterministic calculation output. */
  summary: string;
  /** Compact summary of the explicit de-identified inputs supplied to the tool. */
  inputSummary: string;
  /** Structured deterministic output map returned by the calculation engine. */
  result: Record<string, unknown>;
  /** Engine or compiled content bundle version used to produce the result. */
  version: string;
  /** Authoritative guideline source citations backing the calculation. */
  citations: string[];
}

/**
 * Structured citation-locked response returned by `POST /evidence/ask`.
 */
export interface AskClinicalEvidenceResult {
  /** Whether curated evidence supported an answer or deterministically abstained. */
  status: EvidenceAnswerStatus;
  /** Cited markdown prose using inline `[1]`, `[2]` markers, or abstention guidance. */
  answerMarkdown: string;
  /** Ordered verified citations corresponding to footnote markers in `answerMarkdown`. */
  citations: ClinicalEvidenceCitation[];
  /** Deterministic calculator or dose tool outputs invoked during synthesis. */
  deterministicToolResults: ClinicalEvidenceToolResult[];
  /** Curated content bundle version string used to ground the answer. */
  contentVersion: string;
  /** Model identifier that synthesized prose around verified passages. */
  modelId: string;
  /** Highest fused retrieval confidence score (`0..1`). */
  topEvidenceScore: number;
  /** End-to-end processing latency in milliseconds. */
  latencyMs: number;
}

/**
 * Host EHR configuration controlling AI assistance capabilities inside crosdat
 * runtime UI embeds.
 */
export interface ClinicalAiHostOptions {
  /** Selected AI integration mode (`crosdat-cloud`, `custom-endpoint`, `host-callbacks`, or `disabled`). */
  mode: ClinicalAiMode;
  /** Custom inference gateway URL when `mode` is `'custom-endpoint'`. */
  endpointUrl?: string;
  /** Enables inline voice dictation controls inside supported embeds. */
  voiceEnabled?: boolean;
  /** Enables ambient encounter capture controls inside supported embeds. */
  ambientEnabled?: boolean;
}

// -- Pluggable Transport Interface --------------------------------------------

/**
 * Transport abstraction underlying `CrosdatClient` and `@crosdat/mcp`.
 *
 * Defaults to `HttpClinicalTransport` (HTTPS + RFC 9449 DPoP against the
 * crosdat Clinical API). Custom implementations can be injected for unit
 * testing, sandboxes, or custom network adapters.
 */
export interface ClinicalTransport {
  /** Mints a short-lived browser embed or thin-slice session. */
  createEmbedSession(input: CreateEmbedSessionInput): Promise<EmbedSessionCredentials>;
  /** Evaluates triage priority, follow-up questions, and ranked differentials. */
  evaluateDifferentials(input: EvaluateDifferentialsInput): Promise<DifferentialEvaluationResult>;
  /** Calculates a weight-, age-, and route-specific paediatric/neonatal dose. */
  evaluateDose(input: DoseEvaluationInput): Promise<DoseEvaluationResult>;
  /** Calculates a neonatal TPN bag compounding table and osmolarity checks. */
  evaluateNeonatalTpn(input: NeonatalTpnEvaluationInput): Promise<NeonatalTpnEvaluationResult>;
  /** Computes WHO or Fenton anthropometric z-scores and percentiles. */
  evaluateGrowth(input: GrowthEvaluationInput): Promise<GrowthEvaluationResult>;
  /** Lists available bedside clinical calculators. */
  listCalculators(): Promise<CalculatorSummary[]>;
  /** Evaluates a single bedside clinical calculator. */
  evaluateCalculator(input: CalculatorEvaluationInput): Promise<CalculatorEvaluationResult>;
  /** Searches curated clinical guidelines and returns cited excerpts. */
  searchGuidelines(input: GuidelineSearchInput): Promise<GuidelineSearchResult>;
  /** Answers a clinical question with citation-locked curated guideline evidence. */
  askClinicalEvidence?(input: AskClinicalEvidenceInput): Promise<AskClinicalEvidenceResult>;
  /** Lists WHO, CDC, preterm, and condition-specific LMS growth chart standards bundled by the gateway. */
  listGrowthStandards?(keys?: readonly string[]): Promise<GrowthStandardsMap>;
  /** Lists structured presenting complaints for interactive clerking UIs. */
  listClerkingComplaints?(): Promise<ClerkingComplaintSummary[]>;
  /** Lists curated paediatric/neonatal medications for interactive dosing. */
  listDosingMedications?(): Promise<DosingMedicationSummary[]>;
  /** Lists curated clinical playbooks and guideline hints. */
  listGuidelineCatalog?(): Promise<GuidelineCatalogEntry[]>;
  /** Lists the tests whose results can be graded. */
  listInvestigations?(): Promise<InvestigationSummary[]>;
  /** Grades the values of one test for this patient. */
  evaluateInvestigation?(input: InvestigationEvaluationInput): Promise<InvestigationEvaluationResult>;
  /** Returns the routine vaccine schedule. */
  getImmunisationSchedule?(): Promise<ImmunisationSchedule>;
  /** Submits PHI-free clinical feedback from an embedded workbench or SDK client. */
  submitFeedback?(input: SubmitEmbedFeedbackInput): Promise<SubmitEmbedFeedbackResult>;
  /** Evaluates ABO/RhD compatibility for a blood component and donor/recipient pair. */
  evaluateBloodCompatibility?(
    input: BloodCompatibilityEvaluationInput,
  ): Promise<BloodCompatibilityEvaluationResult>;
  /** Evaluates PEWS, NEWS2, or MEOWS early-warning scores and escalation tiers. */
  evaluateEarlyWarning?(
    input: EarlyWarningEvaluationInput,
  ): Promise<EarlyWarningEvaluationResult>;
  /** Evaluates WHO Labour Care Guide alerts, dilation stall thresholds, and PPH risk. */
  evaluateLabourCareGuide?(
    input: LabourCareGuideEvaluationInput,
  ): Promise<LabourCareGuideEvaluationResult>;
  /** Checks proposed medication orders for dosing, allergy, renal, pregnancy, and interaction risks. */
  checkPrescribingSafety?(
    input: PrescribingSafetyCheckInput,
  ): Promise<PrescribingSafetyCheckResult>;
  /** Deterministically validates a clinical code's syntax and active bundle membership. */
  validateTerminologyCode?(
    input: TerminologyValidateCodeInput,
  ): Promise<TerminologyValidateCodeResult>;
  /** Looks up a licensed clinical terminology code and preferred term. */
  lookupTerminologyCode?(
    input: TerminologyLookupInput,
  ): Promise<TerminologyLookupResult>;
  /** Translates a licensed clinical code across SNOMED CT, LOINC, ICD-11, and RxNorm. */
  translateTerminologyCode?(
    input: TerminologyTranslateInput,
  ): Promise<TerminologyTranslateResult>;
  /** Normalizes free-text local clinical terms into ontology-verified standard codes. */
  normalizeClinicalTerm?(
    input: TerminologyNormalizeInput,
  ): Promise<TerminologyNormalizeResult>;
  /** Evaluates a de-identified FHIR R4 Bundle or Parameters payload via `POST /v1/fhir/$evaluate`. */
  evaluateFhirBundle?(input: FhirEvaluateInput): Promise<FhirEvaluateResult>;
  /** Generates a guideline-anchored caregiver urgent-return sheet from compiled playbook criteria. */
  generateCaregiverReturnSheet?(
    input: CaregiverReturnSheetInput,
  ): Promise<CaregiverReturnSheetResult>;
  /** Requests a signed AES-256-GCM encrypted offline bundle envelope (`API_KEY` required). */
  requestBundleEnvelope?(): Promise<SignedBundleEnvelopeResult>;
  /** Invokes a CDS Hooks 2.0 decision support service at the gateway origin root. */
  invokeCdsHook?(serviceId: string, input: CdsHookRequestInput): Promise<CdsHookResponseResult>;
}

// -- Blood Compatibility & Scan Viewer ----------------------------------------

/**
 * Supported blood component types for ABO/RhD compatibility evaluation.
 */
export type BloodComponentCode =
  | 'RED_CELLS'
  | 'WHOLE_BLOOD'
  | 'PLASMA'
  | 'PLATELETS'
  | 'CRYOPRECIPITATE';

/**
 * Canonical ABO and RhD blood group code.
 */
export type BloodGroupCode =
  | 'O_POSITIVE'
  | 'O_NEGATIVE'
  | 'A_POSITIVE'
  | 'A_NEGATIVE'
  | 'B_POSITIVE'
  | 'B_NEGATIVE'
  | 'AB_POSITIVE'
  | 'AB_NEGATIVE';

/**
 * Compatibility verdict returned for a donor unit against a recipient.
 */
export type BloodCompatibilityVerdict = 'COMPATIBLE' | 'CAUTION' | 'INCOMPATIBLE';

/**
 * Input payload for `POST /v1/blood/compatibility`.
 */
export interface BloodCompatibilityEvaluationInput {
  /** Blood component to evaluate. */
  component: BloodComponentCode;
  /** Donor unit ABO/RhD blood group. */
  donorGroup: BloodGroupCode;
  /** Recipient confirmed ABO/RhD group, or `null` when unknown/unconfirmed. */
  recipientGroup: BloodGroupCode | null;
  /** Optional maternal blood group required when evaluating infants under 4 months. */
  motherGroup?: BloodGroupCode | null;
}

/**
 * Structured compatibility result returned by `POST /v1/blood/compatibility`.
 */
export interface BloodCompatibilityEvaluationResult {
  /** Blood component evaluated. */
  component: BloodComponentCode;
  /** Donor unit blood group. */
  donorGroup: BloodGroupCode;
  /** Overall compatibility verdict (stricter of infant and maternal verdicts when `motherGroup` is provided). */
  verdict: BloodCompatibilityVerdict;
  /** Whether the donor unit may be emergency-released prior to crossmatch. */
  isEmergencyReleasable: boolean;
  /** Whether laboratory crossmatch is required prior to routine issue. */
  needsCrossmatch: boolean;
  /** Clinical safety alerts associated with unknown group, RhD mismatch, or neonatal dual check. */
  alerts: ClinicalSafetyAlert[];
  /** Reference guideline citations backing the compatibility rule. */
  citations: ClinicalBasisCitation[];
}

/**
 * Optional configuration forwarded to the `blood-compatibility` runtime embed.
 */
export interface BloodCompatibilityEmbedOptions {
  /** Initial blood component selector value. */
  defaultComponent?: BloodComponentCode;
  /** Initial donor unit blood group selector value. */
  defaultDonorGroup?: BloodGroupCode;
  /** Initial recipient blood group (`null` for unknown/unconfirmed). */
  defaultRecipientGroup?: BloodGroupCode | null;
  /** Enables neonatal (<4 months) dual infant-and-mother compatibility mode. */
  neonatalDualCheck?: boolean;
}

/**
 * Optional configuration forwarded to the `scan-viewer` runtime embed.
 */
export interface ScanViewerEmbedOptions {
  /** DICOM modality code (for example `'CT'`, `'CR'`, `'DX'`, `'US'`). */
  modality?: string;
  /** Initial window/level preset identifier. */
  initialPreset?: string;
}

// -- Early Warning (PEWS / NEWS2 / MEOWS) -------------------------------------

/** Input payload for `POST /v1/early-warning/evaluate`. */
export interface EarlyWarningEvaluationInput {
  /** Explicit scale (`PEWS`, `NEWS2`, `MEOWS`), or auto-selected from age/pregnancy when omitted. */
  scale?: EarlyWarningScale;
  /** Patient age in days (used for scale selection and PEWS age band cutoffs). */
  ageDays?: number;
  /** Pregnancy state (`PREGNANT`, `INTRAPARTUM`, `POSTPARTUM`, etc.) selecting MEOWS. */
  pregnancyContext?: PregnancyContext;
  /** Measured vital signs reading. */
  vitals: VitalSignsReading & {
    /** Capillary refill time in seconds (optional PEWS parameter). */
    capillaryRefillSec?: number;
    /** Paediatric respiratory effort indicator (`NORMAL`, `MILD`, `MODERATE`, `SEVERE`). */
    workOfBreathing?: string;
    /** Paediatric behaviour/neuro status (`PLAYING`, `SLEEPING`, `IRRITABLE`, `LETHARGIC`). */
    behaviour?: string;
  };
}

/** Evaluated early-warning score, breakdown, escalation guidance, and citations. */
export interface EarlyWarningEvaluationResult {
  scale: EarlyWarningScale;
  score: number;
  componentBreakdown: Record<string, number | string>;
  riskTier: EarlyWarningRiskTier;
  escalationGuidance: string;
  alerts: ClinicalSafetyAlert[];
  contentVersion: string;
  citations: ClinicalBasisCitation[];
}

// -- WHO Labour Care Guide ----------------------------------------------------

/** Input payload for `POST /v1/labour-care-guide/evaluate`. */
export interface LabourCareGuideEvaluationInput {
  /** Ordered intrapartum Labour Care Guide observation rows. */
  observations: LabourObservation[];
  /** Optional cumulative blood loss in mL for early PPH evaluation. */
  estimatedBloodLossMl?: number;
  /** Optional delivery mode (`VAGINAL` or `CAESAREAN`) selecting PPH threshold. */
  deliveryMode?: 'VAGINAL' | 'CAESAREAN';
  /** Optional ISO-8601 time of birth. */
  birthAt?: string;
}

/** Structured WHO Labour Care Guide alert entry. */
export interface LabourCareGuideAlert {
  code: string;
  severity: ClinicalAlertSeverity;
  label: string;
  urgent: boolean;
  observedAt?: string;
}

/** Output returned by `POST /v1/labour-care-guide/evaluate`. */
export interface LabourCareGuideEvaluationResult {
  alerts: LabourCareGuideAlert[];
  formattedLabels: string[];
  urgentFlags: string[];
  dilationStallDetected: boolean;
  pphAssessment?: {
    thresholdMl: number;
    estimatedBloodLossMl: number;
    earlyPphSuspected: boolean;
  };
  summary: Record<string, unknown>;
  contentVersion: string;
  citations: ClinicalBasisCitation[];
}

// -- Prescribing Safety Guardrail ---------------------------------------------

/** Single proposed medication order checked by `POST /v1/prescribing/check-safety`. */
export interface PrescribingProposedOrder {
  medicationKey: string;
  doseValue?: number;
  doseUnit?: string;
  route?: string;
  frequency?: string;
  formulationId?: string;
}

/** Strictly de-identified input payload for `POST /v1/prescribing/check-safety`. */
export interface PrescribingSafetyCheckInput {
  orders: PrescribingProposedOrder[];
  patient: {
    ageDays?: number;
    weightKg?: number;
    gestationalAgeWeeks?: number;
    isPregnant?: boolean;
    egfrMlMin?: number;
  };
  allergyDrugKeys?: string[];
  allergyClasses?: string[];
  activeMedicationKeys?: string[];
  facilityOverrides?: FacilityClinicalOverridesInput;
}

/** Single structured prescribing safety alert returned by the gateway. */
export interface PrescribingSafetyAlert {
  code: string;
  medicationKey: string;
  severity: ClinicalAlertSeverity;
  rationale: string;
  citations: ClinicalBasisCitation[];
}

/** Output returned by `POST /v1/prescribing/check-safety`. */
export interface PrescribingSafetyCheckResult {
  safeToProceed: boolean;
  alerts: PrescribingSafetyAlert[];
  appliedFacilityOverrides: AppliedFacilityOverride[];
  contentVersion: string;
  citations: ClinicalBasisCitation[];
}

// -- Clinical Terminology APIs ------------------------------------------------

/** Input payload for `POST /v1/terminology/validate-code`. */
export interface TerminologyValidateCodeInput {
  system: TerminologySystem;
  code: string;
}

/** Output returned by `POST /v1/terminology/validate-code`. */
export interface TerminologyValidateCodeResult {
  system: TerminologySystem;
  code: string;
  normalizedCode: string;
  licensedForExport: boolean;
  validSyntax: boolean;
  checkDigitAlgorithm?: string;
  inActiveBundle: boolean;
  preferredTerm?: string;
  reason?: string;
  snomedAttributionRequired: boolean;
  attributionNotice?: string;
  contentVersion: string;
}

/** Input payload for `POST /v1/terminology/lookup`. */
export interface TerminologyLookupInput {
  system: TerminologySystem;
  code: string;
}

/** Output returned by `POST /v1/terminology/lookup`. */
export interface TerminologyLookupResult {
  found: boolean;
  licensedForExport: boolean;
  system: TerminologySystem;
  code: string;
  preferredTerm?: string;
  entityKind?: string;
  mappings: CodedTerm[];
  snomedAttributionRequired: boolean;
  attributionNotice?: string;
  contentVersion: string;
}

/** Input payload for `POST /v1/terminology/translate`. */
export interface TerminologyTranslateInput {
  sourceSystem: TerminologySystem;
  code: string;
  targetSystem?: TerminologySystem;
}

/** Output returned by `POST /v1/terminology/translate`. */
export interface TerminologyTranslateResult {
  sourceSystem: TerminologySystem;
  sourceCode: string;
  licensedForExport: boolean;
  matches: CodedTerm[];
  suppressedSystems: string[];
  snomedAttributionRequired: boolean;
  attributionNotice?: string;
  contentVersion: string;
}

/** Input payload for `POST /v1/terminology/normalize`. */
export interface TerminologyNormalizeInput {
  term: string;
  domain?: 'ALL' | 'LAB' | 'SYMPTOM' | 'DRUG' | 'DIAGNOSIS';
  limit?: number;
}

/** Verified terminology normalization candidate returned by the gateway. */
export interface TerminologyNormalizedCandidate {
  conceptKey: string;
  label: string;
  entityKind: string;
  confidence: number;
  codes: CodedTerm[];
  snomedAttributionRequired: boolean;
}

/** Output returned by `POST /v1/terminology/normalize`. */
export interface TerminologyNormalizeResult {
  query: string;
  candidates: TerminologyNormalizedCandidate[];
  confidence: number;
  requiresHumanReview: boolean;
  attributionNotice?: string;
  contentVersion: string;
}

// -- Headless FHIR R4 $evaluate -----------------------------------------------

/** De-identified FHIR R4 Bundle or Parameters input for `POST /v1/fhir/$evaluate`. */
export type FhirEvaluateInput = Record<string, unknown>;

/** Output returned by `POST /v1/fhir/$evaluate`. */
export interface FhirEvaluateResult {
  resourceType: 'Bundle';
  id: string;
  type: 'collection';
  timestamp?: string;
  meta?: {
    profile?: string[];
    tag?: Array<{ system: string; code: string; display?: string }>;
  };
  entry: Array<{ fullUrl: string; resource: Record<string, unknown> }>;
  cdsHooksCards?: Array<Record<string, unknown>>;
}

// -- Caregiver Urgent-Return Sheet --------------------------------------------

/** Input payload for `POST /v1/caregiver-sheet/generate`. Supply `playbookSlug` or `conditionKey`. */
export interface CaregiverReturnSheetInput {
  /** Compiled playbook slug (required unless `conditionKey` is provided). */
  playbookSlug?: string;
  /** Compiled condition key or title when `playbookSlug` is omitted. */
  conditionKey?: string;
  /** Optional patient age group label. */
  ageGroup?: CaregiverSheetAgeGroup;
  // TODO: Review localized caregiver return criteria in reference-medical-contents before enabling non-English caregiver sheet locales.
  /** Optional locale identifier (restricted to `'en'` until localized sources are clinically verified). */
  language?: CaregiverSheetLanguage;
  /** Optional non-PHI facility display footer printed at the bottom of the sheet. */
  facilityDisplayFooter?: string;
}

/** Structured section inside a generated caregiver urgent-return sheet. */
export interface CaregiverSheetSection {
  id: string;
  heading: string;
  items: string[];
  urgent: boolean;
}

/** Output returned by `POST /v1/caregiver-sheet/generate`. */
export interface CaregiverReturnSheetResult {
  playbookSlug: string;
  conditionTitle: string;
  ageGroup: CaregiverSheetAgeGroup;
  requestedLanguage: CaregiverSheetLanguage;
  resolvedLanguage: CaregiverSheetLanguage;
  translationStatus: CaregiverSheetTranslationStatus;
  sections: CaregiverSheetSection[];
  followUpSummary: string;
  immunisationCheckRequired: boolean;
  html: string;
  markdown: string;
  sourceCitations: string[];
  contentVersion: string;
  governanceDisclaimer: string;
  facilityDisplayFooter?: string;
}

// -- Offline Bundle Envelope & CDS Hooks --------------------------------------

/** Signed AES-256-GCM encrypted offline bundle envelope returned by `POST /v1/bundle/envelope`. */
export interface SignedBundleEnvelopeResult {
  version: string;
  sha256: string;
  keyId: string;
  iv: string;
  authTag: string;
  ciphertextBase64: string;
  signature: string;
  expiresAt: string;
}

/** Request payload accepted by origin-root `POST /cds-services/:serviceId`. */
export interface CdsHookRequestInput {
  hook?: string;
  hookInstance?: string;
  context?: {
    patientId?: string;
    weightKg?: number;
    redFlags?: string[];
    draftMedications?: Array<{
      drugKey: string;
      drugName: string;
      doseMgPerKg?: number;
      maxSafeMgPerKg?: number;
      awareCategory?: AwareStewardshipCategory;
    }>;
  };
}

/** Response returned by origin-root `POST /cds-services/:serviceId`. */
export interface CdsHookResponseResult {
  cards: Array<{
    uuid?: string;
    summary: string;
    detail?: string;
    indicator: 'info' | 'warning' | 'critical';
    source: { label: string; url?: string };
    suggestions?: Array<{ label: string; uuid?: string; isRecommended?: boolean }>;
  }>;
}


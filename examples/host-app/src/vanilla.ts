import { mountClinicalEmbed, registerClinicalEmbedElement, type MountedClinicalEmbed } from '@crosdat/embed';
import {
  AppearanceThemePreset,
  BiologicalSex,
  ClinicalAiMode,
  EmbedModuleKind,
  PregnancyContext,
  type ClinicalFeedbackEvent,
  type PatientClinicalContext,
} from '@crosdat/sdk';

registerClinicalEmbedElement();

declare global {
  interface Window {
    __crosdatHostEvents?: Array<{ kind: string; module?: string; detail: unknown }>;
  }
}

const SANDBOX_API_BASE_URL = 'https://api.crosdat.com/api/v1';
const SANDBOX_EMBED_BASE_URL = 'https://embed.crosdat.com';

const statusEl = document.getElementById('vanilla-status')!;
const sandboxToggleEl = document.getElementById('vanilla-sandbox-toggle') as HTMLInputElement;
const sandboxIndicatorEl = document.getElementById('vanilla-sandbox-indicator')!;
const sandboxBannerEl = document.getElementById('vanilla-sandbox-banner')!;
const sandboxEndpointEl = document.getElementById('vanilla-sandbox-endpoint')!;
const catalogModuleEl = document.getElementById('vanilla-catalog-module') as HTMLSelectElement;
const catalogRoot = document.getElementById('vanilla-catalog-root')!;
const themeEl = document.getElementById('vanilla-theme') as HTMLSelectElement;
const primaryEl = document.getElementById('vanilla-primary') as HTMLInputElement;
const hideBrandingEl = document.getElementById('vanilla-hide-branding') as HTMLInputElement;
const hideFeedbackEl = document.getElementById('vanilla-hide-feedback') as HTMLInputElement;
const mintBtnEl = document.getElementById('vanilla-mint-btn') as HTMLButtonElement;
const clerkingRoot = document.getElementById('vanilla-clerking-root')!;
const growthRoot = document.getElementById('vanilla-growth-root')!;
const doseRoot = document.getElementById('vanilla-dose-root')!;
const calculatorsRoot = document.getElementById('vanilla-calculators-root')!;
const tpnRoot = document.getElementById('vanilla-tpn-root')!;
const guideRoot = document.getElementById('vanilla-guide-root')!;
const httpOutputEl = document.getElementById('vanilla-http-output')!;

const urlParams = new URLSearchParams(window.location.search);
const localEmbedBaseUrl =
  urlParams.get('embedBaseUrl') ?? `${window.location.protocol}//${window.location.hostname}:18081/embed`;
const localApiBaseUrl = urlParams.get('apiBaseUrl') ?? 'http://127.0.0.1:18080/api/v1';

let isSandbox =
  urlParams.get('sandbox') === 'true' || localApiBaseUrl.startsWith('https://api.crosdat.com');
sandboxToggleEl.checked = isSandbox;

let activeSessionToken = '';
let activeApiKeyPrefix = '';
let catalogHandle: MountedClinicalEmbed | null = null;
let doseHandle: MountedClinicalEmbed | null = null;
let tpnHandle: MountedClinicalEmbed | null = null;
let wcClerking: HTMLElement | null = null;
let wcGrowth: HTMLElement | null = null;
let wcCalculators: HTMLElement | null = null;
let wcGuide: HTMLElement | null = null;

function currentEmbedBaseUrl(): string {
  return isSandbox ? (urlParams.get('embedBaseUrl') ?? SANDBOX_EMBED_BASE_URL) : localEmbedBaseUrl;
}

function currentApiBaseUrl(): string {
  return isSandbox ? (urlParams.get('apiBaseUrl') ?? SANDBOX_API_BASE_URL) : localApiBaseUrl;
}

function syncSandboxUi() {
  const show = isSandbox || activeApiKeyPrefix.startsWith('ck_test_');
  sandboxIndicatorEl.hidden = !show;
  sandboxBannerEl.hidden = !show;
  sandboxEndpointEl.textContent = currentApiBaseUrl();
}

function recordVanillaFeedback(module: string, detail: ClinicalFeedbackEvent) {
  window.__crosdatHostEvents = [
    ...(window.__crosdatHostEvents ?? []),
    { kind: 'feedback', module, detail },
  ];
  statusEl.textContent = `Feedback submitted (${module}${detail.ticketRef ? ` · ${detail.ticketRef}` : ''})`;
}

function applyHostTheme(theme: string, primary: string) {
  document.documentElement.setAttribute('data-host-theme', theme);
  document.documentElement.style.setProperty('--host-accent', primary || '#0f766e');
  const appearance = {
    theme: theme as AppearanceThemePreset,
    hideBranding: hideBrandingEl.checked,
    hideFeedback: hideFeedbackEl.checked,
    variables: { colorPrimary: primary || undefined },
  };
  for (const el of [wcClerking, wcGrowth, wcCalculators, wcGuide]) {
    if (!el) continue;
    el.setAttribute('theme', theme);
    el.setAttribute('color-primary', primary);
    el.setAttribute('hide-branding', hideBrandingEl.checked ? 'true' : 'false');
    el.setAttribute('hide-feedback', hideFeedbackEl.checked ? 'true' : 'false');
  }
  catalogHandle?.updateAppearance(appearance);
  doseHandle?.updateAppearance(appearance);
  tpnHandle?.updateAppearance(appearance);
}

function sampleContextForModule(module: EmbedModuleKind): {
  patientContext: PatientClinicalContext;
  targetSlug?: string;
  ai?: { mode: ClinicalAiMode };
} {
  switch (module) {
    case EmbedModuleKind.NEONATAL_TPN:
      return {
        patientContext: {
          ageDays: 4,
          sex: BiologicalSex.FEMALE,
          weightKg: 1.8,
          gestationalAgeDays: 224,
        },
      };
    case EmbedModuleKind.DOSE_PRESCRIBER:
      return {
        targetSlug: 'amoxicillin',
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
      };
    case EmbedModuleKind.IMAGING_REPORT:
      return {
        targetSlug: 'CHEST_XRAY',
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE },
      };
    case EmbedModuleKind.LAB_RESULT_CHECK:
      return {
        targetSlug: 'FULL_BLOOD_COUNT',
        patientContext: {
          ageDays: 910,
          sex: BiologicalSex.FEMALE,
          pregnancyContext: PregnancyContext.NOT_PREGNANT,
        },
      };
    case EmbedModuleKind.LABOUR_CARE_GUIDE:
      return {
        patientContext: {
          ageDays: 28 * 365,
          sex: BiologicalSex.FEMALE,
          pregnancyContext: PregnancyContext.INTRAPARTUM,
          labourObservations: [
            {
              id: 'obs-1',
              observedAt: '2026-12-26T04:00:00Z',
              fetalHeartRateBpm: 138,
              amnioticFluid: 'CLEAR',
              maternalPulseBpm: 84,
              maternalBpSystolic: 116,
              maternalBpDiastolic: 74,
              maternalTempC: 36.8,
              contractionsPer10Min: 3,
              cervicalDilationCm: 5,
            },
          ],
        },
      };
    case EmbedModuleKind.EARLY_WARNING:
      return {
        patientContext: {
          ageDays: 30 * 365,
          sex: BiologicalSex.FEMALE,
          pregnancyContext: PregnancyContext.NOT_PREGNANT,
          vitalSigns: {
            respiratoryRate: 18,
            spo2: 98,
            supplementalOxygen: false,
            temperatureC: 37.1,
            systolicBp: 118,
            diastolicBp: 74,
            pulseRate: 82,
            consciousness: 'ALERT',
          },
        },
      };
    case EmbedModuleKind.VACCINE_SCHEDULE:
      return {
        patientContext: {
          ageDays: 910,
          sex: BiologicalSex.FEMALE,
          immunisations: [
            { vaccineName: 'BCG', vaccineCode: 'BCG', doseNumber: 1, dateGiven: '2024-06-29' },
            { vaccineName: 'Measles', vaccineCode: 'MCV', doseNumber: 1, dateGiven: '2025-03-29' },
          ],
        },
      };
    case EmbedModuleKind.EVIDENCE_ASK:
      return {
        ai: { mode: ClinicalAiMode.CROSDAT_CLOUD },
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
      };
    case EmbedModuleKind.BLOOD_COMPATIBILITY:
      return {
        targetSlug: 'RED_CELLS',
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE },
      };
    case EmbedModuleKind.SCAN_VIEWER:
      return {
        targetSlug: 'CR',
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE },
      };
    default:
      return {
        patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4, heightCm: 92 },
      };
  }
}

function mountCatalogEmbed() {
  if (!activeSessionToken) return;
  const module = catalogModuleEl.value as EmbedModuleKind;
  const theme = themeEl.value;
  const primary = primaryEl.value.trim();
  const sample = sampleContextForModule(module);
  catalogHandle?.unmount();
  catalogRoot.replaceChildren();
  catalogHandle = mountClinicalEmbed(catalogRoot, {
    embedBaseUrl: currentEmbedBaseUrl(),
    apiBaseUrl: currentApiBaseUrl(),
    module,
    sessionToken: activeSessionToken,
    targetSlug: sample.targetSlug,
    patientContext: sample.patientContext,
    ai: sample.ai,
    appearance: {
      theme: theme as AppearanceThemePreset,
      hideBranding: hideBrandingEl.checked,
      hideFeedback: hideFeedbackEl.checked,
      variables: { colorPrimary: primary || undefined },
    },
    minHeightPx: 480,
    onFeedback: (event) => recordVanillaFeedback(module, event),
  });
}

async function runHttpProbe(kind: string) {
  httpOutputEl.textContent = `Calling /__demo/hq (${kind})...`;
  let res: Response;
  if (kind === 'guidelines') {
    res = await fetch('/__demo/hq/v1/guidelines/search?query=sepsis&limit=3');
  } else if (kind === 'calculators') {
    res = await fetch('/__demo/hq/v1/calculators');
  } else if (kind === 'investigations') {
    res = await fetch('/__demo/hq/v1/investigations');
  } else if (kind === 'immunisations') {
    res = await fetch('/__demo/hq/v1/immunisations/schedule');
  } else if (kind === 'clerking') {
    res = await fetch('/__demo/hq/v1/clerking/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient: { ageDays: 910, sex: BiologicalSex.FEMALE },
        complaintSlugs: ['paediatric-fever'],
        presentKeys: ['FEVER'],
        absentKeys: [],
      }),
    });
  } else if (kind === 'growth') {
    res = await fetch('/__demo/hq/v1/growth/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sex: BiologicalSex.FEMALE,
        measurements: [{ ageDays: 910, weightKg: 13.4, heightCm: 92 }],
      }),
    });
  } else if (kind === 'dosing') {
    res = await fetch('/__demo/hq/v1/dosing/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
        medicationKey: 'amoxicillin',
        route: 'ORAL',
      }),
    });
  } else if (kind === 'tpn') {
    res = await fetch('/__demo/hq/v1/tpn/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient: {
          ageDays: 4,
          sex: BiologicalSex.FEMALE,
          weightKg: 1.8,
          gestationalAgeDays: 224,
        },
        accessRoute: 'CENTRAL',
        totalFluidMlPerKgDay: 120,
        targetGirMgKgMin: 8,
        aminoAcidsGPerKgDay: 3.0,
        lipidsGPerKgDay: 2.0,
      }),
    });
  } else if (kind === 'evidence') {
    res = await fetch('/__demo/hq/v1/evidence/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What is the initial oral amoxicillin dose guidance for paediatric fever?',
        patient: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
      }),
    });
  } else if (kind === 'blood') {
    res = await fetch('/__demo/hq/v1/blood/compatibility', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        component: 'RED_CELLS',
        donorGroup: 'O_NEGATIVE',
        recipientGroup: 'A_POSITIVE',
      }),
    });
  } else if (kind === 'smart') {
    res = await fetch('/__demo/hq/.well-known/smart-configuration');
  } else {
    res = await fetch('/__demo/hq/cds-services');
  }
  const json = await res.json().catch(() => ({ status: res.status }));
  httpOutputEl.textContent = `HTTP ${res.status}\n${JSON.stringify(json, null, 2)}`;
}

function createWcEmbed(
  module: string,
  sessionToken: string,
  theme: string,
  primary: string,
): HTMLElement {
  const el = document.createElement('crosdat-clinical-embed');
  el.setAttribute('embed-base-url', currentEmbedBaseUrl());
  el.setAttribute('api-base-url', currentApiBaseUrl());
  el.setAttribute('module', module);
  el.setAttribute('session-token', sessionToken);
  el.setAttribute('theme', theme);
  el.setAttribute('color-primary', primary);
  el.setAttribute('hide-branding', hideBrandingEl.checked ? 'true' : 'false');
  el.setAttribute('hide-feedback', hideFeedbackEl.checked ? 'true' : 'false');
  el.addEventListener('crosdat:feedback', (event) => {
    recordVanillaFeedback(module, (event as CustomEvent<ClinicalFeedbackEvent>).detail);
  });
  return el;
}

function mountAllEmbeds(sessionToken: string) {
  const theme = themeEl.value;
  const primary = primaryEl.value.trim();
  const appearance = {
    theme: theme as AppearanceThemePreset,
    hideBranding: hideBrandingEl.checked,
    hideFeedback: hideFeedbackEl.checked,
    variables: { colorPrimary: primary || undefined },
  };

  mountCatalogEmbed();

  clerkingRoot.replaceChildren();
  wcClerking = createWcEmbed(EmbedModuleKind.CLERKING, sessionToken, theme, primary);
  clerkingRoot.appendChild(wcClerking);

  growthRoot.replaceChildren();
  wcGrowth = createWcEmbed(EmbedModuleKind.GROWTH_CHART, sessionToken, theme, primary);
  wcGrowth.setAttribute('growth-options', JSON.stringify({ allowExports: true }));
  growthRoot.appendChild(wcGrowth);

  calculatorsRoot.replaceChildren();
  wcCalculators = createWcEmbed(EmbedModuleKind.CLINICAL_CALCULATORS, sessionToken, theme, primary);
  calculatorsRoot.appendChild(wcCalculators);

  guideRoot.replaceChildren();
  wcGuide = createWcEmbed(EmbedModuleKind.CLINICAL_GUIDE, sessionToken, theme, primary);
  guideRoot.appendChild(wcGuide);

  doseHandle?.unmount();
  doseRoot.replaceChildren();
  doseHandle = mountClinicalEmbed(doseRoot, {
    embedBaseUrl: currentEmbedBaseUrl(),
    apiBaseUrl: currentApiBaseUrl(),
    module: EmbedModuleKind.DOSE_PRESCRIBER,
    sessionToken,
    targetSlug: 'amoxicillin',
    patientContext: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
    appearance,
    minHeightPx: 460,
    onFeedback: (event) => recordVanillaFeedback('dose-prescriber', event),
  });

  tpnHandle?.unmount();
  tpnRoot.replaceChildren();
  tpnHandle = mountClinicalEmbed(tpnRoot, {
    embedBaseUrl: currentEmbedBaseUrl(),
    apiBaseUrl: currentApiBaseUrl(),
    module: EmbedModuleKind.NEONATAL_TPN,
    sessionToken,
    patientContext: {
      ageDays: 4,
      sex: BiologicalSex.FEMALE,
      weightKg: 1.8,
      gestationalAgeDays: 224,
    },
    appearance,
    minHeightPx: 480,
    onFeedback: (event) => recordVanillaFeedback('neonatal-tpn', event),
  });
}

async function mintAndMount() {
  mintBtnEl.disabled = true;
  statusEl.textContent = 'Minting embed session token...';
  try {
    const res = await fetch('/__demo/mint-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin: window.location.origin, module: 'all' }),
    });
    const data = (await res.json()) as { sessionToken?: string; apiKeyPrefix?: string; error?: string };
    if (!res.ok || !data.sessionToken) {
      statusEl.textContent = `Mint failed: ${data.error ?? `HTTP ${res.status}`}`;
      return;
    }
    activeSessionToken = data.sessionToken;
    activeApiKeyPrefix = data.apiKeyPrefix ?? 'ck_test_*';
    syncSandboxUi();
    statusEl.textContent = `Active demo session minted (${activeApiKeyPrefix}) · embed modules available`;
    mountAllEmbeds(activeSessionToken);
  } finally {
    mintBtnEl.disabled = false;
  }
}

sandboxToggleEl.addEventListener('change', () => {
  isSandbox = sandboxToggleEl.checked;
  syncSandboxUi();
  if (activeSessionToken) {
    mountAllEmbeds(activeSessionToken);
  }
});
catalogModuleEl.addEventListener('change', () => mountCatalogEmbed());
themeEl.addEventListener('change', () => applyHostTheme(themeEl.value, primaryEl.value.trim()));
primaryEl.addEventListener('input', () => applyHostTheme(themeEl.value, primaryEl.value.trim()));
hideBrandingEl.addEventListener('change', () => applyHostTheme(themeEl.value, primaryEl.value.trim()));
hideFeedbackEl.addEventListener('change', () => applyHostTheme(themeEl.value, primaryEl.value.trim()));
mintBtnEl.addEventListener('click', () => void mintAndMount());

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-http-probe]')) {
  btn.addEventListener('click', () => void runHttpProbe(btn.dataset.httpProbe!));
}

syncSandboxUi();
applyHostTheme(themeEl.value, primaryEl.value.trim());
void mintAndMount();
void runHttpProbe('guidelines');

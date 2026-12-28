import { registerClinicalEmbedElement } from '@crosdat/embed';
import {
  BloodCompatibilityEmbed,
  CaregiverReturnSheetEmbed,
  ClerkingEmbed,
  ClinicalCalculatorsEmbed,
  ClinicalEvidenceAskEmbed,
  ClinicalGuideEmbed,
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  EarlyWarningEmbed,
  GrowthChartEmbed,
  ImagingReportEmbed,
  LabResultCheckEmbed,
  LabourCareGuideEmbed,
  NeonatalTpnEmbed,
  ScanViewerEmbed,
  VaccineScheduleEmbed,
} from '@crosdat/react';
import {
  AppearanceThemePreset,
  BiologicalSex,
  ClinicalAiMode,
  EmbedModuleKind,
  PregnancyContext,
  type AppearanceConfig,
  type PatientClinicalContext,
  type SanitizedAnalyticsEvent,
} from '@crosdat/sdk';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

registerClinicalEmbedElement();

declare global {
  interface Window {
    __crosdatHostEvents?: Array<{ kind: string; module?: string; detail: unknown }>;
  }
}

const SANDBOX_API_BASE_URL = 'https://api.crosdat.com/api/v1';
const SANDBOX_EMBED_BASE_URL = 'https://embed.crosdat.com';

const THEME_LABELS: Array<{ value: AppearanceThemePreset; label: string }> = [
  { value: AppearanceThemePreset.NEUTRAL_DARK, label: 'Plain Dark' },
  { value: AppearanceThemePreset.CROSDAT_DARK, label: 'crosdat Dark' },
  { value: AppearanceThemePreset.CROSDAT_LIGHT, label: 'crosdat Light' },
  { value: AppearanceThemePreset.NEUTRAL_CLINICAL, label: 'Neutral Clinical' },
  { value: AppearanceThemePreset.HIGH_CONTRAST, label: 'High Contrast' },
];

const ALL_EMBED_MODULES: Array<{ value: EmbedModuleKind; label: string }> = [
  { value: EmbedModuleKind.CLERKING, label: 'clerking' },
  { value: EmbedModuleKind.GROWTH_CHART, label: 'growth-chart' },
  { value: EmbedModuleKind.CLINICAL_CALCULATORS, label: 'clinical-calculators' },
  { value: EmbedModuleKind.DOSE_PRESCRIBER, label: 'dose-prescriber' },
  { value: EmbedModuleKind.NEONATAL_TPN, label: 'neonatal-tpn' },
  { value: EmbedModuleKind.CLINICAL_GUIDE, label: 'clinical-guide' },
  { value: EmbedModuleKind.EVIDENCE_ASK, label: 'evidence-ask' },
  { value: EmbedModuleKind.LABOUR_CARE_GUIDE, label: 'labour-care-guide' },
  { value: EmbedModuleKind.IMAGING_REPORT, label: 'imaging-report' },
  { value: EmbedModuleKind.LAB_RESULT_CHECK, label: 'lab-result-check' },
  { value: EmbedModuleKind.VACCINE_SCHEDULE, label: 'vaccine-schedule' },
  { value: EmbedModuleKind.EARLY_WARNING, label: 'early-warning' },
  { value: EmbedModuleKind.BLOOD_COMPATIBILITY, label: 'blood-compatibility' },
  { value: EmbedModuleKind.SCAN_VIEWER, label: 'scan-viewer' },
  { value: EmbedModuleKind.CAREGIVER_RETURN_SHEET, label: 'caregiver-return-sheet' },
];

type DemoViewMode = 'all-embeds' | 'http-api';
type ModuleFilter = 'all' | EmbedModuleKind;

export function App() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const urlToken = params.get('token') ?? '';
  const initialLocalEmbedBase =
    params.get('embedBaseUrl') ?? `${window.location.protocol}//${window.location.hostname}:18081/embed`;
  const initialLocalApiBase = params.get('apiBaseUrl') ?? 'http://127.0.0.1:18080/api/v1';
  const initialSandbox =
    params.get('sandbox') === 'true' || initialLocalApiBase.startsWith('https://api.crosdat.com');

  const [viewMode, setViewMode] = useState<DemoViewMode>('all-embeds');
  const [sandboxMode, setSandboxMode] = useState(initialSandbox);
  const [embedBaseUrl, setEmbedBaseUrl] = useState(
    initialSandbox ? (params.get('embedBaseUrl') ?? SANDBOX_EMBED_BASE_URL) : initialLocalEmbedBase,
  );
  const [apiBaseUrl, setApiBaseUrl] = useState(
    initialSandbox ? (params.get('apiBaseUrl') ?? SANDBOX_API_BASE_URL) : initialLocalApiBase,
  );
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');
  const [wcModule, setWcModule] = useState<EmbedModuleKind>(EmbedModuleKind.GROWTH_CHART);
  const [sessionToken, setSessionToken] = useState(urlToken);
  const [draftToken, setDraftToken] = useState(urlToken);
  const [apiKeyPrefix, setApiKeyPrefix] = useState<string>('');
  const [mintStatus, setMintStatus] = useState<string>(
    urlToken ? 'Using ?token= from URL query parameter' : 'Minting live demo session...',
  );
  const [isMinting, setIsMinting] = useState(false);
  const [theme, setTheme] = useState<AppearanceThemePreset>(
    (params.get('theme') as AppearanceThemePreset) || AppearanceThemePreset.NEUTRAL_DARK,
  );
  const [primaryColor, setPrimaryColor] = useState(params.get('primary') ?? '#0f766e');
  const [hideBranding, setHideBranding] = useState(params.get('hideBranding') === 'true');
  const [hideFeedback, setHideFeedback] = useState(params.get('hideFeedback') === 'true');
  const [events, setEvents] = useState<Array<{ kind: string; module?: string; detail: unknown }>>([]);
  const [httpOutput, setHttpOutput] = useState<string>(
    'Run a headless HTTP gateway call to inspect live crosdat API output.',
  );
  const [httpBusy, setHttpBusy] = useState(false);
  const wcRef = useRef<HTMLElement | null>(null);

  const isEffectiveSandbox = sandboxMode || apiKeyPrefix.startsWith('ck_test_');

  const handleToggleSandbox = useCallback(
    (enabled: boolean) => {
      setSandboxMode(enabled);
      if (enabled) {
        setEmbedBaseUrl(SANDBOX_EMBED_BASE_URL);
        setApiBaseUrl(SANDBOX_API_BASE_URL);
      } else {
        setEmbedBaseUrl(initialLocalEmbedBase);
        setApiBaseUrl(initialLocalApiBase);
      }
    },
    [initialLocalApiBase, initialLocalEmbedBase],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-host-theme', theme);
    document.documentElement.style.setProperty('--host-accent', primaryColor || '#0f766e');
  }, [theme, primaryColor]);

  const handleThemeChange = useCallback((next: AppearanceThemePreset, _origin?: { x: number; y: number }) => {
    const vtDoc = document as Omit<Document, 'startViewTransition'> & {
      startViewTransition?: (cb: () => void) => { readonly ready: Promise<void>; readonly finished: Promise<void> };
    };
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const commit = () => {
      document.documentElement.setAttribute('data-host-theme', next);
      setTheme(next);
    };
    if (vtDoc.startViewTransition && !reducedMotion) {
      const startX = window.innerWidth;
      const startY = 0;
      const root = document.documentElement;
      root.classList.add('theme-transitioning');
      const maxRadius = Math.hypot(startX + 150, window.innerHeight + 105) * 1.05;
      const transition = vtDoc.startViewTransition(commit);
      transition.ready
        .then(() => {
          root.animate(
            [
              { offset: 0, clipPath: `circle(0px at ${startX}px ${startY}px)` },
              {
                offset: 0.44,
                clipPath: `circle(${(maxRadius * 0.46).toFixed(1)}px at ${(startX + 96).toFixed(1)}px ${(startY - 68).toFixed(1)}px)`,
              },
              {
                offset: 1,
                clipPath: `circle(${maxRadius.toFixed(1)}px at ${(startX + 150).toFixed(1)}px ${(startY - 105).toFixed(1)}px)`,
              },
            ],
            {
              duration: 820,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {});
      transition.finished.finally(() => {
        root.classList.remove('theme-transitioning');
      });
      return;
    }
    commit();
  }, []);

  const pushEvent = (kind: string, module: string | undefined, detail: unknown) => {
    const entry = { kind, module, detail };
    window.__crosdatHostEvents = [...(window.__crosdatHostEvents ?? []), entry];
    setEvents((prev) => [...prev.slice(-30), entry]);
  };

  const handleMintFreshSession = useCallback(async () => {
    setIsMinting(true);
    setMintStatus('Minting embed session token from /api/v1/sessions...');
    try {
      const res = await fetch('/__demo/mint-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: window.location.origin,
          module: 'all',
        }),
      });
      const json = (await res.json()) as {
        sessionToken?: string;
        origin?: string;
        apiKeyPrefix?: string;
        error?: string;
      };
      if (!res.ok || !json.sessionToken) {
        setMintStatus(`Mint failed: ${json.error ?? `HTTP ${res.status}`}`);
        return;
      }
      const prefix = json.apiKeyPrefix ?? 'ck_test_*';
      setApiKeyPrefix(prefix);
      setDraftToken(json.sessionToken);
      setSessionToken(json.sessionToken);
      setMintStatus(
        `Active demo session minted (${prefix}) for ${json.origin ?? window.location.origin}`,
      );
    } catch (err) {
      setMintStatus(`Mint error: ${(err as Error).message}`);
    } finally {
      setIsMinting(false);
    }
  }, []);

  useEffect(() => {
    if (!urlToken) {
      void handleMintFreshSession();
    }
  }, [handleMintFreshSession, urlToken]);

  useEffect(() => {
    const el = wcRef.current;
    if (!el) return undefined;
    const onWcReady = (e: Event) => pushEvent('wc:ready', wcModule, (e as CustomEvent).detail);
    const onWcOutput = (e: Event) => pushEvent('wc:output', wcModule, (e as CustomEvent).detail);
    const onWcAlert = (e: Event) => pushEvent('wc:alert', wcModule, (e as CustomEvent).detail);
    const onWcFeedback = (e: Event) => pushEvent('feedback', wcModule, (e as CustomEvent).detail);
    const onWcError = (e: Event) => pushEvent('wc:error', wcModule, (e as CustomEvent).detail);
    el.addEventListener('crosdat:ready', onWcReady);
    el.addEventListener('crosdat:output', onWcOutput);
    el.addEventListener('crosdat:alert', onWcAlert);
    el.addEventListener('crosdat:feedback', onWcFeedback);
    el.addEventListener('crosdat:error', onWcError);
    return () => {
      el.removeEventListener('crosdat:ready', onWcReady);
      el.removeEventListener('crosdat:output', onWcOutput);
      el.removeEventListener('crosdat:alert', onWcAlert);
      el.removeEventListener('crosdat:feedback', onWcFeedback);
      el.removeEventListener('crosdat:error', onWcError);
    };
  }, [sessionToken, wcModule]);

  const callHeadlessGateway = async (endpoint: string, method: 'GET' | 'POST' = 'GET', body?: unknown) => {
    setHttpBusy(true);
    try {
      const res = await fetch(`/__demo/hq/${endpoint.replace(/^\/+/, '')}`, {
        method,
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      const data = await res.json().catch(() => ({ status: res.status }));
      setHttpOutput(`${method} /api/${endpoint} -> HTTP ${res.status}\n${JSON.stringify(data, null, 2)}`);
    } catch (err) {
      setHttpOutput(`Request error: ${(err as Error).message}`);
    } finally {
      setHttpBusy(false);
    }
  };

  const patientContext: PatientClinicalContext = useMemo(
    () => ({
      ageDays: 910,
      sex: BiologicalSex.FEMALE,
      weightKg: 13.4,
      heightCm: 92,
      headCircumferenceCm: 47.9,
      muacCm: 15.3,
      gestationalAgeDays: 273,
      motherHeightCm: 164,
      fatherHeightCm: 178,
      growthSeries: [
        {
          ageDays: 365,
          weightKg: 8.9,
          heightCm: 74.0,
          headCircumferenceCm: 44.9,
          muacCm: 14.1,
          recordedAt: '2025-05-20T09:30:00Z',
          label: '12-month well-child check',
        },
        {
          ageDays: 548,
          weightKg: 10.3,
          heightCm: 80.7,
          headCircumferenceCm: 46.2,
          muacCm: 14.5,
          recordedAt: '2025-11-19T10:15:00Z',
          label: '18-month immunisation visit',
        },
        {
          ageDays: 730,
          weightKg: 11.8,
          heightCm: 86.4,
          headCircumferenceCm: 47.2,
          muacCm: 14.9,
          recordedAt: '2026-05-20T11:00:00Z',
          label: '24-month review',
        },
        {
          ageDays: 910,
          weightKg: 13.4,
          heightCm: 92.0,
          headCircumferenceCm: 47.9,
          muacCm: 15.3,
          recordedAt: '2026-11-16T14:20:00Z',
          label: '30-month follow-up',
        },
      ],
      immunisations: [
        { vaccineName: 'BCG', vaccineCode: 'BCG', doseNumber: 1, dateGiven: '2024-06-29' },
        { vaccineName: 'Pentavalent', vaccineCode: 'PENTA', doseNumber: 1, dateGiven: '2024-08-10' },
        { vaccineName: 'Pentavalent', vaccineCode: 'PENTA', doseNumber: 2, dateGiven: '2024-09-07' },
        { vaccineName: 'Measles', vaccineCode: 'MCV', doseNumber: 1, dateGiven: '2025-03-29' },
      ],
    }),
    [],
  );

  const neonatalPatientContext: PatientClinicalContext = useMemo(
    () => ({
      ageDays: 4,
      sex: BiologicalSex.FEMALE,
      weightKg: 1.8,
      gestationalAgeDays: 224,
    }),
    [],
  );

  const labourPatientContext: PatientClinicalContext = useMemo(
    () => ({
      ageDays: 28 * 365,
      sex: BiologicalSex.FEMALE,
      pregnancyContext: PregnancyContext.INTRAPARTUM,
      labourObservations: [
        {
          id: 'obs-1',
          observedAt: '2026-12-26T04:00:00Z',
          supportiveCompanionPresent: true,
          oralFluidsTaken: true,
          fetalHeartRateBpm: 138,
          amnioticFluid: 'CLEAR',
          maternalPulseBpm: 84,
          maternalBpSystolic: 116,
          maternalBpDiastolic: 74,
          maternalTempC: 36.8,
          contractionsPer10Min: 3,
          contractionDurationSec: 40,
          cervicalDilationCm: 5,
        },
        {
          id: 'obs-2',
          observedAt: '2026-12-26T06:00:00Z',
          supportiveCompanionPresent: true,
          oralFluidsTaken: true,
          fetalHeartRateBpm: 142,
          amnioticFluid: 'CLEAR',
          maternalPulseBpm: 88,
          maternalBpSystolic: 118,
          maternalBpDiastolic: 76,
          maternalTempC: 36.9,
          contractionsPer10Min: 4,
          contractionDurationSec: 45,
          cervicalDilationCm: 6,
        },
      ],
    }),
    [],
  );

  const earlyWarningPatientContext: PatientClinicalContext = useMemo(
    () => ({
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
    }),
    [],
  );

  const labPatientContext: PatientClinicalContext = useMemo(
    () => ({
      ageDays: 910,
      sex: BiologicalSex.FEMALE,
      pregnancyContext: PregnancyContext.NOT_PREGNANT,
    }),
    [],
  );

  const appearance: AppearanceConfig = useMemo(
    () => ({
      theme,
      hideBranding,
      hideFeedback,
      variables: { colorPrimary: primaryColor || undefined },
    }),
    [theme, hideBranding, hideFeedback, primaryColor],
  );

  const handleAnalytics = useCallback((ev: SanitizedAnalyticsEvent) => {
    pushEvent('analytics', ev.module, ev);
  }, []);

  const showModule = (mod: EmbedModuleKind) => moduleFilter === 'all' || moduleFilter === mod;

  return (
    <div className="host-shell">
      <header className="host-header">
        <div className="host-title-group">
          <h1>crosdat SDK External Host Demo</h1>
          <p className="host-subtitle">
            Standalone host app showing React embeds, framework-free Web Components, and headless HTTP reference content calls.
          </p>
        </div>
        <nav className="host-nav-pills">
          {isEffectiveSandbox ? (
            <span className="host-badge sandbox" data-testid="sandbox-indicator">
              Sandbox Mode (ck_test_*)
            </span>
          ) : null}
          <a className="host-link-btn" href="/vanilla.html">
            Open Vanilla HTML + Plain CSS Demo
          </a>
          <button
            type="button"
            className={`host-btn ${viewMode === 'all-embeds' ? 'primary' : ''}`}
            onClick={() => setViewMode('all-embeds')}
          >
            All Embeds (React + WC)
          </button>
          <button
            type="button"
            className={`host-btn ${viewMode === 'http-api' ? 'primary' : ''}`}
            onClick={() => setViewMode('http-api')}
          >
            Headless HTTP Reference API
          </button>
        </nav>
      </header>

      {isEffectiveSandbox ? (
        <aside className="host-sandbox-banner" data-testid="sandbox-banner">
          <span>
            <strong>Sandbox mode active.</strong> Manage self-serve <code>ck_test_*</code> API keys, scoped permissions, and up to 2 non-production origins in{' '}
            <a href="https://portal.crosdat.com" target="_blank" rel="noreferrer">
              portal.crosdat.com
            </a>
            . Keep keys strictly server-side (in Vite middleware, never bundled into browser code).
          </span>
          <span className="host-badge sandbox">
            {apiBaseUrl}
          </span>
        </aside>
      ) : null}

      <div className="host-toolbar">
        <span className="host-badge" data-testid="demo-status">
          {mintStatus}
        </span>
        <label className="host-field">
          <input
            type="checkbox"
            checked={sandboxMode}
            onChange={(e) => handleToggleSandbox(e.target.checked)}
            data-testid="sandbox-toggle"
          />
          Sandbox mode
        </label>
        <label className="host-field">
          Module filter
          <select
            className="host-select"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value as ModuleFilter)}
          >
            <option value="all">All modules</option>
            {ALL_EMBED_MODULES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="host-field">
          Embed base
          <input className="host-input" value={embedBaseUrl} onChange={(e) => setEmbedBaseUrl(e.target.value)} size={28} />
        </label>
        <label className="host-field">
          API base
          <input className="host-input" value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} size={28} />
        </label>
        <label className="host-field">
          Session token
          <input
            className="host-input"
            value={draftToken}
            onChange={(e) => setDraftToken(e.target.value)}
            placeholder="Minting or paste token..."
            size={24}
          />
        </label>
        <label className="host-field">
          Theme
          <select
            className="host-select"
            value={theme}
            onChange={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              handleThemeChange(e.target.value as AppearanceThemePreset, {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
          >
            {THEME_LABELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="host-field">
          Primary
          <input className="host-input" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} size={10} />
        </label>
        <label className="host-field">
          <input type="checkbox" checked={hideBranding} onChange={(e) => setHideBranding(e.target.checked)} />
          Hide footer branding
        </label>
        <label className="host-field">
          <input type="checkbox" checked={hideFeedback} onChange={(e) => setHideFeedback(e.target.checked)} />
          Hide feedback
        </label>
        <button type="button" className="host-btn" onClick={() => setSessionToken(draftToken.trim())}>
          Mount Embeds
        </button>
        <button type="button" className="host-btn primary" disabled={isMinting} onClick={() => void handleMintFreshSession()}>
          {isMinting ? 'Minting...' : 'Mint Fresh Session'}
        </button>
      </div>

      {viewMode === 'http-api' ? (
        <section className="host-panel">
          <div className="host-panel-head">
            <h2>Headless HTTP Gateway (/api/v1/*)</h2>
            <div className="host-nav-pills">
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('v1/guidelines/search?query=sepsis&limit=3')}>
                Guidelines Search
              </button>
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('v1/calculators')}>
                List Calculators
              </button>
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('v1/investigations')}>
                List Investigations
              </button>
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('v1/immunisations/schedule')}>
                Vaccine Schedule
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/clerking/evaluate', 'POST', {
                    patient: { ageDays: 910, sex: BiologicalSex.FEMALE },
                    complaintSlugs: ['paediatric-fever'],
                    presentKeys: ['FEVER'],
                    absentKeys: [],
                  })
                }
              >
                Evaluate Clerking
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/dosing/evaluate', 'POST', {
                    patient: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
                    medicationKey: 'amoxicillin',
                    route: 'ORAL',
                  })
                }
              >
                Evaluate Dose
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/growth/evaluate', 'POST', {
                    sex: BiologicalSex.FEMALE,
                    measurements: [{ ageDays: 910, weightKg: 13.4, heightCm: 92 }],
                  })
                }
              >
                Evaluate Growth
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/tpn/evaluate', 'POST', {
                    patient: neonatalPatientContext,
                    accessRoute: 'CENTRAL',
                    totalFluidMlPerKgDay: 120,
                    targetGirMgKgMin: 8,
                    aminoAcidsGPerKgDay: 3.0,
                    lipidsGPerKgDay: 2.0,
                  })
                }
              >
                Evaluate TPN
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/evidence/ask', 'POST', {
                    question: 'What is the initial oral amoxicillin dose guidance for paediatric fever?',
                    patient: { ageDays: 910, sex: BiologicalSex.FEMALE, weightKg: 13.4 },
                  })
                }
              >
                Ask Evidence
              </button>
              <button
                type="button"
                className="host-btn"
                disabled={httpBusy}
                onClick={() =>
                  void callHeadlessGateway('v1/blood/compatibility', 'POST', {
                    component: 'RED_CELLS',
                    donorGroup: 'O_NEGATIVE',
                    recipientGroup: 'A_POSITIVE',
                  })
                }
              >
                Blood Compatibility
              </button>
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('cds-services')}>
                CDS Discovery
              </button>
              <button type="button" className="host-btn" disabled={httpBusy} onClick={() => void callHeadlessGateway('.well-known/smart-configuration')}>
                SMART Config
              </button>
            </div>
          </div>
          <pre className="host-code" data-testid="http-gateway-output">
            {httpOutput}
          </pre>
        </section>
      ) : !sessionToken ? (
        <p data-testid="no-token">Minting or awaiting ?token=... to mount crosdat runtime embeds.</p>
      ) : (
        <CrosdatClinicalProvider
          embedBaseUrl={embedBaseUrl}
          apiBaseUrl={apiBaseUrl}
          sessionToken={sessionToken}
          appearance={appearance}
          onAnalyticsEvent={handleAnalytics}
        >
          {showModule(EmbedModuleKind.CLERKING) ? (
            <section className="host-panel host-panel-full" data-testid="embed-clerking">
              <div className="host-panel-head">
                <h2>React: ClerkingEmbed (Full Interactive Workbench)</h2>
                <span className="host-badge">module: clerking</span>
              </div>
              <ClerkingEmbed
                iframeTitle="crosdat Clinical Clerking"
                patientContext={patientContext}
                minHeightPx={680}
                onReady={(info) => pushEvent('react:ready', info.module, info)}
                onOutput={(out) => pushEvent('react:output', 'clerking', out)}
                onSafetyAlert={(al) => pushEvent('react:alert', 'clerking', al)}
                onFeedback={(event) => pushEvent('feedback', 'clerking', event)}
                onError={(err) => pushEvent('react:error', 'clerking', err)}
              />
            </section>
          ) : null}

          <div className="host-grid">
            {showModule(EmbedModuleKind.GROWTH_CHART) ? (
              <section className="host-panel" data-testid="embed-growth-chart">
                <div className="host-panel-head">
                  <h2>React: GrowthChartEmbed</h2>
                  <span className="host-badge">module: growth-chart</span>
                </div>
                <GrowthChartEmbed
                  iframeTitle="WHO Growth Chart"
                  patientContext={patientContext}
                  growthOptions={{ allowExports: true }}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'growth-chart', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'growth-chart', al)}
                  onFeedback={(event) => pushEvent('feedback', 'growth-chart', event)}
                  onError={(err) => pushEvent('react:error', 'growth-chart', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.DOSE_PRESCRIBER) ? (
              <section className="host-panel" data-testid="embed-dose-prescriber">
                <div className="host-panel-head">
                  <h2>React: DosePrescriberEmbed</h2>
                  <span className="host-badge">module: dose-prescriber</span>
                </div>
                <DosePrescriberEmbed
                  iframeTitle="Dose Prescriber"
                  medicationKey="amoxicillin"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'dose-prescriber', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'dose-prescriber', al)}
                  onFeedback={(event) => pushEvent('feedback', 'dose-prescriber', event)}
                  onError={(err) => pushEvent('react:error', 'dose-prescriber', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.CLINICAL_CALCULATORS) ? (
              <section className="host-panel" data-testid="embed-clinical-calculators">
                <div className="host-panel-head">
                  <h2>React: ClinicalCalculatorsEmbed</h2>
                  <span className="host-badge">module: clinical-calculators</span>
                </div>
                <ClinicalCalculatorsEmbed
                  iframeTitle="Clinical Calculators"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'clinical-calculators', out)}
                  onFeedback={(event) => pushEvent('feedback', 'clinical-calculators', event)}
                  onError={(err) => pushEvent('react:error', 'clinical-calculators', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.NEONATAL_TPN) ? (
              <section className="host-panel" data-testid="embed-neonatal-tpn">
                <div className="host-panel-head">
                  <h2>React: NeonatalTpnEmbed</h2>
                  <span className="host-badge">module: neonatal-tpn</span>
                </div>
                <NeonatalTpnEmbed
                  iframeTitle="Neonatal TPN"
                  patientContext={neonatalPatientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'neonatal-tpn', out)}
                  onFeedback={(event) => pushEvent('feedback', 'neonatal-tpn', event)}
                  onError={(err) => pushEvent('react:error', 'neonatal-tpn', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.CLINICAL_GUIDE) ? (
              <section className="host-panel" data-testid="embed-clinical-guide">
                <div className="host-panel-head">
                  <h2>React: ClinicalGuideEmbed</h2>
                  <span className="host-badge">module: clinical-guide</span>
                </div>
                <ClinicalGuideEmbed
                  iframeTitle="Clinical Guide"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'clinical-guide', out)}
                  onFeedback={(event) => pushEvent('feedback', 'clinical-guide', event)}
                  onError={(err) => pushEvent('react:error', 'clinical-guide', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.EVIDENCE_ASK) ? (
              <section className="host-panel" data-testid="embed-evidence-ask">
                <div className="host-panel-head">
                  <h2>React: ClinicalEvidenceAskEmbed</h2>
                  <span className="host-badge">module: evidence-ask</span>
                </div>
                <ClinicalEvidenceAskEmbed
                  iframeTitle="Clinical Evidence Q&A"
                  patientContext={patientContext}
                  ai={{ mode: ClinicalAiMode.CROSDAT_CLOUD }}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'evidence-ask', out)}
                  onFeedback={(event) => pushEvent('feedback', 'evidence-ask', event)}
                  onError={(err) => pushEvent('react:error', 'evidence-ask', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.LABOUR_CARE_GUIDE) ? (
              <section className="host-panel" data-testid="embed-labour-care-guide">
                <div className="host-panel-head">
                  <h2>React: LabourCareGuideEmbed</h2>
                  <span className="host-badge">module: labour-care-guide</span>
                </div>
                <LabourCareGuideEmbed
                  iframeTitle="WHO Labour Care Guide"
                  patientContext={labourPatientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'labour-care-guide', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'labour-care-guide', al)}
                  onFeedback={(event) => pushEvent('feedback', 'labour-care-guide', event)}
                  onError={(err) => pushEvent('react:error', 'labour-care-guide', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.IMAGING_REPORT) ? (
              <section className="host-panel" data-testid="embed-imaging-report">
                <div className="host-panel-head">
                  <h2>React: ImagingReportEmbed</h2>
                  <span className="host-badge">module: imaging-report</span>
                </div>
                <ImagingReportEmbed
                  iframeTitle="Structured Imaging Report"
                  templateId="CHEST_XRAY"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'imaging-report', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'imaging-report', al)}
                  onFeedback={(event) => pushEvent('feedback', 'imaging-report', event)}
                  onError={(err) => pushEvent('react:error', 'imaging-report', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.LAB_RESULT_CHECK) ? (
              <section className="host-panel" data-testid="embed-lab-result-check">
                <div className="host-panel-head">
                  <h2>React: LabResultCheckEmbed</h2>
                  <span className="host-badge">module: lab-result-check</span>
                </div>
                <LabResultCheckEmbed
                  iframeTitle="Laboratory Result Check"
                  investigationKey="FULL_BLOOD_COUNT"
                  patientContext={labPatientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'lab-result-check', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'lab-result-check', al)}
                  onFeedback={(event) => pushEvent('feedback', 'lab-result-check', event)}
                  onError={(err) => pushEvent('react:error', 'lab-result-check', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.VACCINE_SCHEDULE) ? (
              <section className="host-panel" data-testid="embed-vaccine-schedule">
                <div className="host-panel-head">
                  <h2>React: VaccineScheduleEmbed</h2>
                  <span className="host-badge">module: vaccine-schedule</span>
                </div>
                <VaccineScheduleEmbed
                  iframeTitle="Routine Vaccine Schedule"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'vaccine-schedule', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'vaccine-schedule', al)}
                  onFeedback={(event) => pushEvent('feedback', 'vaccine-schedule', event)}
                  onError={(err) => pushEvent('react:error', 'vaccine-schedule', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.EARLY_WARNING) ? (
              <section className="host-panel" data-testid="embed-early-warning">
                <div className="host-panel-head">
                  <h2>React: EarlyWarningEmbed</h2>
                  <span className="host-badge">module: early-warning</span>
                </div>
                <EarlyWarningEmbed
                  iframeTitle="Early Warning Score (NEWS2 / MEOWS)"
                  patientContext={earlyWarningPatientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'early-warning', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'early-warning', al)}
                  onFeedback={(event) => pushEvent('feedback', 'early-warning', event)}
                  onError={(err) => pushEvent('react:error', 'early-warning', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.BLOOD_COMPATIBILITY) ? (
              <section className="host-panel" data-testid="embed-blood-compatibility">
                <div className="host-panel-head">
                  <h2>React: BloodCompatibilityEmbed</h2>
                  <span className="host-badge">module: blood-compatibility</span>
                </div>
                <BloodCompatibilityEmbed
                  iframeTitle="ABO / RhD Blood Compatibility"
                  component="RED_CELLS"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'blood-compatibility', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'blood-compatibility', al)}
                  onFeedback={(event) => pushEvent('feedback', 'blood-compatibility', event)}
                  onError={(err) => pushEvent('react:error', 'blood-compatibility', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.SCAN_VIEWER) ? (
              <section className="host-panel" data-testid="embed-scan-viewer">
                <div className="host-panel-head">
                  <h2>React: ScanViewerEmbed</h2>
                  <span className="host-badge">module: scan-viewer</span>
                </div>
                <ScanViewerEmbed
                  iframeTitle="Client-Side DICOM Scan Viewer"
                  modality="CR"
                  patientContext={patientContext}
                  minHeightPx={480}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'scan-viewer', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'scan-viewer', al)}
                  onFeedback={(event) => pushEvent('feedback', 'scan-viewer', event)}
                  onError={(err) => pushEvent('react:error', 'scan-viewer', err)}
                />
              </section>
            ) : null}

            {showModule(EmbedModuleKind.CAREGIVER_RETURN_SHEET) ? (
              <section className="host-panel" data-testid="embed-caregiver-return-sheet">
                <div className="host-panel-head">
                  <h2>React: CaregiverReturnSheetEmbed</h2>
                  <span className="host-badge">module: caregiver-return-sheet</span>
                </div>
                <CaregiverReturnSheetEmbed
                  iframeTitle="Caregiver Urgent-Return Sheet"
                  playbookSlug="paediatric-pneumonia"
                  patientContext={patientContext}
                  minHeightPx={460}
                  onReady={(info) => pushEvent('react:ready', info.module, info)}
                  onOutput={(out) => pushEvent('react:output', 'caregiver-return-sheet', out)}
                  onSafetyAlert={(al) => pushEvent('react:alert', 'caregiver-return-sheet', al)}
                  onFeedback={(event) => pushEvent('feedback', 'caregiver-return-sheet', event)}
                  onError={(err) => pushEvent('react:error', 'caregiver-return-sheet', err)}
                />
              </section>
            ) : null}
          </div>

          <section className="host-panel host-panel-spaced" data-testid="embed-web-component">
            <div className="host-panel-head">
              <h2>Web Component: &lt;crosdat-clinical-embed&gt;</h2>
              <div className="host-nav-pills">
                <label className="host-field">
                  Module
                  <select
                    className="host-select"
                    value={wcModule}
                    onChange={(e) => setWcModule(e.target.value as EmbedModuleKind)}
                    data-testid="wc-module-select"
                  >
                    {ALL_EMBED_MODULES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="host-badge">Framework-free Custom Element</span>
              </div>
            </div>
            {/* @ts-expect-error custom element */}
            <crosdat-clinical-embed
              ref={wcRef}
              embed-base-url={embedBaseUrl}
              api-base-url={apiBaseUrl}
              module={wcModule}
              session-token={sessionToken}
              theme={theme}
              color-primary={primaryColor}
              hide-branding={hideBranding ? 'true' : 'false'}
              hide-feedback={hideFeedback ? 'true' : 'false'}
            />
          </section>
        </CrosdatClinicalProvider>
      )}

      <section className="host-panel">
        <div className="host-panel-head">
          <h2>Host PostMessage Event Log</h2>
          <span className="host-badge">{events.length} events</span>
        </div>
        <pre className="host-code" data-testid="host-event-log">
          {JSON.stringify(events, null, 2)}
        </pre>
      </section>
    </div>
  );
}

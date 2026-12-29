import {
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  GrowthChartEmbed,
} from '@crosdat/react';
import { useDosePrescriber } from '@crosdat/react/headless';
import type { PatientClinicalContext } from '@crosdat/sdk';

interface PatientChartPanelProps {
  /** Runtime embed host origin (defaults to `https://embed.crosdat.com`, serving `/embed/<module>`). */
  embedBaseUrl?: string;
  /** Commercial API gateway base URL (defaults to `https://api.crosdat.com/api/v1`). */
  apiBaseUrl?: string;
  /** Short-lived browser session token minted by your backend via `createEmbedSession()`. */
  sessionToken: string;
  /** De-identified patient clinical context (`ageDays`, `sex`, `weightKg`, etc.). */
  patient: PatientClinicalContext;
}

function QuickGentamicinBanner({ patient }: { patient: PatientClinicalContext }) {
  const { data, isLoading, evaluate } = useDosePrescriber();

  return (
    <section>
      <button
        type="button"
        disabled={isLoading}
        onClick={() =>
          void evaluate({
            patient,
            medicationKey: 'gentamicin',
            route: 'IV',
          })
        }
      >
        {isLoading ? 'Calculating…' : 'Preview IV Gentamicin Regimen'}
      </button>
      {data ? (
        <p>
          {data.tallManName ?? data.medicationName}: {data.calculatedSingleDose} {data.doseUnit} (
          {data.frequencyLabel})
        </p>
      ) : null}
    </section>
  );
}

/**
 * Reference React EHR integration combining full runtime `<*Embed />` modules
 * with zero-DOM headless clinical hooks under a single `CrosdatClinicalProvider`.
 *
 * @param props - Optional gateway overrides, short-lived session token, and patient context.
 * @returns Rendered EHR clinical panel.
 */
export function PatientChartPanel({
  embedBaseUrl = 'https://embed.crosdat.com',
  apiBaseUrl,
  sessionToken,
  patient,
}: PatientChartPanelProps) {
  return (
    <CrosdatClinicalProvider
      embedBaseUrl={embedBaseUrl}
      apiBaseUrl={apiBaseUrl}
      sessionToken={sessionToken}
      appearance={{
        theme: 'neutral-clinical',
        variables: { colorPrimary: '#0f766e', density: 'compact' },
      }}
    >
      <QuickGentamicinBanner patient={patient} />
      <GrowthChartEmbed patientContext={patient} />
      <DosePrescriberEmbed patientContext={patient} medicationKey="amoxicillin" />
    </CrosdatClinicalProvider>
  );
}

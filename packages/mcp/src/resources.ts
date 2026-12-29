import type { ClinicalTransport } from '@crosdat/sdk';

/**
 * Canonical MCP Resource URIs exposed by {@link buildReferenceClinicalMcpResources}.
 */
export const ClinicalMcpResourceUri = {
  CALCULATORS: 'crosdat://catalog/calculators',
  COMPLAINTS: 'crosdat://catalog/complaints',
  MEDICATIONS: 'crosdat://catalog/medications',
  GUIDELINES: 'crosdat://catalog/guidelines',
} as const;
/** Canonical MCP Resource URI string. */
export type ClinicalMcpResourceUri =
  (typeof ClinicalMcpResourceUri)[keyof typeof ClinicalMcpResourceUri];

/**
 * Single content block returned by MCP `resources/read`.
 */
export interface McpResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}

/**
 * Registered read-only, zero-AST MCP resource definition.
 */
export interface McpResourceDefinition {
  /** Stable resource URI (for example `crosdat://catalog/calculators`). */
  uri: string;
  /** Short human-readable title. */
  name: string;
  /** Description explaining what the resource contains. */
  description: string;
  /** MIME type advertised in `resources/list` and returned in `resources/read`. */
  mimeType: string;
  /** Async reader returning fair-use-capped, zero-AST content. */
  read: () => Promise<McpResourceContent>;
}

const MAX_CATALOG_ITEMS = 250;

function capJsonResource(uri: string, items: unknown[]): McpResourceContent {
  const capped = items.slice(0, MAX_CATALOG_ITEMS);
  return {
    uri,
    mimeType: 'application/json',
    text: JSON.stringify(
      {
        uri,
        totalReturned: capped.length,
        truncated: items.length > MAX_CATALOG_ITEMS,
        items: capped,
      },
      null,
      2,
    ),
  };
}

/**
 * Builds the 4 curated read-only, zero-AST MCP Resources exposing reference
 * clinical catalogs over any {@link ClinicalTransport}.
 *
 * @param transport - Underlying `ClinicalTransport` supplying catalog reads.
 * @returns Array of 4 {@link McpResourceDefinition} entries.
 */
export function buildReferenceClinicalMcpResources(
  transport: ClinicalTransport,
): McpResourceDefinition[] {
  return [
    {
      uri: ClinicalMcpResourceUri.CALCULATORS,
      name: 'Clinical Calculators Catalog',
      description: 'Read-only metadata catalog of supported deterministic bedside calculators.',
      mimeType: 'application/json',
      read: async () => capJsonResource(ClinicalMcpResourceUri.CALCULATORS, await transport.listCalculators()),
    },
    {
      uri: ClinicalMcpResourceUri.COMPLAINTS,
      name: 'Presenting Complaints Catalog',
      description: 'Read-only metadata catalog of curated presenting complaints for clerking workflows.',
      mimeType: 'application/json',
      read: async () => {
        if (!transport.listClerkingComplaints) {
          throw new Error('Active ClinicalTransport does not implement listClerkingComplaints().');
        }
        return capJsonResource(ClinicalMcpResourceUri.COMPLAINTS, await transport.listClerkingComplaints());
      },
    },
    {
      uri: ClinicalMcpResourceUri.MEDICATIONS,
      name: 'Dosing Medications Catalog',
      description: 'Read-only metadata catalog of curated medications supported by dosing tools.',
      mimeType: 'application/json',
      read: async () => {
        if (!transport.listDosingMedications) {
          throw new Error('Active ClinicalTransport does not implement listDosingMedications().');
        }
        return capJsonResource(ClinicalMcpResourceUri.MEDICATIONS, await transport.listDosingMedications());
      },
    },
    {
      uri: ClinicalMcpResourceUri.GUIDELINES,
      name: 'Clinical Guidelines Catalog',
      description: 'Read-only metadata catalog of curated clinical playbooks and guideline hints.',
      mimeType: 'application/json',
      read: async () => {
        if (!transport.listGuidelineCatalog) {
          throw new Error('Active ClinicalTransport does not implement listGuidelineCatalog().');
        }
        return capJsonResource(ClinicalMcpResourceUri.GUIDELINES, await transport.listGuidelineCatalog());
      },
    },
  ];
}

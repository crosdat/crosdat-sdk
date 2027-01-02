import type { ClinicalTransport, FacilityClinicalOverridesInput } from '@crosdat/sdk';
import { createInterface } from 'node:readline';
import {
  buildReferenceClinicalMcpPrompts,
  type McpPromptDefinition,
  type McpPromptMessage,
} from './prompts.js';
import {
  buildReferenceClinicalMcpResources,
  type McpResourceContent,
  type McpResourceDefinition,
} from './resources.js';
import {
  buildReferenceClinicalMcpTools,
  type McpCallToolResult,
  type McpJsonSchema,
  type McpToolDefinition,
} from './tools.js';

/**
 * Ordered list of MCP protocol revisions supported by {@link ClinicalKnowledgeMcpServer},
 * from newest (`2025-06-18` Streamable-HTTP) to earlier (`2024-11-05`).
 */
export const SUPPORTED_MCP_PROTOCOL_VERSIONS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
] as const;

/**
 * Supported MCP protocol revision identifier.
 */
export type McpProtocolVersion = (typeof SUPPORTED_MCP_PROTOCOL_VERSIONS)[number];

/**
 * Default MCP protocol version advertised when no supported `protocolVersion` is specified.
 */
export const MCP_PROTOCOL_VERSION: McpProtocolVersion = '2025-06-18';

/**
 * JSON-RPC 2.0 request or notification envelope used by Model Context Protocol transports.
 */
export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

/**
 * JSON-RPC 2.0 response envelope emitted by {@link ClinicalKnowledgeMcpServer}.
 */
export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

/**
 * Optional invocation context forwarded from JSON-RPC `params._meta` or HTTP headers.
 */
export interface McpInvocationContext {
  /** W3C Trace Context `traceparent` header or `_meta.traceparent` value when provided. */
  traceparent?: string;
}

/**
 * HTTP request descriptor accepted by {@link handleMcpHttpRequest}.
 */
export interface McpHttpRequest {
  /** HTTP request method (`POST`, `GET`, `DELETE`, etc.). */
  method: string;
  /** Case-insensitive HTTP headers map. */
  headers?: Record<string, string | string[] | undefined>;
  /** Parsed JSON-RPC payload (or raw JSON string) for `POST` requests. */
  body?: unknown;
}

/**
 * Framework-agnostic HTTP response returned by {@link handleMcpHttpRequest}.
 */
export interface McpHttpResponse {
  /** HTTP status code (`200`, `202`, `400`, `405`, etc.). */
  status: number;
  /** Outbound HTTP headers including `MCP-Protocol-Version` and `Content-Type`. */
  headers: Record<string, string>;
  /** Serialized JSON-RPC response body (`undefined` for `202 Accepted` notifications). */
  body?: JsonRpcResponse | JsonRpcResponse[] | { error: string };
}

/**
 * Configuration options for {@link createClinicalKnowledgeMcpServer}.
 */
export interface ClinicalKnowledgeMcpServerOptions {
  /** Underlying `CrosdatClient` or custom `ClinicalTransport`. */
  transport: ClinicalTransport;
  /** Optional server name advertised in `initialize` (defaults to `'crosdat-clinical-mcp'`). */
  serverName?: string;
  /** Optional server version advertised in `initialize` (defaults to `'0.1.0'`). */
  serverVersion?: string;
  /** Optional default facility clinical overrides applied to reference calculations. */
  facilityOverrides?: FacilityClinicalOverridesInput;
  /** Optional additional domain tools composed onto the base server. */
  additionalTools?: McpToolDefinition[];
  /** Optional additional MCP resources composed onto the base server. */
  additionalResources?: McpResourceDefinition[];
  /** Optional additional MCP prompt templates composed onto the base server. */
  additionalPrompts?: McpPromptDefinition[];
  /** Optional hook receiving extracted W3C `traceparent` context per JSON-RPC call. */
  onTraceContext?: (context: McpInvocationContext & { method: string; toolName?: string }) => void;
  /** Optional hook receiving MCP `clientInfo` reported during `initialize`. */
  onClientInfo?: (clientInfo: { name: string; version?: string }) => void;
}

/**
 * Negotiates the effective MCP protocol version against {@link SUPPORTED_MCP_PROTOCOL_VERSIONS}.
 *
 * @param requested - Client-requested version from `initialize` params or `MCP-Protocol-Version` header.
 * @returns Matched supported version, or the latest `2025-06-18` default when omitted/unknown.
 */
export function negotiateMcpProtocolVersion(requested?: unknown): McpProtocolVersion {
  if (typeof requested === 'string') {
    const trimmed = requested.trim();
    if ((SUPPORTED_MCP_PROTOCOL_VERSIONS as readonly string[]).includes(trimmed)) {
      return trimmed as McpProtocolVersion;
    }
  }
  return MCP_PROTOCOL_VERSION;
}

/**
 * Extracts a W3C `traceparent` identifier from MCP `params._meta.traceparent` or
 * an HTTP `traceparent` header when present.
 *
 * @param params - JSON-RPC `params` object.
 * @param headerTraceparent - Optional `traceparent` HTTP header value.
 * @returns Trimmed `traceparent` string when valid and non-empty, otherwise `undefined`.
 */
export function extractMcpTraceparent(
  params?: Record<string, unknown>,
  headerTraceparent?: string,
): string | undefined {
  const meta = params?._meta;
  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const candidate = (meta as Record<string, unknown>).traceparent;
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  if (typeof headerTraceparent === 'string' && headerTraceparent.trim().length > 0) {
    return headerTraceparent.trim();
  }
  return undefined;
}

function readHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      if (Array.isArray(value)) return value[0];
      return value;
    }
  }
  return undefined;
}

/**
 * Extensible Model Context Protocol (MCP) server exposing stateless crosdat
 * reference clinical knowledge tools, read-only catalog resources, and
 * safety-guarded workflow prompts, allowing hosts to compose extensions.
 */
export class ClinicalKnowledgeMcpServer {
  private readonly tools = new Map<string, McpToolDefinition>();
  private readonly resources = new Map<string, McpResourceDefinition>();
  private readonly prompts = new Map<string, McpPromptDefinition>();
  public readonly serverName: string;
  public readonly serverVersion: string;
  private readonly onTraceContext?: ClinicalKnowledgeMcpServerOptions['onTraceContext'];
  private readonly onClientInfo?: ClinicalKnowledgeMcpServerOptions['onClientInfo'];

  /**
   * Constructs a `ClinicalKnowledgeMcpServer` pre-loaded with the reference
   * clinical tools, read-only catalog resources, clinical workflow prompts,
   * and any optional extensions.
   *
   * @param options - Transport, server metadata, facility overrides, and extra tools/resources/prompts.
   */
  constructor(options: ClinicalKnowledgeMcpServerOptions) {
    this.serverName = options.serverName ?? 'crosdat-clinical-mcp';
    this.serverVersion = options.serverVersion ?? '0.1.0';
    this.onTraceContext = options.onTraceContext;
    this.onClientInfo = options.onClientInfo;

    for (const tool of buildReferenceClinicalMcpTools(
      options.transport,
      options.facilityOverrides,
    )) {
      this.registerTool(tool);
    }

    if (options.additionalTools) {
      for (const extra of options.additionalTools) {
        this.registerTool(extra);
      }
    }

    for (const resource of buildReferenceClinicalMcpResources(options.transport)) {
      this.registerResource(resource);
    }

    if (options.additionalResources) {
      for (const extra of options.additionalResources) {
        this.registerResource(extra);
      }
    }

    for (const prompt of buildReferenceClinicalMcpPrompts()) {
      this.registerPrompt(prompt);
    }

    if (options.additionalPrompts) {
      for (const extra of options.additionalPrompts) {
        this.registerPrompt(extra);
      }
    }
  }

  /**
   * Registers an additional MCP resource on this server instance.
   *
   * @param definition - Resource URI, metadata, and async reader.
   * @returns `this` for fluent chaining.
   */
  public registerResource(definition: McpResourceDefinition): this {
    if (this.resources.has(definition.uri)) {
      throw new Error(`Duplicate MCP resource registration: ${definition.uri}`);
    }
    this.resources.set(definition.uri, definition);
    return this;
  }

  /**
   * Lists all registered resource descriptors in MCP `resources/list` wire format.
   *
   * @returns Array of resource descriptors (`uri`, `name`, `description`, `mimeType`).
   */
  public listResources(): Array<{
    uri: string;
    name: string;
    description: string;
    mimeType: string;
  }> {
    return Array.from(this.resources.values()).map((r) => ({
      uri: r.uri,
      name: r.name,
      description: r.description,
      mimeType: r.mimeType,
    }));
  }

  /**
   * Reads a registered read-only MCP resource by URI.
   *
   * @param uri - Registered resource URI.
   * @returns Resource content envelope.
   */
  public async readResource(uri: string): Promise<McpResourceContent> {
    const resource = this.resources.get(uri);
    if (!resource) {
      throw new Error(`Unknown MCP resource: ${uri}`);
    }
    return resource.read();
  }

  /**
   * Registers an additional MCP prompt template on this server instance.
   *
   * @param definition - Prompt name, description, arguments, and message builder.
   * @returns `this` for fluent chaining.
   */
  public registerPrompt(definition: McpPromptDefinition): this {
    if (this.prompts.has(definition.name)) {
      throw new Error(`Duplicate MCP prompt registration: ${definition.name}`);
    }
    this.prompts.set(definition.name, definition);
    return this;
  }

  /**
   * Lists all registered prompt templates in MCP `prompts/list` wire format.
   *
   * @returns Array of prompt metadata objects.
   */
  public listPrompts(): Array<{
    name: string;
    description: string;
    arguments: McpPromptDefinition['arguments'];
  }> {
    return Array.from(this.prompts.values()).map((p) => ({
      name: p.name,
      description: p.description,
      arguments: p.arguments,
    }));
  }

  /**
   * Renders a registered MCP prompt template by name with optional arguments.
   *
   * @param name - Registered prompt identifier.
   * @param args - String map of prompt arguments.
   * @returns Rendered prompt description and message list.
   */
  public getPrompt(
    name: string,
    args: Record<string, string> = {},
  ): { description: string; messages: McpPromptMessage[] } {
    const prompt = this.prompts.get(name);
    if (!prompt) {
      throw new Error(`Unknown MCP prompt: ${name}`);
    }
    return {
      description: prompt.description,
      messages: prompt.buildMessages(args),
    };
  }

  /**
   * Registers an additional MCP tool on this server instance (for example when
   * composing domain-specific tools over the base reference clinical tools).
   *
   * @param definition - Tool name, description, JSON Schema, and async handler.
   * @returns `this` for fluent chaining.
   */
  public registerTool<TArgs = Record<string, unknown>>(
    definition: McpToolDefinition<TArgs>,
  ): this {
    if (this.tools.has(definition.name)) {
      throw new Error(`Duplicate MCP tool registration: ${definition.name}`);
    }
    this.tools.set(definition.name, definition as McpToolDefinition);
    return this;
  }

  /**
   * Lists all registered tool descriptors in MCP `tools/list` wire format.
   *
   * @returns Array of tool metadata (`name`, `description`, `inputSchema`).
   */
  public listTools(): Array<{
    name: string;
    description: string;
    inputSchema: McpJsonSchema;
  }> {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }

  /**
   * Executes a registered MCP tool by name and converts thrown errors into
   * structured MCP `isError: true` tool results so AI agents receive actionable
   * diagnostics rather than transport disconnects.
   *
   * @param name - Registered tool name.
   * @param args - Structured input object matching the tool's `inputSchema`.
   * @returns MCP `CallToolResult` containing serialized text and `structuredContent`.
   */
  public async callTool(
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<McpCallToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Unknown MCP tool: ${name}` }],
      };
    }

    try {
      return await tool.handler(args);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        isError: true,
        content: [{ type: 'text', text: `Tool execution failed (${name}): ${message}` }],
      };
    }
  }

  /**
   * Processes a single JSON-RPC 2.0 MCP message (`initialize`, `ping`,
   * `tools/list`, `tools/call`, `resources/list`, `resources/read`,
   * `prompts/list`, `prompts/get`, or notifications) and extracts W3C `traceparent`
   * propagation metadata from `params._meta`.
   *
   * @param request - Parsed JSON-RPC 2.0 envelope.
   * @param context - Optional invocation context (for example HTTP `traceparent` fallback).
   * @returns JSON-RPC response envelope, or `null` for one-way notifications.
   */
  public async handleJsonRpc(
    request: JsonRpcRequest,
    context?: McpInvocationContext,
  ): Promise<JsonRpcResponse | null> {
    const traceparent = extractMcpTraceparent(request.params, context?.traceparent);
    if (traceparent && this.onTraceContext) {
      const toolName =
        request.method === 'tools/call' && typeof request.params?.name === 'string'
          ? request.params.name
          : undefined;
      this.onTraceContext({ traceparent, method: request.method, toolName });
    }

    if (request.id === undefined) {
      // JSON-RPC notifications (such as `notifications/initialized`) expect no reply.
      return null;
    }

    try {
      switch (request.method) {
        case 'initialize': {
          const negotiatedVersion = negotiateMcpProtocolVersion(request.params?.protocolVersion);
          const rawClientInfo = request.params?.clientInfo;
          if (rawClientInfo && typeof rawClientInfo === 'object' && this.onClientInfo) {
            const name =
              typeof (rawClientInfo as { name?: unknown }).name === 'string'
                ? (rawClientInfo as { name: string }).name.trim()
                : '';
            const version =
              typeof (rawClientInfo as { version?: unknown }).version === 'string'
                ? (rawClientInfo as { version: string }).version.trim()
                : undefined;
            if (name) {
              this.onClientInfo({ name, ...(version ? { version } : {}) });
            }
          }
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: {
              protocolVersion: negotiatedVersion,
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false },
                prompts: { listChanged: false },
              },
              serverInfo: {
                name: this.serverName,
                version: this.serverVersion,
              },
            },
          };
        }

        case 'ping':
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: {},
          };

        case 'tools/list':
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: {
              tools: this.listTools(),
            },
          };

        case 'tools/call': {
          const toolName =
            typeof request.params?.name === 'string' ? request.params.name : '';
          const toolArgs =
            request.params?.arguments && typeof request.params.arguments === 'object'
              ? (request.params.arguments as Record<string, unknown>)
              : {};
          if (!toolName) {
            return {
              jsonrpc: '2.0',
              id: request.id,
              error: {
                code: -32602,
                message: 'Invalid params: `name` is required for tools/call.',
              },
            };
          }
          const toolDef = this.listTools().find((t) => t.name === toolName);
          if (toolDef?.inputSchema && typeof toolDef.inputSchema === 'object') {
            const schema = toolDef.inputSchema as {
              required?: string[];
              properties?: Record<string, { type?: string }>;
            };
            for (const reqKey of schema.required ?? []) {
              if (toolArgs[reqKey] === undefined || toolArgs[reqKey] === null) {
                return {
                  jsonrpc: '2.0',
                  id: request.id,
                  error: {
                    code: -32602,
                    message: `Invalid params: missing required argument \`${reqKey}\`.`,
                  },
                };
              }
            }
            if (schema.properties) {
              for (const [propKey, propSchema] of Object.entries(schema.properties)) {
                const val = toolArgs[propKey];
                if (val === undefined || !propSchema?.type) continue;
                const allowedTypes = Array.isArray(propSchema.type) ? propSchema.type : [propSchema.type];
                const matches = allowedTypes.some(
                  (expected) =>
                    (expected === 'null' && val === null) ||
                    (expected === 'string' && typeof val === 'string') ||
                    (expected === 'number' && typeof val === 'number' && Number.isFinite(val)) ||
                    (expected === 'integer' && typeof val === 'number' && Number.isInteger(val)) ||
                    (expected === 'boolean' && typeof val === 'boolean') ||
                    (expected === 'array' && Array.isArray(val)) ||
                    (expected === 'object' && typeof val === 'object' && val !== null && !Array.isArray(val))
                );
                if (!matches && val !== null) {
                  return {
                    jsonrpc: '2.0',
                    id: request.id,
                    error: {
                      code: -32602,
                      message: `Invalid params: argument \`${propKey}\` must be of type ${allowedTypes.join(' | ')}.`,
                    },
                  };
                }
              }
            }
          }
          const result = await this.callTool(toolName, toolArgs);
          return {
            jsonrpc: '2.0',
            id: request.id,
            result,
          };
        }

        case 'resources/list':
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: {
              resources: this.listResources(),
            },
          };

        case 'resources/read': {
          const uri = typeof request.params?.uri === 'string' ? request.params.uri : '';
          if (!uri || !this.resources.has(uri)) {
            return {
              jsonrpc: '2.0',
              id: request.id,
              error: {
                code: -32602,
                message: uri ? `Unknown MCP resource URI: ${uri}` : 'Invalid params: `uri` is required for resources/read.',
              },
            };
          }
          const content = await this.readResource(uri);
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: { contents: [content] },
          };
        }

        case 'prompts/list':
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: {
              prompts: this.listPrompts(),
            },
          };

        case 'prompts/get': {
          const promptName =
            typeof request.params?.name === 'string' ? request.params.name : '';
          if (!promptName || !this.prompts.has(promptName)) {
            return {
              jsonrpc: '2.0',
              id: request.id,
              error: {
                code: -32602,
                message: promptName
                  ? `Unknown MCP prompt: ${promptName}`
                  : 'Invalid params: `name` is required for prompts/get.',
              },
            };
          }
          const rawArgs =
            request.params?.arguments && typeof request.params.arguments === 'object'
              ? (request.params.arguments as Record<string, unknown>)
              : {};
          const stringArgs: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawArgs)) {
            if (typeof v === 'string') stringArgs[k] = v;
            else if (v !== undefined && v !== null) stringArgs[k] = String(v);
          }
          const rendered = this.getPrompt(promptName, stringArgs);
          return {
            jsonrpc: '2.0',
            id: request.id,
            result: rendered,
          };
        }

        default:
          return {
            jsonrpc: '2.0',
            id: request.id,
            error: {
              code: -32601,
              message: `Method not found: ${request.method}`,
            },
          };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        jsonrpc: '2.0',
        id: request.id,
        error: {
          code: -32603,
          message,
        },
      };
    }
  }
}

/**
 * Factory creating a {@link ClinicalKnowledgeMcpServer} over any `ClinicalTransport`.
 *
 * @param options - Transport, server metadata, and optional composed tools.
 * @returns Configured `ClinicalKnowledgeMcpServer` instance.
 */
export function createClinicalKnowledgeMcpServer(
  options: ClinicalKnowledgeMcpServerOptions,
): ClinicalKnowledgeMcpServer {
  return new ClinicalKnowledgeMcpServer(options);
}

/**
 * Handles an incoming MCP Streamable-HTTP (`2025-06-18` / `2025-03-26` / `2024-11-05`)
 * HTTP request against a {@link ClinicalKnowledgeMcpServer}, negotiating the
 * `MCP-Protocol-Version` response header, forwarding W3C `traceparent` context
 * from `params._meta` or HTTP headers, and returning framework-agnostic status,
 * headers, and JSON-RPC body.
 *
 * @param server - Configured `ClinicalKnowledgeMcpServer` instance.
 * @param req - Incoming HTTP method, headers, and parsed/raw JSON-RPC body.
 * @returns HTTP status, headers (`MCP-Protocol-Version`, `traceparent` when present), and body.
 */
export async function handleMcpHttpRequest(
  server: ClinicalKnowledgeMcpServer,
  req: McpHttpRequest,
): Promise<McpHttpResponse> {
  const method = req.method.toUpperCase();
  const requestedHeaderVersion = readHeader(req.headers, 'mcp-protocol-version');

  if (
    requestedHeaderVersion &&
    !(SUPPORTED_MCP_PROTOCOL_VERSIONS as readonly string[]).includes(requestedHeaderVersion.trim())
  ) {
    return {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
      },
      body: { error: `Unsupported MCP-Protocol-Version: ${requestedHeaderVersion}` },
    };
  }

  let protocolVersion = negotiateMcpProtocolVersion(requestedHeaderVersion);
  const headerTraceparent = readHeader(req.headers, 'traceparent');

  if (method !== 'POST') {
    return {
      status: 405,
      headers: {
        Allow: 'POST',
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': protocolVersion,
      },
      body: { error: `Method ${method} not allowed; use POST for stateless MCP Streamable-HTTP.` },
    };
  }

  let parsedBody: unknown = req.body;
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body);
    } catch {
      return {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': protocolVersion,
        },
        body: {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        },
      };
    }
  }

  if (!parsedBody || typeof parsedBody !== 'object') {
    return {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': protocolVersion,
      },
      body: {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request' },
      },
    };
  }

  const MAX_MCP_BATCH_SIZE = 20;
  const isValidRpcEnvelope = (item: unknown): item is JsonRpcRequest =>
    Boolean(
      item &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        (item as { jsonrpc?: unknown }).jsonrpc === '2.0' &&
        typeof (item as { method?: unknown }).method === 'string' &&
        (item as { method: string }).method.length > 0
    );

  const processSingle = async (
    rpc: JsonRpcRequest,
  ): Promise<{ response: JsonRpcResponse | null; traceparent?: string }> => {
    const extractedTraceparent = extractMcpTraceparent(rpc.params, headerTraceparent);
    const response = await server.handleJsonRpc(rpc, { traceparent: extractedTraceparent });
    if (
      rpc.method === 'initialize' &&
      response?.result &&
      typeof response.result === 'object' &&
      'protocolVersion' in response.result
    ) {
      protocolVersion = negotiateMcpProtocolVersion(
        (response.result as { protocolVersion?: unknown }).protocolVersion,
      );
    }
    return { response, traceparent: extractedTraceparent };
  };

  if (Array.isArray(parsedBody)) {
    if (parsedBody.length === 0 || parsedBody.length > MAX_MCP_BATCH_SIZE || !parsedBody.every(isValidRpcEnvelope)) {
      return {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': protocolVersion,
        },
        body: {
          jsonrpc: '2.0',
          id: null,
          error: {
            code: -32600,
            message:
              parsedBody.length > MAX_MCP_BATCH_SIZE
                ? `Invalid Request: batch size exceeds maximum of ${MAX_MCP_BATCH_SIZE}.`
                : 'Invalid Request',
          },
        },
      };
    }
    const items = await Promise.all(parsedBody.map((item) => processSingle(item)));
    const replies = items
      .map((item) => item.response)
      .filter((r): r is JsonRpcResponse => r !== null);
    const firstTraceparent = items.find((item) => item.traceparent)?.traceparent;
    const responseHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'MCP-Protocol-Version': protocolVersion,
      ...(firstTraceparent ? { traceparent: firstTraceparent } : {}),
    };
    if (replies.length === 0) {
      return { status: 202, headers: responseHeaders };
    }
    return { status: 200, headers: responseHeaders, body: replies };
  }

  if (!isValidRpcEnvelope(parsedBody)) {
    return {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': protocolVersion,
      },
      body: {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request' },
      },
    };
  }

  const { response, traceparent } = await processSingle(parsedBody);
  const responseHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'MCP-Protocol-Version': protocolVersion,
    ...(traceparent ? { traceparent } : {}),
  };

  if (!response) {
    return { status: 202, headers: responseHeaders };
  }

  return {
    status: 200,
    headers: responseHeaders,
    body: response,
  };
}

/**
 * Binds a {@link ClinicalKnowledgeMcpServer} to standard input/output using
 * MCP newline-delimited JSON-RPC 2.0 framing for Claude Desktop, Cursor,
 * OpenAI Agents SDK, and LangGraph hosts.
 *
 * @param server - Configured MCP server instance.
 * @param io - Optional readable/writable streams (defaults to `process.stdin` / `process.stdout`).
 * @returns Cleanup function closing the readline listener.
 */
export function runMcpStdioServer(
  server: ClinicalKnowledgeMcpServer,
  io: {
    input?: NodeJS.ReadableStream;
    output?: NodeJS.WritableStream;
  } = {},
): () => void {
  const input = io.input ?? process.stdin;
  const output = io.output ?? process.stdout;
  const rl = createInterface({ input, crlfDelay: Infinity });

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed: JsonRpcRequest;
    try {
      parsed = JSON.parse(trimmed) as JsonRpcRequest;
    } catch {
      const parseErr: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' },
      };
      output.write(`${JSON.stringify(parseErr)}\n`);
      return;
    }

    void server.handleJsonRpc(parsed).then((response) => {
      if (response) {
        output.write(`${JSON.stringify(response)}\n`);
      }
    });
  });

  return () => {
    rl.close();
  };
}

#!/usr/bin/env node
import { DEFAULT_API_BASE_URL, createCrosdatClient } from '@crosdat/sdk';
import { createClinicalKnowledgeMcpServer, runMcpStdioServer } from './server.js';

/**
 * Starts the standalone crosdat Clinical Knowledge MCP server over stdio using
 * `CROSDAT_API_KEY` and `CROSDAT_API_BASE_URL` environment variables.
 *
 * @param env - Process environment dictionary (defaults to `process.env`).
 * @param io - Optional readable/writable streams for testing stdio transport.
 * @returns Cleanup callback closing the stdio listener.
 */
export function startCliMcpServer(
  env: NodeJS.ProcessEnv = process.env,
  io?: Parameters<typeof runMcpStdioServer>[1],
): () => void {
  const apiKey = env.CROSDAT_API_KEY;
  if (!apiKey) {
    process.stderr.write(
      'Error: CROSDAT_API_KEY environment variable is required to start crosdat-mcp.\n',
    );
    process.exit(1);
  }
  const baseUrl = env.CROSDAT_API_BASE_URL ?? DEFAULT_API_BASE_URL;
  const client = createCrosdatClient({
    baseUrl,
    apiKey,
    clientName: '@crosdat/mcp',
    clientVersion: '0.1.0',
  });
  const server = createClinicalKnowledgeMcpServer({
    transport: client,
    onClientInfo: (info) => {
      if (client.transport && 'setClientInfo' in client.transport && typeof client.transport.setClientInfo === 'function') {
        client.transport.setClientInfo(`@crosdat/mcp (${info.name})`, info.version || '0.1.0');
      }
    },
  });
  return runMcpStdioServer(server, io);
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  (process.argv[1]!.endsWith('/cli.js') || process.argv[1]!.endsWith('/crosdat-mcp'));

if (isDirectExecution) {
  startCliMcpServer();
}

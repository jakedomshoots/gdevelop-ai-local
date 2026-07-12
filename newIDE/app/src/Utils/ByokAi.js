// @flow

import optionalRequire from './OptionalRequire';

const electron = optionalRequire('electron');
const ipcRenderer = electron ? electron.ipcRenderer : null;

export type ByokAiProvider = 'openrouter' | 'kimi' | 'minimax';

export type ByokAiSettings = {|
  provider: ByokAiProvider,
  model: string,
  configured: boolean,
|};

const requireDesktop = () => {
  if (!ipcRenderer) {
    throw new Error(
      'Bring Your Own Key AI is available in the desktop app only.'
    );
  }
  return ipcRenderer;
};

export const getByokAiSettings = async (): Promise<ByokAiSettings> =>
  requireDesktop().invoke('byok-ai-get-settings');

export const configureByokAi = async ({
  provider,
  model,
  apiKey,
}: {|
  provider: ByokAiProvider,
  model: string,
  apiKey: string,
|}): Promise<ByokAiSettings> =>
  requireDesktop().invoke('byok-ai-configure', { provider, model, apiKey });

export const askByokAi = async ({
  userMessage,
  projectContext,
}: {|
  userMessage: string,
  projectContext?: string,
|}): Promise<{| content: string, provider: string, model: string |}> =>
  requireDesktop().invoke('byok-ai-complete', { userMessage, projectContext });

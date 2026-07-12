// @flow

import optionalRequire from './OptionalRequire';

const electron = optionalRequire('electron');
const ipcRenderer = electron ? electron.ipcRenderer : null;

const requireDesktop = () => {
  if (!ipcRenderer) {
    throw new Error(
      'Bring Your Own Key AI is available in the desktop app only.'
    );
  }
  return ipcRenderer;
};

// This is intentionally the only BYOK capability exposed to the legacy editor.
// Credentials and completions run in an isolated Electron window with its own
// preload bridge, never in the editor renderer.
export const openByokAiSettings = async (): Promise<void> =>
  requireDesktop().invoke('open-byok-ai-settings');

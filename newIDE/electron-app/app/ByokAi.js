const fs = require('fs');
const path = require('path');
const axios = require('axios');

const CONFIG_FILE_NAME = 'byok-ai.json';
const MAX_USER_MESSAGE_LENGTH = 12000;
const MAX_CONTEXT_LENGTH = 60000;

const PROVIDERS = {
  openrouter: {
    label: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'moonshotai/kimi-k2.5',
  },
  kimi: {
    label: 'Kimi',
    endpoint: 'https://api.moonshot.ai/v1/chat/completions',
    defaultModel: 'kimi-k2.7-code',
  },
  minimax: {
    label: 'MiniMax',
    endpoint: 'https://api.minimax.io/v1/chat/completions',
    defaultModel: 'MiniMax-M3',
  },
};

const isKnownProvider = provider =>
  Object.prototype.hasOwnProperty.call(PROVIDERS, provider);

const normalizeProvider = provider => {
  if (!isKnownProvider(provider))
    throw new Error('Choose OpenRouter, Kimi, or MiniMax.');
  return provider;
};

const normalizeModel = (provider, model) => {
  const value = typeof model === 'string' ? model.trim() : '';
  return (value || PROVIDERS[provider].defaultModel).slice(0, 160);
};

const getConfigPath = app =>
  path.join(app.getPath('userData'), CONFIG_FILE_NAME);

const readConfig = app => {
  try {
    const raw = fs.readFileSync(getConfigPath(app), 'utf8');
    const config = JSON.parse(raw);
    if (!config || !isKnownProvider(config.provider)) return null;
    return config;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error('Could not read local BYOK AI settings.');
  }
};

const writeConfig = (app, config) => {
  const configPath = getConfigPath(app);
  const directory = path.dirname(configPath);
  const temporaryPath = path.join(
    directory,
    `${CONFIG_FILE_NAME}.${process.pid}.${Date.now()}.tmp`
  );
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  try {
    fs.writeFileSync(temporaryPath, JSON.stringify(config), { mode: 0o600 });
    fs.renameSync(temporaryPath, configPath);
  } catch (error) {
    try {
      fs.unlinkSync(temporaryPath);
    } catch (cleanupError) {
      // Best effort only: the temporary file contains only encrypted data.
    }
    throw error;
  }
  try {
    fs.chmodSync(configPath, 0o600);
  } catch (error) {
    // Best effort only: Windows does not use POSIX permissions.
  }
};

const getPublicSettings = app => {
  const config = readConfig(app);
  if (!config) {
    return {
      provider: 'openrouter',
      model: PROVIDERS.openrouter.defaultModel,
      configured: false,
    };
  }
  return {
    provider: config.provider,
    model: normalizeModel(config.provider, config.model),
    configured: Boolean(config.encryptedApiKey),
  };
};

const configure = ({ app, safeStorage }, { provider, model, apiKey }) => {
  const normalizedProvider = normalizeProvider(provider);
  const normalizedModel = normalizeModel(normalizedProvider, model);
  const existing = readConfig(app);
  const hasNewKey = typeof apiKey === 'string' && apiKey.trim().length > 0;
  const isChangingProvider =
    existing && existing.provider !== normalizedProvider;

  if (
    !hasNewKey &&
    (!existing || !existing.encryptedApiKey || isChangingProvider)
  ) {
    throw new Error(
      isChangingProvider
        ? 'Enter an API key when changing providers.'
        : 'Enter an API key before saving.'
    );
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Secure storage is unavailable on this device.');
  }

  const encryptedApiKey = hasNewKey
    ? safeStorage.encryptString(apiKey.trim()).toString('base64')
    : existing.encryptedApiKey;

  writeConfig(app, {
    version: 1,
    provider: normalizedProvider,
    model: normalizedModel,
    encryptedApiKey,
  });

  return getPublicSettings(app);
};

const getApiKey = ({ app, safeStorage }) => {
  const config = readConfig(app);
  if (!config || !config.encryptedApiKey)
    throw new Error('Set up a BYOK AI provider first.');
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Secure storage is unavailable on this device.');
  }
  try {
    return safeStorage.decryptString(
      Buffer.from(config.encryptedApiKey, 'base64')
    );
  } catch (error) {
    throw new Error(
      'The stored API key could not be unlocked. Save it again in Preferences.'
    );
  }
};

const getContentText = content => {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(part => (part && typeof part.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
};

const complete = async (
  { app, safeStorage },
  { userMessage, projectContext }
) => {
  const config = readConfig(app);
  if (!config) throw new Error('Set up a BYOK AI provider first.');
  const provider = normalizeProvider(config.provider);
  const apiKey = getApiKey({ app, safeStorage });
  const prompt =
    typeof userMessage === 'string'
      ? userMessage.trim().slice(0, MAX_USER_MESSAGE_LENGTH)
      : '';
  if (!prompt) throw new Error('Enter a request for the assistant.');

  const context =
    typeof projectContext === 'string'
      ? projectContext.slice(0, MAX_CONTEXT_LENGTH)
      : '';
  const systemPrompt = [
    'You are a careful GDevelop game-development assistant.',
    'Give a concise implementation plan and valid GDevelop event guidance.',
    'Do not claim you changed a project. Explain changes before they are applied.',
    context ? `Current project summary:\n${context}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  let response;
  try {
    response = await axios.post(
      PROVIDERS[provider].endpoint,
      {
        model: normalizeModel(provider, config.model),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          ...(provider === 'openrouter'
            ? { 'X-Title': 'Local GDevelop BYOK' }
            : {}),
        },
        timeout: 120000,
      }
    );
  } catch (error) {
    const detail =
      error.response && error.response.data && error.response.data.error
        ? error.response.data.error.message || error.response.data.error
        : null;
    throw new Error(
      detail ||
        'The provider request failed. Check the provider, model, and API key.'
    );
  }

  const choice =
    response.data && response.data.choices && response.data.choices[0];
  const content =
    choice && choice.message && getContentText(choice.message.content);
  if (!content) throw new Error('The provider returned no assistant text.');
  return { content, provider, model: normalizeModel(provider, config.model) };
};

module.exports = {
  PROVIDERS,
  complete,
  configure,
  getPublicSettings,
  normalizeModel,
  normalizeProvider,
};

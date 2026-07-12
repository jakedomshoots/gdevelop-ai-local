const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  PROVIDERS,
  configure,
  getPublicSettings,
  normalizeModel,
  normalizeProvider,
} = require('./ByokAi');

const makeSafeStorage = () => ({
  isEncryptionAvailable: () => true,
  encryptString: value => Buffer.from(`encrypted:${value}`),
  decryptString: value => value.toString().replace(/^encrypted:/, ''),
});

const makeApp = directory => ({ getPath: () => directory });

test('exposes the supported providers with direct chat-completion endpoints', () => {
  assert.equal(
    PROVIDERS.kimi.endpoint,
    'https://api.moonshot.ai/v1/chat/completions'
  );
  assert.equal(
    PROVIDERS.minimax.endpoint,
    'https://api.minimax.io/v1/chat/completions'
  );
  assert.equal(
    PROVIDERS.openrouter.endpoint,
    'https://openrouter.ai/api/v1/chat/completions'
  );
});

test('rejects an unsupported provider', () => {
  assert.throws(() => normalizeProvider('unknown'), /Choose OpenRouter/);
});

test('uses a provider default model when model is blank', () => {
  assert.equal(normalizeModel('kimi', ''), 'kimi-k2.7-code');
});

test('requires a new key when switching providers', () => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'gdevelop-byok-test-')
  );
  const app = makeApp(directory);
  const safeStorage = makeSafeStorage();

  configure(
    { app, safeStorage },
    {
      provider: 'kimi',
      model: 'kimi-k2.7-code',
      apiKey: 'kimi-only-secret',
    }
  );

  assert.throws(
    () =>
      configure(
        { app, safeStorage },
        {
          provider: 'openrouter',
          model: 'moonshotai/kimi-k2.5',
          apiKey: '',
        }
      ),
    /Enter an API key when changing providers/
  );

  assert.equal(getPublicSettings(app).provider, 'kimi');
});

test('stores an encrypted key while exposing only public metadata', () => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'gdevelop-byok-test-')
  );
  const app = makeApp(directory);
  const safeStorage = makeSafeStorage();

  const settings = configure(
    { app, safeStorage },
    {
      provider: 'kimi',
      model: 'kimi-k2.7-code',
      apiKey: 'test-secret',
    }
  );

  assert.deepEqual(settings, {
    provider: 'kimi',
    model: 'kimi-k2.7-code',
    configured: true,
  });
  assert.deepEqual(getPublicSettings(app), settings);

  const stored = fs.readFileSync(path.join(directory, 'byok-ai.json'), 'utf8');
  assert.equal(stored.includes('test-secret'), false);
  assert.equal(stored.includes('encrypted:dGVzdC1zZWNyZXQ='), false);
  assert.equal(stored.includes('ZW5jcnlwdGVkOnRlc3Qtc2VjcmV0'), true);
});

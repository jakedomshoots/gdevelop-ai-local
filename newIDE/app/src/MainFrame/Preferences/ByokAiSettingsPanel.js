// @flow

import * as React from 'react';
import { t, Trans } from '@lingui/macro';
import FlatButton from '../../UI/FlatButton';
import TextField from '../../UI/TextField';
import Text from '../../UI/Text';
import SelectOption from '../../UI/SelectOption';
import CompactSelectField from '../../UI/CompactSelectField';
import { Column, Line } from '../../UI/Grid';
import { ColumnStackLayout, LineStackLayout } from '../../UI/Layout';
import AlertMessage from '../../UI/AlertMessage';
import {
  askByokAi,
  configureByokAi,
  getByokAiSettings,
  type ByokAiProvider,
} from '../../Utils/ByokAi';

const providerModels = {
  openrouter: 'moonshotai/kimi-k2.5',
  kimi: 'kimi-k2.7-code',
  minimax: 'MiniMax-M3',
};

const ByokAiSettingsPanel = (): React.Node => {
  const [provider, setProvider] = React.useState<ByokAiProvider>('openrouter');
  const [model, setModel] = React.useState(providerModels.openrouter);
  const [savedProvider, setSavedProvider] = React.useState<ByokAiProvider>(
    'openrouter'
  );
  const [savedModel, setSavedModel] = React.useState(providerModels.openrouter);
  const [apiKey, setApiKey] = React.useState('');
  const [prompt, setPrompt] = React.useState('');
  const [answer, setAnswer] = React.useState('');
  const [configured, setConfigured] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [message, setMessage] = React.useState<?{|
    kind: 'error' | 'info',
    text: string,
  |}>(null);

  React.useEffect(() => {
    getByokAiSettings()
      .then(settings => {
        setProvider(settings.provider);
        setModel(settings.model);
        setSavedProvider(settings.provider);
        setSavedModel(settings.model);
        setConfigured(settings.configured);
      })
      .catch(error => setMessage({ kind: 'error', text: error.message }));
  }, []);

  const save = React.useCallback(
    async (): Promise<boolean> => {
      setIsSaving(true);
      setMessage(null);
      try {
        const settings = await configureByokAi({ provider, model, apiKey });
        setProvider(settings.provider);
        setModel(settings.model);
        setSavedProvider(settings.provider);
        setSavedModel(settings.model);
        setConfigured(settings.configured);
        setApiKey('');
        setMessage({
          kind: 'info',
          text: 'Saved securely in your device keychain.',
        });
        return true;
      } catch (error) {
        setMessage({ kind: 'error', text: error.message });
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [apiKey, model, provider]
  );

  const saveAndTest = React.useCallback(
    async () => {
      const saved = await save();
      if (!saved) return;
      setIsSaving(true);
      try {
        const result = await askByokAi({
          userMessage: 'Reply with exactly: BYOK connection ready.',
        });
        setMessage({
          kind: 'info',
          text: `Connected to ${result.provider} / ${result.model}: ${
            result.content
          }`,
        });
      } catch (error) {
        setMessage({ kind: 'error', text: error.message });
      } finally {
        setIsSaving(false);
      }
    },
    [save]
  );

  const ask = React.useCallback(
    async () => {
      if (!prompt.trim()) return;
      setIsSaving(true);
      setMessage(null);
      setAnswer('');
      try {
        const result = await askByokAi({ userMessage: prompt });
        setAnswer(result.content);
      } catch (error) {
        setMessage({ kind: 'error', text: error.message });
      } finally {
        setIsSaving(false);
      }
    },
    [prompt]
  );

  const hasUnsavedProviderChanges =
    provider !== savedProvider ||
    model !== savedModel ||
    Boolean(apiKey.trim());

  return (
    <ColumnStackLayout noMargin>
      <Text size="block-title">
        <Trans>Bring your own AI provider</Trans>
      </Text>
      <Text color="secondary">
        <Trans>
          Use your own OpenRouter, Kimi, or MiniMax account. Your key is
          encrypted by the desktop app and never saved in a game project.
        </Trans>
      </Text>
      <LineStackLayout noMargin alignItems="center">
        <Column noMargin expand>
          <Text noMargin>
            <Trans>Provider</Trans>
          </Text>
        </Column>
        <Column noMargin expand>
          <CompactSelectField
            value={provider}
            onChange={(value: string) => {
              if (
                value !== 'openrouter' &&
                value !== 'kimi' &&
                value !== 'minimax'
              )
                return;
              const selectedProvider: ByokAiProvider = value;
              setProvider(selectedProvider);
              setModel(providerModels[selectedProvider]);
            }}
          >
            <SelectOption value="openrouter" label={t`OpenRouter`} />
            <SelectOption value="kimi" label={t`Kimi`} />
            <SelectOption value="minimax" label={t`MiniMax`} />
          </CompactSelectField>
        </Column>
      </LineStackLayout>
      <TextField
        value={model}
        onChange={(_event, value) => setModel(value)}
        floatingLabelText={<Trans>Model</Trans>}
        fullWidth
      />
      <TextField
        type="password"
        value={apiKey}
        onChange={(_event, value) => setApiKey(value)}
        floatingLabelText={
          configured ? (
            <Trans>New API key (optional)</Trans>
          ) : (
            <Trans>API key</Trans>
          )
        }
        helperMarkdownText={
          configured
            ? 'A key is already stored securely. Leave this blank to keep it.'
            : null
        }
        fullWidth
      />
      {message && (
        <AlertMessage kind={message.kind}>{message.text}</AlertMessage>
      )}
      <Line noMargin justifyContent="flex-end">
        <FlatButton
          label={<Trans>Save</Trans>}
          primary={false}
          disabled={isSaving}
          onClick={() => {
            save();
          }}
        />
        <FlatButton
          label={<Trans>Save and test connection</Trans>}
          primary
          disabled={isSaving}
          onClick={saveAndTest}
        />
      </Line>
      {configured && (
        <>
          <Text size="block-title">
            <Trans>Ask your provider</Trans>
          </Text>
          <Text color="secondary">
            <Trans>
              This first local assistant only gives a plan. It will never edit
              your game without a later explicit approval flow.
            </Trans>
          </Text>
          <TextField
            value={prompt}
            onChange={(_event, value) => setPrompt(value)}
            floatingLabelText={<Trans>What do you want to build?</Trans>}
            multiline
            rows={4}
            fullWidth
          />
          {hasUnsavedProviderChanges && (
            <AlertMessage kind="info">
              <Trans>Save provider changes before sending a request.</Trans>
            </AlertMessage>
          )}
          <Line noMargin justifyContent="flex-end">
            <FlatButton
              label={<Trans>Ask BYOK AI</Trans>}
              primary
              disabled={isSaving || !prompt.trim() || hasUnsavedProviderChanges}
              onClick={ask}
            />
          </Line>
          {answer && <Text>{answer}</Text>}
        </>
      )}
    </ColumnStackLayout>
  );
};

export default ByokAiSettingsPanel;

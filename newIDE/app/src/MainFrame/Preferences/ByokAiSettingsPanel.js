// @flow

import * as React from 'react';
import { Trans } from '@lingui/macro';
import FlatButton from '../../UI/FlatButton';
import Text from '../../UI/Text';
import { ColumnStackLayout, LineStackLayout } from '../../UI/Layout';
import AlertMessage from '../../UI/AlertMessage';
import { openByokAiSettings } from '../../Utils/ByokAi';

const ByokAiSettingsPanel = (): React.Node => {
  const [message, setMessage] = React.useState<?string>(null);

  const openSecureSettings = React.useCallback(async () => {
    setMessage(null);
    try {
      await openByokAiSettings();
    } catch (error) {
      setMessage(error.message);
    }
  }, []);

  return (
    <ColumnStackLayout noMargin>
      <Text size="block-title">
        <Trans>Bring your own AI provider</Trans>
      </Text>
      <Text color="secondary">
        <Trans>
          Configure OpenRouter, Kimi, or MiniMax in a separate secure desktop
          window. API keys and AI prompts never enter this editor window or a
          game project.
        </Trans>
      </Text>
      {message && <AlertMessage kind="error">{message}</AlertMessage>}
      <LineStackLayout noMargin justifyContent="flex-end">
        <FlatButton
          label={<Trans>Open secure BYOK AI</Trans>}
          primary
          onClick={openSecureSettings}
        />
      </LineStackLayout>
    </ColumnStackLayout>
  );
};

export default ByokAiSettingsPanel;

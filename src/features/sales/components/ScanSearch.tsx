import { useTranslation } from 'react-i18next';
import type { StyleProp, ViewStyle } from 'react-native';

import { IconButton } from '@/components/actions';
import { Input } from '@/components/forms';

/** The design's `.v3search`: magnifier, the query and a camera-scan button. */
export function ScanSearch({
  value,
  onChangeText,
  placeholder,
  onScan,
  onSubmit,
  testID,
  fieldStyle,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  onScan: () => void;
  onSubmit?: () => void;
  testID?: string;
  fieldStyle?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation('sales');
  return (
    <Input
      testID={testID}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      leftIcon="search-outline"
      returnKeyType="search"
      autoCorrect={false}
      onSubmitEditing={onSubmit}
      fieldStyle={fieldStyle}
      rightSlot={
        <IconButton
          icon="barcode-outline"
          size="sm"
          accessibilityLabel={t('form.scan')}
          onPress={onScan}
        />
      }
    />
  );
}

import { forwardRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Icon, type IconName } from '@/components/content/Icon';
import { Caption, Label, Text } from '@/components/typography';
import { isRTL } from '@/lib/rtl';
import { useTheme } from '@/theme';

import { noAutofillProps, useNoAutofill } from './NoAutofill';

export interface InputProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: IconName;
  /** Interactive content in the leading icon slot (e.g. a password show/hide toggle). Takes precedence over `leftIcon`. */
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  /** Extra style for the inner TextInput (e.g. a `maxHeight` for a growing multiline field). */
  inputStyle?: StyleProp<TextStyle>;
  /**
   * Overrides for the bordered field box (background / border / radius /
   * height) — e.g. a design's tinted form fields. The error / focus border
   * colours still win.
   */
  fieldStyle?: StyleProp<ViewStyle>;
  /** Label colour override (a design's section-coloured labels). */
  labelColor?: string;
  required?: boolean;
}

/** Themed text field. Base for `PasswordInput` / `SearchInput`. RTL-aware alignment. */
export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    hint,
    error,
    leftIcon,
    leftSlot,
    rightSlot,
    containerStyle,
    inputStyle,
    fieldStyle,
    labelColor,
    required,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const noAutofill = useNoAutofill();
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.primary
      : theme.colors.border;

  return (
    <View style={[{ rowGap: theme.spacing.xs }, containerStyle]}>
      {label ? (
        <Label style={labelColor ? { color: labelColor, fontWeight: '700' } : undefined}>
          {label}
          {required ? <Text color="danger"> *</Text> : null}
        </Label>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          columnGap: theme.spacing.sm,
          minHeight: theme.sizes.controlHeightMd,
          paddingHorizontal: theme.spacing.lg,
          borderRadius: theme.radius.lg,
          borderWidth: 1.5,
          backgroundColor: theme.colors.surface,
          ...StyleSheet.flatten(fieldStyle),
          ...(error || focused || !fieldStyle ? { borderColor } : null),
        }}
      >
        {leftSlot ?? (leftIcon ? <Icon name={leftIcon} size="iconSm" color="textMuted" /> : null)}
        <TextInput
          ref={ref}
          placeholderTextColor={theme.colors.textMuted}
          selectionColor={theme.colors.primary}
          style={[
            {
              flex: 1,
              // Shrink below the field's intrinsic width (web `<input>` size)
              // so half-width fields in a row fit a 320px screen.
              minWidth: 0,
              paddingVertical: theme.spacing.sm,
              fontFamily: theme.fontFamily.bodyRegular,
              fontSize: theme.typography.body.fontSize,
              color: theme.colors.textPrimary,
              textAlign: isRTL() ? 'right' : 'left',
            },
            inputStyle,
          ]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          // Inside <NoAutofill>: no platform suggestions — explicit props win.
          {...(noAutofill ? noAutofillProps() : null)}
          {...rest}
        />
        {rightSlot}
      </View>

      {error ? <Caption color="danger">{error}</Caption> : hint ? <Caption>{hint}</Caption> : null}
    </View>
  );
});

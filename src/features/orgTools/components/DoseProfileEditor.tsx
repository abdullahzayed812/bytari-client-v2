import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { FilterChip, useFieldStyle } from '@/components/designKit';
import { Input } from '@/components/forms';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import {
  blankDoseRule,
  DOSE_BASES,
  DOSE_CONC_UNITS,
  DOSE_ROUTES,
  DOSE_SPECIES,
  DOSE_UNITS,
  dosePositive,
  doseRuleUsable,
  MAX_DOSE_RULES,
  validateDoseRule,
  type DoseConcUnit,
  type DoseProfile,
  type DoseRule,
} from '@/features/doseCalculator/dose';

import { doseRuleProblem } from '../doseIssues';

import { DOSE, DoseTip } from './DoseKit';

export interface DoseDraft {
  concentration: string;
  concUnit: DoseConcUnit | null;
  rules: DoseRule[];
}

/** The item's stored profile → the editable draft. */
export function doseDraftOf(
  dose:
    | { concentration: string | null; concUnit: DoseConcUnit | null; rules: DoseRule[] }
    | null
    | undefined,
): DoseDraft {
  return {
    concentration: dose?.concentration ?? '',
    concUnit: dose?.concUnit ?? null,
    rules: (dose?.rules ?? []).map((r) => ({
      species: r.species,
      route: r.route,
      indication: r.indication,
      dose: r.dose,
      unit: r.unit,
      basis: r.basis,
      frequency: r.frequency,
      days: r.days,
      source: r.source,
      warnings: r.warnings,
      withdrawMeat: r.withdrawMeat,
      withdrawMilk: r.withdrawMilk,
      withdrawEgg: r.withdrawEgg,
      reviewed: r.reviewed,
    })),
  };
}

/** Whether the concentration field holds something the server will refuse. */
export const doseConcInvalid = (d: DoseDraft): boolean =>
  d.concentration.trim() !== '' && !dosePositive(d.concentration.trim());

/**
 * Clinic V36 item form "معلومات الدواء والجرعات" (`doseFormHtml8`): the
 * concentration used by the calculator and up to 20 regimens per animal.
 * Everything is optional to save (a draft); a regimen reaches the calculator
 * only when complete and reviewed — the shared `validateDoseRule` shows why
 * not, exactly as the server decides it.
 */
export function DoseProfileEditor({
  value,
  onChange,
  itemType,
  activeIngredient,
}: {
  value: DoseDraft;
  onChange: (next: DoseDraft) => void;
  itemType: string;
  activeIngredient: string;
}) {
  const { t } = useTranslation('orgTools');
  const field = useFieldStyle('green');
  const fieldProps = { fieldStyle: field.fieldStyle, labelColor: field.labelColor };
  const profile: DoseProfile = {
    itemType,
    activeIngredient: activeIngredient.trim() || null,
    concentration: value.concentration.trim() || null,
    concUnit: value.concUnit,
  };
  const setRule = (i: number, patch: Partial<DoseRule>) =>
    onChange({ ...value, rules: value.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  return (
    <View style={{ rowGap: 12 }} testID="dose-profile">
      <View style={styles.band}>
        <Text weight="bold" style={{ color: DOSE.subhead, fontSize: 14 }}>
          {t('doseForm.band')}
        </Text>
      </View>
      <Row gap="sm">
        <View style={{ flex: 1 }}>
          <Input
            label={t('doseForm.concValue')}
            value={value.concentration}
            onChangeText={(v) => onChange({ ...value, concentration: v })}
            keyboardType="decimal-pad"
            error={doseConcInvalid(value) ? t('doseForm.badConc') : undefined}
            testID="dose-conc"
            {...fieldProps}
          />
        </View>
      </Row>
      <ChipGroup
        label={t('doseForm.concUnit')}
        options={DOSE_CONC_UNITS.map((u) => ({ value: u, label: t(`concUnits.${u}`) }))}
        value={value.concUnit ?? ''}
        onPick={(u) =>
          onChange({ ...value, concUnit: value.concUnit === u ? null : (u as DoseConcUnit) })
        }
        labelColor={field.labelColor}
      />
      <DoseTip text={t('doseForm.tip')} />
      <Text weight="bold" style={{ color: DOSE.subhead, fontSize: 13 }}>
        {t('doseForm.rulesHead')}
      </Text>
      {value.rules.map((rule, i) => {
        const issue = validateDoseRule(rule, profile);
        const usable =
          doseRuleUsable(rule, profile, 'INDIVIDUAL') || doseRuleUsable(rule, profile, 'GROUP');
        return (
          <View key={i} style={styles.rule} testID={`dose-rule-${i}`}>
            <Row gap="sm" style={{ alignItems: 'center' }}>
              <View style={styles.ruleStep}>
                <Text weight="bold" style={{ color: DOSE.ruleStepInk, fontSize: 12 }}>
                  {String(i + 1)}
                </Text>
              </View>
              <Text weight="bold" style={{ color: DOSE.ruleHead, fontSize: 13, flex: 1 }}>
                {t('doseForm.rule', { n: i + 1 })}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('doseForm.removeRule')}
                onPress={() => onChange({ ...value, rules: value.rules.filter((_, j) => j !== i) })}
                style={styles.delete}
                testID={`dose-rule-remove-${i}`}
              >
                <Text weight="bold" style={{ color: DOSE.deleteInk, fontSize: 14 }}>
                  ×
                </Text>
              </Pressable>
            </Row>
            <ChipGroup
              label={t('doseForm.species')}
              options={DOSE_SPECIES.map((s) => ({ value: s, label: t(`species.${s}`) }))}
              value={rule.species}
              onPick={(v) => setRule(i, { species: v as DoseRule['species'] })}
              labelColor={field.labelColor}
            />
            <ChipGroup
              label={t('doseForm.route')}
              options={DOSE_ROUTES.map((r) => ({ value: r, label: t(`routes.${r}`) }))}
              value={rule.route}
              onPick={(v) => setRule(i, { route: v as DoseRule['route'] })}
              labelColor={field.labelColor}
            />
            <Input
              label={t('doseForm.indication')}
              value={rule.indication}
              onChangeText={(v) => setRule(i, { indication: v })}
              placeholder={t('doseForm.indicationPh')}
              maxLength={160}
              {...fieldProps}
            />
            <Input
              label={t('doseForm.dose')}
              value={rule.dose}
              onChangeText={(v) => setRule(i, { dose: v })}
              placeholder={t('doseForm.dosePh')}
              keyboardType="decimal-pad"
              maxLength={20}
              testID={`dose-rule-dose-${i}`}
              {...fieldProps}
            />
            <ChipGroup
              label={t('doseForm.unit')}
              options={DOSE_UNITS.map((u) => ({ value: u, label: t(`units.${u}`) }))}
              value={rule.unit}
              onPick={(v) => setRule(i, { unit: v as DoseRule['unit'] })}
              labelColor={field.labelColor}
            />
            <ChipGroup
              label={t('doseForm.basis')}
              options={DOSE_BASES.map((b) => ({ value: b, label: t(`basis.${b}`) }))}
              value={rule.basis}
              onPick={(v) => setRule(i, { basis: v as DoseRule['basis'] })}
              labelColor={field.labelColor}
            />
            <Row gap="sm">
              <View style={{ flex: 1 }}>
                <Input
                  label={t('doseForm.frequency')}
                  value={rule.frequency}
                  onChangeText={(v) => setRule(i, { frequency: v })}
                  placeholder={t('doseForm.frequencyPh')}
                  keyboardType="number-pad"
                  maxLength={4}
                  {...fieldProps}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label={t('doseForm.days')}
                  value={rule.days}
                  onChangeText={(v) => setRule(i, { days: v })}
                  placeholder={t('doseForm.daysPh')}
                  keyboardType="decimal-pad"
                  maxLength={6}
                  {...fieldProps}
                />
              </View>
            </Row>
            {/* Required for the calculator — kept outside the collapsed details. */}
            <Input
              label={t('doseForm.source')}
              value={rule.source}
              onChangeText={(v) => setRule(i, { source: v })}
              placeholder={t('doseForm.sourcePh')}
              maxLength={300}
              testID={`dose-rule-source-${i}`}
              {...fieldProps}
            />
            <RuleDetails title={t('doseForm.details')}>
              <Input
                label={t('doseForm.warnings')}
                value={rule.warnings}
                onChangeText={(v) => setRule(i, { warnings: v })}
                placeholder={t('doseForm.warningsPh')}
                multiline
                maxLength={1000}
                {...fieldProps}
              />
              {(['withdrawMeat', 'withdrawMilk', 'withdrawEgg'] as const).map((k) => (
                <Input
                  key={k}
                  label={t(
                    k === 'withdrawMeat'
                      ? 'doseForm.meat'
                      : k === 'withdrawMilk'
                        ? 'doseForm.milk'
                        : 'doseForm.egg',
                  )}
                  value={rule[k]}
                  onChangeText={(v) => setRule(i, { [k]: v })}
                  placeholder={t('doseForm.leafletPh')}
                  maxLength={80}
                  {...fieldProps}
                />
              ))}
            </RuleDetails>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rule.reviewed }}
              onPress={() => setRule(i, { reviewed: !rule.reviewed })}
              style={styles.review}
              testID={`dose-rule-reviewed-${i}`}
            >
              <View
                style={[
                  styles.box,
                  rule.reviewed ? { backgroundColor: DOSE.green, borderColor: DOSE.green } : null,
                ]}
              >
                {rule.reviewed ? (
                  <Text weight="bold" style={{ color: '#fff', fontSize: 11 }}>
                    ✓
                  </Text>
                ) : null}
              </View>
              <Text weight="bold" style={{ color: DOSE.reviewInk, fontSize: 11, flex: 1 }}>
                {t('doseForm.reviewed')}
              </Text>
            </Pressable>
            {usable ? (
              <Text
                weight="bold"
                style={{ color: DOSE.green, fontSize: 11 }}
                testID={`dose-rule-usable-${i}`}
              >
                {`✓ ${t('doseForm.usable')}`}
              </Text>
            ) : issue || !rule.reviewed ? (
              // Names what is missing (fields / the review tick), not just "incomplete".
              <DoseTip
                text={doseRuleProblem(rule, profile) ?? t('issues.INCOMPLETE')}
                testID={`dose-rule-issue-${i}`}
              />
            ) : null}
          </View>
        );
      })}
      {value.rules.length < MAX_DOSE_RULES ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange({ ...value, rules: [...value.rules, blankDoseRule()] })}
          style={styles.add}
          testID="dose-rule-add"
        >
          <Text weight="bold" style={{ color: DOSE.addInk, fontSize: 12 }}>
            {`+ ${t('doseForm.addRule')}`}
          </Text>
        </Pressable>
      ) : (
        <DoseTip text={t('doseForm.tooMany')} />
      )}
      <Text style={{ color: DOSE.foot, fontSize: 11, textAlign: 'center' }}>
        {t('doseForm.foot')}
      </Text>
    </View>
  );
}

function ChipGroup({
  label,
  options,
  value,
  onPick,
  labelColor,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onPick: (v: string) => void;
  labelColor: string;
}) {
  return (
    <View style={{ rowGap: 6 }}>
      <Text weight="bold" style={{ color: labelColor, fontSize: 12 }}>
        {label}
      </Text>
      <Row gap="xs" style={{ flexWrap: 'wrap', rowGap: 6 }}>
        {options.map((o) => (
          <FilterChip
            key={o.value}
            tone="green"
            label={o.label}
            selected={value === o.value}
            onPress={() => onPick(o.value)}
          />
        ))}
      </Row>
    </View>
  );
}

function RuleDetails({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.details}>
      <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)}>
        <Text weight="bold" style={{ color: DOSE.detailsInk, fontSize: 12 }}>
          {`${open ? '▾' : '▸'} ${title}`}
        </Text>
      </Pressable>
      {open ? <View style={{ rowGap: 10 }}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    backgroundColor: DOSE.productBg,
    borderWidth: 1,
    borderColor: DOSE.productBorder,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  rule: {
    borderWidth: 1,
    borderColor: DOSE.ruleBorder,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    rowGap: 10,
  },
  ruleStep: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: DOSE.ruleStepBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: DOSE.deleteBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: {
    borderWidth: 1,
    borderColor: DOSE.detailsBorder,
    backgroundColor: DOSE.detailsBg,
    borderRadius: 11,
    padding: 10,
    rowGap: 10,
  },
  review: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    backgroundColor: DOSE.reviewBg,
    borderRadius: 10,
    padding: 10,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: DOSE.reviewInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: DOSE.addBorder,
    backgroundColor: DOSE.addBg,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
});

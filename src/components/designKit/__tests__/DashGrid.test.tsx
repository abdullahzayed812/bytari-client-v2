import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderWithProviders } from '@/test-utils/render';

import { DashGrid, DashStat } from '../dashboard';

const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 200, x: 0, y: 0 } } });

function statWidth(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style).width;
}

function Grid({ count }: { count: number }) {
  return (
    <DashGrid testID="grid">
      <>
        {Array.from({ length: count }, (_, i) => (
          <DashStat
            key={i}
            testID={`stat-${i}`}
            tone="green"
            icon="add"
            value={i}
            label={`s${i}`}
          />
        ))}
      </>
    </DashGrid>
  );
}

describe('DashGrid', () => {
  it('lays tiles out in three columns on a phone', () => {
    renderWithProviders(<Grid count={6} />);
    fireEvent(screen.getByTestId('grid'), 'layout', layout(288));
    // (288 - 2 gaps × 10) / 3
    expect(statWidth('stat-0')).toBe(89);
  });

  it('puts six fragment-wrapped tiles on one row in a desktop column', () => {
    renderWithProviders(<Grid count={6} />);
    fireEvent(screen.getByTestId('grid'), 'layout', layout(1160));
    // (1160 - 5 gaps × 10) / 6
    expect(statWidth('stat-0')).toBe(185);
  });

  it('does not spread a short grid over more columns than tiles', () => {
    renderWithProviders(<Grid count={4} />);
    fireEvent(screen.getByTestId('grid'), 'layout', layout(1160));
    // 4 columns, not 6: (1160 - 3 × 10) / 4
    expect(statWidth('stat-0')).toBe(282);
  });
});

import { Text, useWindowDimensions } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ContentColumn, useContentWidth } from '../responsive';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const windowSize = useWindowDimensions as jest.Mock;

function Probe() {
  return <Text testID="w">{String(useContentWidth())}</Text>;
}

describe('useContentWidth', () => {
  it('is the window width outside any column (phones, unframed screens)', () => {
    windowSize.mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
    render(<Probe />);
    expect(screen.getByTestId('w')).toHaveTextContent('390');
  });

  it('inside a column: window clamped to the cap until measured, then the measured width', () => {
    windowSize.mockReturnValue({ width: 1440, height: 900, scale: 1, fontScale: 1 });
    render(
      <ContentColumn cap={1200} style={{}}>
        <Probe />
      </ContentColumn>,
    );
    expect(screen.getByTestId('w')).toHaveTextContent('1200');
    fireEvent(screen.getByTestId('w').parent!.parent!, 'layout', {
      nativeEvent: { layout: { width: 1160, height: 800, x: 0, y: 0 } },
    });
    expect(screen.getByTestId('w')).toHaveTextContent('1160');
  });

  it('a phone narrower than the cap keeps its full window width', () => {
    windowSize.mockReturnValue({ width: 320, height: 568, scale: 1, fontScale: 1 });
    render(
      <ContentColumn cap={760} style={{}}>
        <Probe />
      </ContentColumn>,
    );
    expect(screen.getByTestId('w')).toHaveTextContent('320');
  });
});

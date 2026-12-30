import { Linking } from 'react-native';

import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { ScannerCamera } from '../ScannerCamera';

const mockRequest = jest.fn();
let mockPermission: { granted: boolean; canAskAgain: boolean; status: string } | null = null;
let mockLastCamera: { onBarcodeScanned?: (e: { data: string }) => void } | null = null;
jest.mock('expo-camera', () => ({
  CameraView: (props: { onBarcodeScanned?: (e: { data: string }) => void }) => {
    mockLastCamera = props;
    return null;
  },
  useCameraPermissions: () => [mockPermission, mockRequest],
}));

const labels = { checking: 'checking', needed: 'needed', grant: 'grant', hint: 'hint' };

describe('ScannerCamera (native)', () => {
  beforeEach(() => {
    mockRequest.mockReset();
    mockLastCamera = null;
  });

  it('asks, and explains a refusal instead of showing the same button again', async () => {
    mockPermission = { granted: false, canAskAgain: true, status: 'undetermined' };
    mockRequest.mockResolvedValue({ granted: false, canAskAgain: true, status: 'denied' });
    renderWithProviders(
      <ScannerCamera active barcodeTypes={['qr']} onScanned={jest.fn()} labels={labels} />,
    );
    expect(screen.getByText('needed')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('scanner-grant'));
    await waitFor(() =>
      expect(screen.getByTestId('scanner-permission-text')).toHaveTextContent(/إعدادات الجهاز/),
    );
    expect(screen.getByText('إعادة المحاولة')).toBeOnTheScreen();
  });

  it('a permanently refused camera points to the Settings app', () => {
    mockPermission = { granted: false, canAskAgain: false, status: 'denied' };
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
    renderWithProviders(
      <ScannerCamera active barcodeTypes={['qr']} onScanned={jest.fn()} labels={labels} />,
    );
    fireEvent.press(screen.getByText('فتح الإعدادات'));
    expect(open).toHaveBeenCalled();
  });

  it('granted: hands back each decoded value, trimmed', () => {
    mockPermission = { granted: true, canAskAgain: true, status: 'granted' };
    const onScanned = jest.fn();
    renderWithProviders(
      <ScannerCamera active barcodeTypes={['ean13', 'qr']} onScanned={onScanned} labels={labels} />,
    );
    expect(screen.getByText('hint')).toBeOnTheScreen();
    mockLastCamera?.onBarcodeScanned?.({ data: ' 6291234567890 ' });
    mockLastCamera?.onBarcodeScanned?.({ data: '   ' });
    expect(onScanned).toHaveBeenCalledTimes(1);
    expect(onScanned).toHaveBeenCalledWith('6291234567890');
  });
});

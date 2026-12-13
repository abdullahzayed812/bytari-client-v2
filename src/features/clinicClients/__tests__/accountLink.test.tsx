import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { AccountLinkFinder } from '../components/AccountLinkFinder';
import { parseUserCode, parseUserQrPayload, userQrPayload } from '../userQr';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

describe('user account QR / ID', () => {
  it('round-trips the QR payload and accepts the typed forms the server accepts', () => {
    expect(userQrPayload('7KQ2M9X')).toBe('bytari-user:7KQ2M9X');
    expect(parseUserQrPayload('bytari-user:7kq2m9x')).toBe('7KQ2M9X');
    expect(parseUserCode('ID: 7KQ-2M9X')).toBe('7KQ2M9X');
    expect(parseUserCode('7kq2m9x')).toBe('7KQ2M9X');
  });
  it('rejects other QR kinds and impossible codes', () => {
    expect(parseUserQrPayload('bytari-field:7KQ2M9X')).toBeNull();
    expect(parseUserQrPayload('7KQ2M9X')).toBeNull(); // a bare code is not the account QR
    expect(parseUserCode('7KQ2M91')).toBeNull(); // "1" is not in the alphabet
    expect(parseUserCode('ABC')).toBeNull();
  });
});

describe('AccountLinkFinder', () => {
  it('shows the match with its ID; sending needs a found, unlinked account', async () => {
    const lookup = jest.fn().mockResolvedValue({
      account: { id: 'u1', name: 'محمد أحمد', publicCode: '7KQ2M9X' },
      existing: null,
    });
    const onSend = jest.fn();
    renderWithProviders(
      <AccountLinkFinder visible lookup={lookup} sending={false} onSend={onSend} />,
    );
    fireEvent.press(screen.getByTestId('link-search'));
    expect(screen.getByText('أدخل ID المستخدم أولاً')).toBeOnTheScreen();
    expect(lookup).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('link-query'), '7kq2m9x');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByTestId('account-match')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledWith('7kq2m9x');
    expect(screen.getByText('ID: 7KQ2M9X')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('link-send'));
    expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }));
  });

  it('an account already linked to another file cannot be requested again', async () => {
    const lookup = jest.fn().mockResolvedValue({
      account: { id: 'u1', name: 'محمد أحمد', publicCode: '7KQ2M9X' },
      existing: { id: 'other', linkStatus: 'LINKED' },
    });
    renderWithProviders(
      <AccountLinkFinder
        visible
        clientId="mine"
        lookup={lookup}
        sending={false}
        onSend={jest.fn()}
      />,
    );
    fireEvent.changeText(screen.getByTestId('link-query'), 'a@b.c');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() =>
      expect(
        screen.getByText('هذا الحساب مرتبط بملف آخر بالفعل أو بانتظار موافقته'),
      ).toBeOnTheScreen(),
    );
    expect(screen.queryByTestId('link-send')).toBeNull();
  });
});

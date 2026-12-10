import { createExitConfirmation, EXIT_CONFIRM_WINDOW_MS } from '../exitConfirmation';

function setup(canGoBack = false) {
  let now = 1_000;
  const state = { canGoBack };
  const notify = jest.fn();
  const exit = jest.fn();
  const c = createExitConfirmation({
    canGoBack: () => state.canGoBack,
    notify,
    exit,
    now: () => now,
  });
  return {
    c,
    notify,
    exit,
    state,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('createExitConfirmation (Android root Back policy)', () => {
  it('never consumes Back while any navigator can go back (React Navigation pops it)', () => {
    const { c, notify, exit } = setup(true);
    expect(c.onBackPress()).toBe(false);
    expect(c.onBackPress()).toBe(false);
    expect(notify).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });

  it('first press at the root shows the hint and stays in the app', () => {
    const { c, notify, exit } = setup();
    expect(c.onBackPress()).toBe(true);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(exit).not.toHaveBeenCalled();
  });

  it('a second press inside the window exits', () => {
    const { c, exit, advance } = setup();
    c.onBackPress();
    advance(EXIT_CONFIRM_WINDOW_MS - 1);
    expect(c.onBackPress()).toBe(true);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it('after the window expires the next press shows the hint again', () => {
    const { c, notify, exit, advance } = setup();
    c.onBackPress();
    advance(EXIT_CONFIRM_WINDOW_MS + 1);
    c.onBackPress();
    expect(exit).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('navigating to another screen resets a pending first press', () => {
    const { c, notify, exit, advance } = setup();
    c.onBackPress();
    c.reset(); // navigation state changed
    advance(100);
    c.onBackPress();
    expect(exit).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('a back navigation between the two presses also cancels the pending exit', () => {
    const { c, exit, state, advance } = setup();
    c.onBackPress(); // at root → hint
    state.canGoBack = true; // user opened a screen
    expect(c.onBackPress()).toBe(false); // popped by navigation
    state.canGoBack = false;
    advance(100);
    c.onBackPress();
    expect(exit).not.toHaveBeenCalled();
  });
});

import { CONTENT_MAX_WIDTH, contentFrame, fitColumns } from '../responsive';

describe('fitColumns', () => {
  const opts = { minCell: 150, gap: 10, min: 3, max: 6 };

  it('keeps the phone minimum before the container is measured', () => {
    expect(fitColumns(0, opts)).toBe(3);
  });

  it('never drops below the minimum on narrow phones', () => {
    expect(fitColumns(288, opts)).toBe(3); // 320px phone minus padding
    expect(fitColumns(398, opts)).toBe(3); // 430px phone
  });

  it('adds columns as the container widens, capped at max', () => {
    expect(fitColumns(736, opts)).toBe(4); // 768px tablet portrait
    expect(fitColumns(984, opts)).toBe(6); // 1024px tablet landscape
    expect(fitColumns(1160, opts)).toBe(6); // the 1200px dashboard column
  });
});

describe('contentFrame', () => {
  it('centres a full-width column capped per kind', () => {
    expect(contentFrame()).toEqual({
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH.dashboard,
      alignSelf: 'center',
    });
    expect(contentFrame('form').maxWidth).toBe(CONTENT_MAX_WIDTH.form);
  });
});

import { inviteUrl, shareLink } from './share';

describe('shareLink', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the share sheet when the device has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText: vi.fn() } });

    expect(await shareLink('https://x/join/abc', 'Join Trip')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ url: 'https://x/join/abc', title: 'Join Trip' });
  });

  it('copies the link otherwise', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    expect(await shareLink('https://x/join/abc', 'Join Trip')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://x/join/abc');
  });

  it('treats closing the share sheet as nothing happened', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new DOMException('', 'AbortError')), clipboard: { writeText: vi.fn() } });

    expect(await shareLink('https://x/join/abc', 'Join Trip')).toBe('cancelled');
  });
});

describe('inviteUrl', () => {
  it('builds an absolute link, with the placeholder hint when given', () => {
    expect(inviteUrl('abc')).toBe(`${window.location.origin}/join/abc`);
    expect(inviteUrl('abc', 'p1')).toBe(`${window.location.origin}/join/abc?as=p1`);
  });
});

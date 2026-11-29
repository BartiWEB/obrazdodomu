import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, signLinkToken, verifyLinkToken } from '../common/crypto';
import { SAMPLE_SPEC } from '../admin/sample-spec';
import { specToPlainText } from './production-spec';
import { renderPrintOrderEmail } from './templates/print-order-email';

const SECRET = 'x'.repeat(40);

describe('podpisane linki dla drukarni', () => {
  it('akceptuje poprawny token i odrzuca zmodyfikowany, wygasły lub z innym zakresem', () => {
    const exp = Math.floor(Date.now() / 1000) + 60;
    const token = signLinkToken({ sub: 'job1', scope: 'print-job', exp }, SECRET);
    expect(verifyLinkToken(token, SECRET, 'print-job')?.sub).toBe('job1');
    expect(verifyLinkToken(token, SECRET, 'other-scope')).toBeNull();
    expect(verifyLinkToken(token, 'y'.repeat(40), 'print-job')).toBeNull();
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'job2', scope: 'print-job', exp })).toString('base64url');
    expect(verifyLinkToken(`${forged}.${sig}`, SECRET, 'print-job')).toBeNull();
    expect(body).toBeTruthy();
    const expired = signLinkToken({ sub: 'job1', scope: 'print-job', exp: 1 }, SECRET);
    expect(verifyLinkToken(expired, SECRET, 'print-job')).toBeNull();
  });
});

describe('szyfrowanie sekretów', () => {
  it('szyfruje i odszyfrowuje, wykrywa manipulację', () => {
    const key = Buffer.alloc(32, 7).toString('base64');
    const enc = encryptSecret('webhook-secret-123', key);
    expect(enc).not.toContain('webhook-secret');
    expect(decryptSecret(enc, key)).toBe('webhook-secret-123');
    const parts = enc.split('.');
    const tampered = [parts[0], parts[1], Buffer.from('zzz').toString('base64url')].join('.');
    expect(() => decryptSecret(tampered, key)).toThrow();
  });
});

describe('mail do drukarni', () => {
  const base = {
    partnerName: 'Drukarnia Testowa',
    portalUrl: 'https://obrazdodomu.pl/drukarnia/zlecenie/x?token=abc',
    downloadUrl: 'https://cdn.example.com/x.zip?sig=1',
    downloadExpiresAt: new Date('2026-12-06T12:00:00Z'),
    supportEmail: 'admin@obrazdodomu.pl',
  };

  it('zawiera kluczowe dane zlecenia w HTML i tekście', () => {
    const mail = renderPrintOrderEmail({ ...base, spec: SAMPLE_SPEC });
    expect(mail.subject).toContain('ODD-2026-000123');
    expect(mail.subject).toContain('70×50 cm');
    for (const s of ['Pobierz paczkę ZIP', 'Dąb naturalny', 'Rzeszów', '9213 × 6850 px', 'lustrzane boki']) {
      expect(mail.html).toContain(s);
    }
    expect(mail.text).toContain(base.downloadUrl);
    expect(mail.text).toContain(base.portalUrl);
  });

  it('escapuje dane klienta (ochrona przed wstrzyknięciem HTML)', () => {
    const spec = {
      ...SAMPLE_SPEC,
      customerNotes: '<script>alert(1)</script><a href="https://evil">klik</a>',
      shipping: { ...SAMPLE_SPEC.shipping, recipient: { ...SAMPLE_SPEC.shipping.recipient, fullName: '<img src=x onerror=alert(1)>' } },
    };
    const mail = renderPrintOrderEmail({ ...base, spec });
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<img src=x');
    expect(mail.html).not.toContain('href="https://evil"');
    expect(mail.html).toContain('&lt;script&gt;');
  });

  it('generuje czytelny plik ZLECENIE.txt', () => {
    const txt = specToPlainText(SAMPLE_SPEC);
    expect(txt).toContain('Ilość:          1 szt.');
    expect(txt).toContain('Kurier DPD');
  });
});

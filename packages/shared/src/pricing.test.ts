import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICE_TABLE, PricingError, quotePrint } from './pricing';
import { splitCommission } from './money';
import { assessResolution, productionCanvas } from './print-specs';
import { slugify } from './slug';

describe('quotePrint', () => {
  it('wycenia płótno bez dodatków', () => {
    const q = quotePrint(DEFAULT_PRICE_TABLE, {
      productType: 'CANVAS',
      formatCode: '50x70',
      orientation: 'PORTRAIT',
      finish: 'GALLERY_WRAP',
    });
    expect(q.unitPrice).toBe(24900);
    expect(q.total).toBe(24900);
    expect(q.dimensions.artwork).toEqual({ widthCm: 50, heightCm: 70 });
  });

  it('dolicza zadrukowane boki (+10%) i ramę po obwodzie, mnoży przez ilość', () => {
    const q = quotePrint(DEFAULT_PRICE_TABLE, {
      productType: 'CANVAS',
      formatCode: '50x70',
      orientation: 'LANDSCAPE',
      finish: 'PRINTED_SIDES',
      frame: 'OAK_NATURAL',
      quantity: 2,
    });
    // baza 249,00 + 10% = 24,90 + rama 2.4 m * 59,00 = 141,60
    expect(q.lines.map((l) => l.amount)).toEqual([24900, 2490, 14160]);
    expect(q.unitPrice).toBe(41550);
    expect(q.total).toBe(83100);
    expect(q.dimensions.artwork).toEqual({ widthCm: 70, heightCm: 50 });
    expect(q.dimensions.outer).toEqual({ widthCm: 75, heightCm: 55 });
    expect(q.lines[0]?.label).toBe('Obraz na płótnie 70×50 cm');
  });

  it('wycenia passe-partout na powiększonym obwodzie', () => {
    const q = quotePrint(DEFAULT_PRICE_TABLE, {
      productType: 'POSTER',
      formatCode: '30x40',
      orientation: 'PORTRAIT',
      frame: 'BLACK_MATTE',
      passePartout: true,
    });
    // zewnętrzny wymiar z PP: 40x50 -> obwód 1.8 m
    expect(q.lines.find((l) => l.code === 'PASSE_PARTOUT')?.amount).toBe(Math.round(1.8 * 1900));
    expect(q.lines.find((l) => l.code === 'FRAME')?.amount).toBe(Math.round(1.8 * 4900));
    expect(q.dimensions.outer).toEqual({ widthCm: 45, heightCm: 55 });
  });

  it('odrzuca niedozwolone kombinacje', () => {
    const cases: Array<[Parameters<typeof quotePrint>[1], PricingError['code']]> = [
      [{ productType: 'POSTER', formatCode: '100x140', orientation: 'PORTRAIT' }, 'FORMAT_UNAVAILABLE'],
      [{ productType: 'CANVAS', formatCode: '50x70', orientation: 'PORTRAIT' }, 'FINISH_REQUIRED'],
      [{ productType: 'POSTER', formatCode: '50x70', orientation: 'PORTRAIT', finish: 'GALLERY_WRAP' }, 'FINISH_NOT_APPLICABLE'],
      [{ productType: 'POSTER', formatCode: '50x70', orientation: 'PORTRAIT', passePartout: true }, 'PASSE_PARTOUT_NOT_ALLOWED'],
      [{ productType: 'POSTER', formatCode: '60x60', orientation: 'PORTRAIT' }, 'ORIENTATION_INVALID'],
      [{ productType: 'POSTER', formatCode: '20x30', orientation: 'PORTRAIT' }, 'FORMAT_NOT_FOUND'],
    ];
    for (const [cfg, code] of cases) {
      expect(() => quotePrint(DEFAULT_PRICE_TABLE, cfg)).toThrowError(
        expect.objectContaining({ code }) as unknown as Error,
      );
    }
  });

  it('odrzuca nieznane pola (strict) i ilość poza zakresem', () => {
    expect(() =>
      quotePrint(DEFAULT_PRICE_TABLE, {
        productType: 'POSTER',
        formatCode: '50x70',
        orientation: 'PORTRAIT',
        quantity: 999,
      }),
    ).toThrow();
    expect(() =>
      quotePrint(DEFAULT_PRICE_TABLE, {
        productType: 'POSTER',
        formatCode: '50x70',
        orientation: 'PORTRAIT',
        // @ts-expect-error — pole spoza schematu
        price: 1,
      }),
    ).toThrow();
  });
});

describe('splitCommission', () => {
  it('dzieli 80/20 i suma się zgadza', () => {
    expect(splitCommission(150000, 2000)).toEqual({ gross: 150000, platformFee: 30000, artistNet: 120000 });
    const odd = splitCommission(12345, 2000);
    expect(odd.platformFee + odd.artistNet).toBe(12345);
    expect(odd.platformFee).toBe(2469);
  });
  it('waliduje wejście', () => {
    expect(() => splitCommission(-1, 2000)).toThrow();
    expect(() => splitCommission(100, 10001)).toThrow();
  });
});

describe('print specs', () => {
  it('liczy wymiary pliku produkcyjnego z naddatkiem na krosno', () => {
    const c = productionCanvas('CANVAS', 50, 70);
    expect(c.widthCm).toBe(58);
    expect(c.widthPx).toBe(6850);
  });
  it('ocenia rozdzielczość obrazu z AI dla dużego płótna', () => {
    const a = assessResolution('CANVAS', 1024, 1434, 100, 140);
    expect(a.printable).toBe(false);
    expect(a.grade).toBe('LOW');
    const b = assessResolution('CANVAS', 4096, 5734, 100, 140);
    expect(b.printable).toBe(true);
  });
});

describe('polskie komunikaty walidacji', () => {
  it('zwraca polski komunikat dla brakującego pola', async () => {
    const { RegisterSchema } = await import('./schemas');
    await import('./zod-pl');
    const r = RegisterSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.find((i) => i.path[0] === 'email')?.message).toBe('To pole jest wymagane');
  });
});

describe('slugify', () => {
  it('transliteruje polskie znaki', () => {
    expect(slugify('Złoty Zachód Słońca nad Bieszczadami!')).toBe('zloty-zachod-slonca-nad-bieszczadami');
  });
});

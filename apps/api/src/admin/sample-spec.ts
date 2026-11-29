import type { ProductionSpec } from '../print-routing/production-spec';

/** Przykładowe zlecenie — podgląd maila w panelu admina i testy. */
export const SAMPLE_SPEC: ProductionSpec = {
  version: 1,
  jobId: 'cm4przykladowezlecenie01',
  orderNumber: 'ODD-2026-000123',
  orderedAt: '2026-11-29T16:40:00.000Z',
  item: {
    title: 'Złoty zachód nad Bieszczadami — Obraz na płótnie 50×70 cm',
    productType: 'CANVAS',
    formatCode: '50x70',
    orientation: 'LANDSCAPE',
    widthCm: 70,
    heightCm: 50,
    finish: 'GALLERY_WRAP',
    frame: 'OAK_NATURAL',
    passePartout: false,
    quantity: 1,
  },
  file: { name: 'ODD-2026-000123_ie01_CANVAS_70x50.jpg', widthPx: 9213, heightPx: 6850, dpi: 300, bleedCm: 4, colorSpace: 'sRGB', format: 'JPEG' },
  shipping: {
    method: 'DPD',
    lockerCode: null,
    recipient: {
      fullName: 'Anna Kowalska',
      street: 'ul. Przykładowa 12/4',
      postalCode: '35-001',
      city: 'Rzeszów',
      country: 'PL',
      phone: '+48600100200',
      email: 'anna.kowalska@example.com',
    },
  },
  customerNotes: 'Prezent — proszę nie wkładać faktury do paczki.',
};

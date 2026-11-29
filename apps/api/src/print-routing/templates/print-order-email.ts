import { esc } from '../../common/html';
import {
  ORIENTATION_LABELS,
  PRODUCT_TYPE_LABELS,
  finishLabel,
  frameLabel,
  shippingLabel,
  specToPlainText,
  type ProductionSpec,
} from '../production-spec';

export interface PrintOrderEmailInput {
  partnerName: string;
  spec: ProductionSpec;
  /** Panel zlecenia: podgląd, pobranie paczki, zmiana statusu, numer przesyłki. */
  portalUrl: string;
  /** Bezpośredni link do paczki ZIP (podpisany, wygasa). */
  downloadUrl: string;
  downloadExpiresAt: Date;
  supportEmail: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const C = {
  bg: '#FAF9F6',
  card: '#FFFFFF',
  ink: '#111111',
  muted: '#6B6760',
  line: '#E7E3DA',
  brass: '#A8875A',
};

function row(label: string, value: string, strong = false): string {
  return `<tr>
    <td style="padding:10px 0;border-bottom:1px solid ${C.line};color:${C.muted};font-size:13px;width:42%;vertical-align:top;">${esc(label)}</td>
    <td style="padding:10px 0;border-bottom:1px solid ${C.line};color:${C.ink};font-size:14px;vertical-align:top;${strong ? 'font-weight:600;' : ''}">${value}</td>
  </tr>`;
}

function button(href: string, label: string, primary: boolean): string {
  const bg = primary ? C.ink : C.card;
  const fg = primary ? '#FFFFFF' : C.ink;
  return `<a href="${esc(href)}" style="display:inline-block;padding:14px 26px;margin:0 8px 10px 0;background:${bg};color:${fg};border:1px solid ${C.ink};text-decoration:none;font-size:14px;letter-spacing:0.04em;">${esc(label)}</a>`;
}

/**
 * Mail ze zleceniem do drukarni partnerskiej.
 * Pliki produkcyjne mają po kilkaset MB, więc NIE dołączamy ich jako załącznik —
 * drukarnia pobiera paczkę ZIP z podpisanego linku lub z panelu zlecenia.
 */
export function renderPrintOrderEmail(input: PrintOrderEmailInput): RenderedEmail {
  const { spec } = input;
  const it = spec.item;
  const r = spec.shipping.recipient;
  const expires = input.downloadExpiresAt.toLocaleString('pl-PL', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Warsaw' });

  const subject = `Nowe zlecenie druku ${spec.orderNumber} — ${PRODUCT_TYPE_LABELS[it.productType]} ${it.widthCm}×${it.heightCm} cm × ${it.quantity}`;

  const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${C.ink};">
  <div style="display:none;max-height:0;overflow:hidden;">Zlecenie ${esc(spec.orderNumber)}: ${esc(it.quantity)} szt., ${esc(it.widthCm)}×${esc(it.heightCm)} cm. Pobierz paczkę produkcyjną.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};">
    <tr><td align="center" style="padding:40px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <tr><td style="padding:0 0 28px 0;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.02em;color:${C.ink};">ObrazDoDomu<span style="color:${C.brass};">.pl</span></div>
          <div style="width:40px;height:1px;background:${C.brass};margin-top:12px;"></div>
        </td></tr>

        <tr><td style="background:${C.card};border:1px solid ${C.line};padding:36px 36px 28px 36px;">
          <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.brass};margin-bottom:10px;">Zlecenie produkcyjne</div>
          <h1 style="margin:0 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:28px;line-height:1.25;">${esc(spec.orderNumber)}</h1>
          <p style="margin:0 0 26px 0;color:${C.muted};font-size:14px;line-height:1.6;">
            Dzień dobry, ${esc(input.partnerName)}.<br>
            Przesyłamy nowe zlecenie do realizacji. Paczka zawiera plik print-ready (${esc(spec.file.dpi)} DPI, ze spadem) oraz pełną specyfikację.
          </p>

          <div style="margin:0 0 30px 0;">
            ${button(input.downloadUrl, 'Pobierz paczkę ZIP', true)}
            ${button(input.portalUrl, 'Otwórz panel zlecenia', false)}
          </div>
          <p style="margin:-14px 0 28px 0;color:${C.muted};font-size:12px;">Link do pobrania ważny do ${esc(expires)}. Panel zlecenia generuje nowy link w dowolnym momencie.</p>

          <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};margin:0 0 4px 0;">Produkt</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
            ${row('Nazwa', esc(it.title))}
            ${row('Typ produktu', esc(PRODUCT_TYPE_LABELS[it.productType]), true)}
            ${row('Wymiar wydruku', `${esc(it.widthCm)} × ${esc(it.heightCm)} cm <span style="color:${C.muted};">(${esc(ORIENTATION_LABELS[it.orientation])})</span>`, true)}
            ${row('Wykończenie', esc(finishLabel(it.finish)))}
            ${row('Rama', esc(frameLabel(it.frame)))}
            ${row('Passe-partout', it.passePartout ? 'Tak — 5 cm' : 'Nie')}
            ${row('Ilość', `${esc(it.quantity)} szt.`, true)}
          </table>

          <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};margin:0 0 4px 0;">Plik produkcyjny</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
            ${row('Nazwa pliku', `<code style="font-size:13px;">${esc(spec.file.name)}</code>`)}
            ${row('Rozdzielczość', `${esc(spec.file.widthPx)} × ${esc(spec.file.heightPx)} px · ${esc(spec.file.dpi)} DPI`)}
            ${row('Spad / naddatek', `${esc(spec.file.bleedCm)} cm z każdej strony`)}
            ${row('Przestrzeń barw', esc(spec.file.colorSpace))}
          </table>

          <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};margin:0 0 4px 0;">Wysyłka bezpośrednio do klienta</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
            ${row('Metoda', `${esc(shippingLabel(spec.shipping.method))}${spec.shipping.lockerCode ? ` · paczkomat <strong>${esc(spec.shipping.lockerCode)}</strong>` : ''}`, true)}
            ${row('Odbiorca', `${esc(r.fullName)}${r.company ? `<br>${esc(r.company)}` : ''}<br>${esc(r.street)}<br>${esc(r.postalCode)} ${esc(r.city)}, ${esc(r.country)}`)}
            ${row('Telefon', esc(r.phone))}
            ${row('E-mail', esc(r.email))}
          </table>

          ${
            spec.customerNotes
              ? `<div style="margin-top:24px;padding:16px 18px;background:${C.bg};border-left:2px solid ${C.brass};font-size:14px;line-height:1.6;"><strong>Uwagi klienta:</strong><br>${esc(spec.customerNotes)}</div>`
              : ''
          }
        </td></tr>

        <tr><td style="padding:24px 36px;background:${C.card};border:1px solid ${C.line};border-top:none;">
          <div style="font-size:14px;font-weight:600;margin-bottom:8px;">Po nadaniu paczki</div>
          <p style="margin:0;color:${C.muted};font-size:13px;line-height:1.7;">
            W panelu zlecenia oznacz status <strong>„W druku”</strong>, a po nadaniu <strong>„Wysłano”</strong> i wpisz numer listu przewozowego —
            klient automatycznie otrzyma powiadomienie z linkiem do śledzenia.
          </p>
        </td></tr>

        <tr><td style="padding:24px 4px 0 4px;color:${C.muted};font-size:12px;line-height:1.6;">
          ID zlecenia: ${esc(spec.jobId)} · Data zamówienia: ${esc(new Date(spec.orderedAt).toLocaleString('pl-PL', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Warsaw' }))}<br>
          Pytania do zlecenia: <a href="mailto:${esc(input.supportEmail)}" style="color:${C.ink};">${esc(input.supportEmail)}</a><br>
          Wiadomość zawiera dane osobowe klienta przekazane wyłącznie w celu realizacji zamówienia — prosimy nie przekazywać jej dalej.
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `Dzień dobry, ${input.partnerName}.`,
    '',
    'Przesyłamy nowe zlecenie do realizacji.',
    '',
    `Pobierz paczkę ZIP (ważne do ${expires}):`,
    input.downloadUrl,
    '',
    'Panel zlecenia (status, numer przesyłki):',
    input.portalUrl,
    '',
    specToPlainText(spec),
    'Po nadaniu paczki oznacz w panelu status "Wysłano" i wpisz numer listu przewozowego.',
    `Kontakt: ${input.supportEmail}`,
  ].join('\n');

  return { subject, html, text };
}

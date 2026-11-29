import { z } from 'zod';

/**
 * Polskie komunikaty walidacji dla całego projektu (frontend i API).
 * Własne komunikaty w schematach (np. „Kod pocztowy w formacie 00-000”) mają pierwszeństwo.
 */
const plErrorMap: z.ZodErrorMap = (issue, ctx) => {
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === 'undefined' || issue.received === 'null') return { message: 'To pole jest wymagane' };
      return { message: 'Nieprawidłowa wartość' };
    case z.ZodIssueCode.invalid_literal:
      return { message: 'To pole jest wymagane' };
    case z.ZodIssueCode.too_small:
      if (issue.type === 'string') return { message: issue.minimum === 1 ? 'To pole jest wymagane' : `Wpisz co najmniej ${String(issue.minimum)} znaków` };
      if (issue.type === 'array') return { message: issue.minimum === 1 ? 'Dodaj co najmniej jedną pozycję' : `Minimum ${String(issue.minimum)} pozycje` };
      return { message: `Minimalna wartość to ${String(issue.minimum)}` };
    case z.ZodIssueCode.too_big:
      if (issue.type === 'string') return { message: `Maksymalnie ${String(issue.maximum)} znaków` };
      if (issue.type === 'array') return { message: `Maksymalnie ${String(issue.maximum)} pozycji` };
      return { message: `Maksymalna wartość to ${String(issue.maximum)}` };
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === 'email') return { message: 'Nieprawidłowy adres e-mail' };
      if (issue.validation === 'url') return { message: 'Nieprawidłowy adres URL' };
      return { message: 'Nieprawidłowy format' };
    case z.ZodIssueCode.invalid_enum_value:
      return { message: 'Wybierz jedną z dostępnych opcji' };
    case z.ZodIssueCode.unrecognized_keys:
      return { message: 'Nieznane pola w formularzu' };
    default:
      return { message: ctx.defaultError };
  }
};

z.setErrorMap(plErrorMap);

export { plErrorMap };

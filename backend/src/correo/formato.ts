/** Validación de formato de correo y corrección de dominios mal escritos. Módulo puro (backend y frontend). */

export type EstadoCorreo = 'valido' | 'invalido' | 'no_verificable';
export interface VerificacionCorreo { estado: EstadoCorreo; correo: string; motivo: string; sugerencia?: string }

const RE_CORREO = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

/** Dominios frecuentes y errores típicos de escritura. */
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.es': 'gmail.com',
  'hotmal.com': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'homail.com': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'outloo.com': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yahooo.com': 'yahoo.com',
};

/** Normaliza (recorta y pasa el dominio a minúsculas). */
export function normalizarCorreo(correo: string): string {
  const c = String(correo ?? '').trim();
  const at = c.lastIndexOf('@');
  return at < 0 ? c : c.slice(0, at) + '@' + c.slice(at + 1).toLowerCase();
}

/** Devuelve el motivo si el formato es inválido, o `null` si es correcto. */
export function errorFormatoCorreo(correo: string): string | null {
  const c = normalizarCorreo(correo);
  if (!c) return 'Escribe el correo del director.';
  if (c.length > 254) return 'El correo es demasiado largo.';
  if (!c.includes('@')) return 'Falta el símbolo @ en el correo.';
  const [local] = c.split('@');
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..') || !RE_CORREO.test(c)) return 'El correo no tiene un formato válido (ejemplo: director@colegio.edu.pe).';
  return null;
}

/** Si el dominio parece mal escrito, sugiere la versión correcta. */
export function sugerirCorreo(correo: string): string | null {
  const c = normalizarCorreo(correo), at = c.lastIndexOf('@');
  if (at < 0) return null;
  const fix = TYPOS[c.slice(at + 1)];
  return fix ? c.slice(0, at + 1) + fix : null;
}

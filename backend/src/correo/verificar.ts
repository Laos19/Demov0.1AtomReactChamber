import { Resolver } from 'node:dns/promises';
import { errorFormatoCorreo, normalizarCorreo, sugerirCorreo, type VerificacionCorreo } from './formato.js';

export type { EstadoCorreo, VerificacionCorreo } from './formato.js';

/** Consultas DNS necesarias (inyectables en pruebas). */
export interface ConsultaDns {
  mx(dominio: string): Promise<{ exchange: string; priority: number }[]>;
  ip(dominio: string): Promise<string[]>;
}

export function dnsSistema(): ConsultaDns {
  const r = new Resolver({ timeout: 4000, tries: 2 });
  return {
    mx: (d) => r.resolveMx(d),
    ip: async (d) => [...(await r.resolve4(d).catch(() => [] as string[])), ...(await r.resolve6(d).catch(() => [] as string[]))],
  };
}

const aviso = (dominio: string, sugerencia: string) => `Cuidado: «${dominio}» existe, pero parece un error de escritura de ${sugerencia.split('@')[1]}.`;
const NO_EXISTE = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN', 'ENONAME']);

/**
 * Comprueba si un correo puede recibir mensajes:
 * 1. formato válido; 2. el dominio existe; 3. el dominio tiene servidor de correo (registro MX, o A/AAAA como MX implícito).
 * No es posible confirmar que el buzón exista (Gmail, Outlook, etc. no lo revelan): si la cuenta no existe,
 * el servidor del destinatario lo rechaza al enviar y la API lo informa.
 */
export async function verificarCorreo(entrada: string, dns: ConsultaDns = dnsSistema()): Promise<VerificacionCorreo> {
  const correo = normalizarCorreo(entrada);
  const formato = errorFormatoCorreo(correo);
  if (formato) return { estado: 'invalido', correo, motivo: formato };
  const sugerencia = sugerirCorreo(correo) ?? undefined;
  const dominio = correo.slice(correo.lastIndexOf('@') + 1);
  try {
    const mx = await dns.mx(dominio);
    // RFC 7505: un MX nulo («.» o vacío) declara que el dominio no recibe correo.
    if (mx.length === 1 && (mx[0].exchange === '' || mx[0].exchange === '.'))
      return { estado: 'invalido', correo, motivo: `El dominio ${dominio} no acepta correos.`, sugerencia };
    if (mx.length) return { estado: 'valido', correo, motivo: sugerencia ? aviso(dominio, sugerencia) : `El dominio ${dominio} existe y recibe correos.`, ...(sugerencia ? { sugerencia } : {}) };
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (!NO_EXISTE.has(code)) return { estado: 'no_verificable', correo, motivo: 'No se pudo comprobar el dominio en este momento. Inténtalo de nuevo en unos segundos.' };
  }
  // Sin MX: si el dominio tiene dirección IP, recibe correo por el MX implícito (RFC 5321 §5.1).
  const ips = await dns.ip(dominio).catch(() => []);
  if (ips.length) return { estado: 'valido', correo, motivo: sugerencia ? aviso(dominio, sugerencia) : `El dominio ${dominio} existe.`, ...(sugerencia ? { sugerencia } : {}) };
  return { estado: 'invalido', correo, motivo: `El dominio «${dominio}» no existe o no tiene servidor de correo.${sugerencia ? ` ¿Quisiste decir ${sugerencia}?` : ''}`, sugerencia };
}

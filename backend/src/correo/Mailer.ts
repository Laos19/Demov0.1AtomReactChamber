import nodemailer, { type Transporter } from 'nodemailer';
import type { Config } from '../config.js';
import { HttpError } from '../errors.js';

export interface Adjunto { nombre: string; contenido: string | Buffer; tipo: string }
export interface MensajeCorreo { para: string; asunto: string; html: string; texto: string; responderA?: string; adjuntos?: Adjunto[] }

/** Envío de correos. `configurado` es falso si faltan las variables SMTP. */
export interface Mailer {
  readonly configurado: boolean;
  enviar(m: MensajeCorreo): Promise<void>;
}

/** Traduce los errores SMTP a mensajes claros para el docente. */
export function errorSmtp(e: unknown): HttpError {
  const err = e as { code?: string; responseCode?: number; command?: string };
  const rcpt = err.command === 'RCPT TO' || err.code === 'EENVELOPE';
  if (rcpt && err.responseCode && err.responseCode >= 550)
    return new HttpError(422, 'El servidor de correo del destinatario rechazó la dirección: la cuenta no existe o no recibe mensajes. Revisa el correo del director.', 'CORREO_RECHAZADO');
  if (err.code === 'EAUTH') return new HttpError(502, 'El servidor no pudo iniciar sesión en la cuenta de correo (SMTP_USER / SMTP_PASS). Avisa al administrador.', 'SMTP_AUTH');
  if (err.code === 'ECONNECTION' || err.code === 'ETIMEDOUT' || err.code === 'ESOCKET' || err.code === 'EDNS')
    return new HttpError(502, 'No se pudo conectar con el servidor de correo. Inténtalo más tarde o avisa al administrador.', 'SMTP_CONEXION');
  return new HttpError(502, 'No se pudo enviar el correo. Inténtalo más tarde.', 'SMTP_ERROR');
}

/** Crea el mailer SMTP a partir de la configuración (Gmail, Outlook, Brevo, SendGrid, Amazon SES…). */
export function crearMailer(config: Config): Mailer {
  if (!config.SMTP_HOST || !config.SMTP_FROM) return { configurado: false, enviar: async () => { throw sinConfigurar(); } };
  let transporte: Transporter | null = null;
  const t = () => (transporte ??= nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE === 'auto' ? config.SMTP_PORT === 465 : config.SMTP_SECURE === 'true',
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS ?? '' } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
  }));
  return {
    configurado: true,
    async enviar(m) {
      try {
        const info = await t().sendMail({
          from: config.SMTP_FROM, to: m.para, replyTo: m.responderA, subject: m.asunto, html: m.html, text: m.texto,
          attachments: m.adjuntos?.map((a) => ({ filename: a.nombre, content: a.contenido, contentType: a.tipo })),
        });
        if (info.rejected?.length) throw Object.assign(new Error('rechazado'), { code: 'EENVELOPE', command: 'RCPT TO', responseCode: 550 });
      } catch (e) {
        throw e instanceof HttpError ? e : errorSmtp(e);
      }
    },
  };
}

export const sinConfigurar = () => new HttpError(503, 'El envío de correos no está configurado en el servidor (faltan SMTP_HOST y SMTP_FROM en .env).', 'SMTP_NO_CONFIGURADO');

/** Pruebas unitarias (sin base de datos) del informe al director y de la verificación de correo. */
import { describe, expect, it } from 'vitest';
import { construirInforme, informeCSV, informeHTML, informeTexto } from '../src/academico/informe.js';
import { PLANTILLAS, type Asignacion, type DetalleAcademico, type Intento, type Resultado } from '../src/academico/modelo.js';
import { verificarCorreo, type ConsultaDns } from '../src/correo/verificar.js';
import { errorFormatoCorreo, sugerirCorreo } from '../src/correo/formato.js';
import { errorSmtp } from '../src/correo/Mailer.js';

const res = (nota: number, extra: Partial<Resultado> = {}): Resultado => ({
  nota, literal: nota >= 18 ? 'AD' : nota >= 14 ? 'A' : nota >= 11 ? 'B' : 'C', practica: nota, teoria: nota, criterios: [],
  aciertos: 0, totalPreguntas: 1, pistas: 0, acciones: 5, segundos: 120, errores: 0, pasos: 5, totalPasos: 5, ...extra,
});
let n = 0;
const intento = (est: number, nota: number | null, respuesta = 0): Intento => ({
  id: 'i' + ++n, asignacionId: 'x', estudianteId: est, nombre: 'E' + est, iniciado: '2026-11-01T10:00:00Z',
  finalizado: nota === null ? null : '2026-11-01T10:05:00Z', resultado: nota === null ? null : res(nota),
  evidencia: nota === null ? null : { eventos: [], respuestas: [respuesta], datos: {} },
});
const detalle = (id: string, aula: string, titulo: string, tema: string, filas: [number, string, Intento[]][]): DetalleAcademico => ({
  asignacion: { id, practicaId: 'p', version: 1, aulaId: aula === '3.º A' ? 1 : 2, aulaNombre: aula, docenteId: 9, vence: null, publicada: '2026-11-01T00:00:00Z',
    definicion: { ...structuredClone(PLANTILLAS[0]), titulo, tema } } as Asignacion,
  filas: filas.map(([fid, nombre, intentos]) => ({ id: fid, nombre, intentos })),
});

describe('informe al director', () => {
  const detalles = [
    detalle('a1', '3.º A', 'Densidad', 'Medición y densidad', [[1, 'Ana', [intento(1, 19)]], [2, 'Beto', [intento(2, 8, 2)]], [3, 'Caro', []]]),
    detalle('a2', '3.º A', 'Átomo', 'Isótopos', [[1, 'Ana', [intento(1, 17)]], [2, 'Beto', [intento(2, 6, 1)]], [3, 'Caro', []]]),
    detalle('a3', '4.º B', 'Estados', 'Estados de la materia', [[4, 'Dani', [intento(4, 15)]], [5, 'Eva', [intento(5, 16)]]]),
  ];
  const i = construirInforme(detalles, 'Prof. Ruiz', 'Todas mis aulas', new Date('2026-12-02T15:00:00Z'));

  it('calcula estadísticas globales sin contar pendientes como cero', () => {
    expect(i.global.entregas).toBe(6);
    expect(i.global.esperadas).toBe(8);
    expect(i.global.tasaEntrega).toBe(75);
    expect(i.global.promedio).toBe(13.5);
    expect(i.global.distribucion).toEqual({ AD: 1, A: 3, B: 0, C: 2 });
  });
  it('detecta estudiantes en riesgo por aula con su motivo', () => {
    const a = i.aulas.find((x) => x.aula === '3.º A')!;
    expect(a.enRiesgo.map((e) => e.nombre)).toEqual(['Caro', 'Beto']);
    expect(a.enRiesgo.find((e) => e.nombre === 'Beto')!.motivo).toMatch(/desaprobatorio/);
    expect(a.enRiesgo.find((e) => e.nombre === 'Caro')!.motivo).toBe('Sin ninguna entrega');
    expect(a.destacados.map((e) => e.nombre)).toEqual(['Ana']);
    expect(i.aulas.find((x) => x.aula === '4.º B')!.enRiesgo).toEqual([]);
  });
  it('lista puntos débiles y fortalezas', () => {
    expect(i.debilidades.some((d) => d.includes('Isótopos'))).toBe(true);
    expect(i.debilidades.some((d) => d.includes('50% de error'))).toBe(true);
    expect(i.debilidades.some((d) => d.includes('3.º A: 2 estudiante(s) en riesgo'))).toBe(true);
    expect(i.fortalezas.some((d) => d.includes('4.º B: alta participación'))).toBe(true);
  });
  it('genera HTML escapado, texto y CSV con todas las notas', () => {
    const html = informeHTML(construirInforme([detalle('z', '<b>Aula</b>', 'X', 'T', [[1, '=HACK()', [intento(1, 12)]]])], 'D', 'Todas'));
    expect(html).not.toContain('<b>Aula</b>');
    expect(html).toContain('&lt;b&gt;Aula&lt;/b&gt;');
    expect(informeTexto(i)).toContain('PUNTOS DÉBILES');
    const csv = informeCSV(construirInforme([detalle('z', 'A', 'X', 'T', [[1, '=HACK()', [intento(1, 12)]]])], 'D', 'Todas'));
    expect(csv.split('\r\n')).toHaveLength(2);
    expect(csv).toContain(`"'=HACK()"`);
  });
  it('funciona sin actividades', () => {
    const vacio = construirInforme([], 'D', 'Todas');
    expect(vacio.global.promedio).toBeNull();
    expect(informeHTML(vacio)).toContain('Sin entregas');
  });
});

describe('verificación de correo', () => {
  const dns = (mx: Record<string, string[]>, ip: Record<string, string[]> = {}, fallo?: string): ConsultaDns => ({
    mx: async (d) => { if (fallo) throw Object.assign(new Error(fallo), { code: fallo }); if (!(d in mx)) throw Object.assign(new Error('x'), { code: 'ENOTFOUND' }); return mx[d].map((exchange, priority) => ({ exchange, priority })); },
    ip: async (d) => ip[d] ?? [],
  });
  it('rechaza formatos inválidos sin consultar DNS', async () => {
    for (const c of ['', 'director', 'a@b', 'a..b@colegio.pe', 'a@colegio..pe', 'a b@colegio.pe']) expect(errorFormatoCorreo(c)).not.toBeNull();
    expect((await verificarCorreo('sin-arroba', dns({}))).estado).toBe('invalido');
  });
  it('acepta un dominio con MX', async () => {
    const v = await verificarCorreo('  Director@Colegio.EDU.pe ', dns({ 'colegio.edu.pe': ['mx.colegio.edu.pe'] }));
    expect(v).toMatchObject({ estado: 'valido', correo: 'Director@colegio.edu.pe' });
  });
  it('rechaza un dominio inexistente y sugiere corrección', async () => {
    const v = await verificarCorreo('director@gmial.com', dns({}));
    expect(v.estado).toBe('invalido');
    expect(v.sugerencia).toBe('director@gmail.com');
    expect(sugerirCorreo('x@hotmial.com')).toBe('x@hotmail.com');
  });
  it('advierte si un dominio existente parece mal escrito', async () => {
    const v = await verificarCorreo('director@gmial.com', dns({ 'gmial.com': ['mx.gmial.com'] }));
    expect(v).toMatchObject({ estado: 'valido', sugerencia: 'director@gmail.com' });
    expect(v.motivo).toMatch(/error de escritura de gmail.com/);
  });
  it('rechaza MX nulo y acepta MX implícito por registro A', async () => {
    expect((await verificarCorreo('a@noemail.pe', dns({ 'noemail.pe': [''] }))).estado).toBe('invalido');
    expect((await verificarCorreo('a@solo-a.pe', dns({}, { 'solo-a.pe': ['1.2.3.4'] }))).estado).toBe('valido');
  });
  it('marca como no verificable si el DNS falla temporalmente', async () => {
    expect((await verificarCorreo('a@colegio.pe', dns({}, {}, 'ETIMEOUT'))).estado).toBe('no_verificable');
  });
  it('traduce errores SMTP', () => {
    expect(errorSmtp({ command: 'RCPT TO', responseCode: 550 }).code).toBe('CORREO_RECHAZADO');
    expect(errorSmtp({ code: 'EAUTH' }).code).toBe('SMTP_AUTH');
    expect(errorSmtp({ code: 'ETIMEDOUT' }).code).toBe('SMTP_CONEXION');
  });
});

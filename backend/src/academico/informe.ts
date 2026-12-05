/**
 * Informe académico para el director: notas de todas las actividades, estadísticas
 * por aula y actividad, estudiantes en riesgo y puntos débiles.
 * Módulo puro (sin Node ni DOM): lo usan el backend para el correo y el frontend para la vista previa.
 */
import type { DetalleAcademico, Fila, Intento, Resultado } from './modelo.js';

export type Logro = 'AD' | 'A' | 'B' | 'C';
export const APROBATORIA = 11;
const LOGROS: Logro[] = ['AD', 'A', 'B', 'C'];

export interface RegistroNota { aula: string; estudiante: string; actividad: string; unidad: string; tema: string; estado: 'Entregado' | 'Sin entrega' | 'Pendiente'; nota: number | null; logro: Logro | null; intentos: number }
export interface EstudianteInforme { id: number; nombre: string; aula: string; promedio: number | null; entregadas: number; pendientes: number; motivo?: string }
export interface ActividadInforme {
  id: string; titulo: string; aula: string; unidad: string; tema: string;
  promedio: number | null; entregas: number; total: number; aprobados: number;
  distribucion: Record<Logro, number>; teoria: number | null; practica: number | null;
  preguntasDificiles: { texto: string; error: number }[];
}
export interface AulaInforme {
  aula: string; estudiantes: number; actividades: number; promedio: number | null;
  aprobados: number; desaprobados: number; pendientes: number; tasaEntrega: number;
  distribucion: Record<Logro, number>; enRiesgo: EstudianteInforme[]; destacados: EstudianteInforme[];
}
export interface Informe {
  generado: string; docente: string; alcance: string;
  global: { aulas: number; estudiantes: number; actividades: number; entregas: number; esperadas: number; promedio: number | null; aprobados: number; desaprobados: number; tasaEntrega: number; distribucion: Record<Logro, number> };
  aulas: AulaInforme[]; actividades: ActividadInforme[]; estudiantes: EstudianteInforme[];
  debilidades: string[]; fortalezas: string[]; registros: RegistroNota[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const media = (xs: number[]) => (xs.length ? r2(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
const vacia = (): Record<Logro, number> => ({ AD: 0, A: 0, B: 0, C: 0 });
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const ultimaEntrega = (f: Fila): Intento | undefined => [...f.intentos].reverse().find((i) => i.finalizado && i.resultado);

/** Construye el informe a partir del seguimiento de cada actividad publicada. */
export function construirInforme(detalles: DetalleAcademico[], docente: string, alcance: string, ahora = new Date()): Informe {
  const registros: RegistroNota[] = [];
  const actividades: ActividadInforme[] = [];
  // Notas por estudiante y aula (clave aula|id).
  const porEstudiante = new Map<string, { id: number; nombre: string; aula: string; notas: number[]; pendientes: number }>();
  const temas = new Map<string, number[]>();
  let teoriaTotal: number[] = [], practicaTotal: number[] = [], pasos = 0, pasosTotal = 0;

  for (const d of detalles) {
    const a = d.asignacion, def = a.definicion;
    const resultados: Resultado[] = [];
    const preguntasError = def.preguntas.map(() => 0);
    for (const f of d.filas) {
      const ult = ultimaEntrega(f), r = ult?.resultado ?? null;
      const clave = a.aulaNombre + '|' + f.id;
      const est = porEstudiante.get(clave) ?? { id: f.id, nombre: f.nombre, aula: a.aulaNombre, notas: [], pendientes: 0 };
      porEstudiante.set(clave, est);
      registros.push({ aula: a.aulaNombre, estudiante: f.nombre, actividad: def.titulo, unidad: def.unidadNombre ?? def.unidad, tema: def.tema,
        estado: r ? 'Entregado' : f.intentos.length ? 'Sin entrega' : 'Pendiente', nota: r?.nota ?? null, logro: (r?.literal as Logro) ?? null, intentos: f.intentos.length });
      if (!r) { est.pendientes++; continue; }
      est.notas.push(r.nota);
      resultados.push(r);
      def.preguntas.forEach((p, j) => { if (ult?.evidencia?.respuestas[j] !== p.correcta) preguntasError[j]++; });
      if (r.teoria !== null) teoriaTotal.push(r.teoria);
      if (r.practica !== null) practicaTotal.push(r.practica);
      pasos += r.pasos; pasosTotal += r.totalPasos;
    }
    const notas = resultados.map((r) => r.nota);
    const distribucion = vacia();
    for (const r of resultados) distribucion[r.literal as Logro]++;
    const promedio = media(notas);
    if (promedio !== null) temas.set(def.tema, [...(temas.get(def.tema) ?? []), ...notas]);
    actividades.push({
      id: a.id, titulo: def.titulo, aula: a.aulaNombre, unidad: def.unidadNombre ?? def.unidad, tema: def.tema,
      promedio, entregas: resultados.length, total: d.filas.length, aprobados: notas.filter((n) => n >= APROBATORIA).length, distribucion,
      teoria: media(resultados.flatMap((r) => (r.teoria === null ? [] : [r.teoria]))),
      practica: media(resultados.flatMap((r) => (r.practica === null ? [] : [r.practica]))),
      preguntasDificiles: resultados.length ? def.preguntas.map((p, j) => ({ texto: p.texto, error: pct(preguntasError[j], resultados.length) })).filter((p) => p.error >= 50).sort((x, y) => y.error - x.error) : [],
    });
  }

  const estudiantes: EstudianteInforme[] = [...porEstudiante.values()].map((e) => {
    const promedio = media(e.notas);
    const motivo = !e.notas.length && e.pendientes ? 'Sin ninguna entrega'
      : promedio !== null && promedio < APROBATORIA ? 'Promedio desaprobatorio (' + promedio.toFixed(2) + ')'
      : e.pendientes >= 2 ? e.pendientes + ' actividades pendientes' : undefined;
    return { id: e.id, nombre: e.nombre, aula: e.aula, promedio, entregadas: e.notas.length, pendientes: e.pendientes, ...(motivo ? { motivo } : {}) };
  }).sort((x, y) => x.aula.localeCompare(y.aula) || x.nombre.localeCompare(y.nombre));

  const nombresAula = [...new Set(detalles.map((d) => d.asignacion.aulaNombre))].sort();
  const aulas: AulaInforme[] = nombresAula.map((aula) => {
    const acts = actividades.filter((x) => x.aula === aula), ests = estudiantes.filter((e) => e.aula === aula);
    const regs = registros.filter((x) => x.aula === aula && x.nota !== null);
    const distribucion = vacia();
    for (const x of regs) distribucion[x.logro!]++;
    const esperadas = acts.reduce((s, x) => s + x.total, 0);
    const conPromedio = ests.filter((e) => e.promedio !== null);
    return {
      aula, estudiantes: ests.length, actividades: acts.length, promedio: media(regs.map((x) => x.nota!)),
      aprobados: conPromedio.filter((e) => e.promedio! >= APROBATORIA).length, desaprobados: conPromedio.filter((e) => e.promedio! < APROBATORIA).length,
      pendientes: esperadas - regs.length, tasaEntrega: pct(regs.length, esperadas), distribucion,
      enRiesgo: ests.filter((e) => e.motivo).sort((x, y) => (x.promedio ?? -1) - (y.promedio ?? -1)),
      destacados: conPromedio.filter((e) => e.promedio! >= 16).sort((x, y) => y.promedio! - x.promedio!).slice(0, 5),
    };
  });

  const todas = registros.filter((x) => x.nota !== null);
  const distribucion = vacia();
  for (const x of todas) distribucion[x.logro!]++;
  const conPromedio = estudiantes.filter((e) => e.promedio !== null);
  const esperadas = registros.length;
  const global = {
    aulas: aulas.length, estudiantes: estudiantes.length, actividades: actividades.length, entregas: todas.length, esperadas,
    promedio: media(todas.map((x) => x.nota!)), aprobados: conPromedio.filter((e) => e.promedio! >= APROBATORIA).length,
    desaprobados: conPromedio.filter((e) => e.promedio! < APROBATORIA).length, tasaEntrega: pct(todas.length, esperadas), distribucion,
  };

  // Puntos débiles y fortalezas, de lo más grave a lo menos.
  const debilidades: string[] = [], fortalezas: string[] = [];
  for (const x of [...actividades].filter((x) => x.promedio !== null && x.promedio < APROBATORIA).sort((a, b) => a.promedio! - b.promedio!))
    debilidades.push(`«${x.titulo}» (${x.aula}): promedio ${x.promedio!.toFixed(2)}/20, solo ${x.aprobados} de ${x.entregas} aprobaron.`);
  for (const [tema, notas] of [...temas].sort((a, b) => media(a[1])! - media(b[1])!)) {
    const m = media(notas)!;
    if (m < 13) debilidades.push(`Tema «${tema}»: promedio ${m.toFixed(2)}/20; conviene reforzarlo.`);
    else if (m >= 16) fortalezas.push(`Tema «${tema}» bien logrado: promedio ${m.toFixed(2)}/20.`);
  }
  for (const x of actividades) for (const p of x.preguntasDificiles.slice(0, 3))
    debilidades.push(`Pregunta con ${p.error}% de error en «${x.titulo}» (${x.aula}): ${p.texto}`);
  const mt = media(teoriaTotal), mp = media(practicaTotal);
  if (mt !== null && mp !== null && Math.abs(mt - mp) >= 3)
    debilidades.push(mt < mp ? `La parte teórica (${mt.toFixed(2)}/20) está por debajo de la práctica (${mp.toFixed(2)}/20).` : `La parte práctica de laboratorio (${mp.toFixed(2)}/20) está por debajo de la teórica (${mt.toFixed(2)}/20).`);
  if (pasosTotal && pasos / pasosTotal < 0.6) debilidades.push(`Procedimiento experimental: solo el ${pct(pasos, pasosTotal)}% de los pasos se realizaron en el orden correcto.`);
  for (const a of aulas) {
    if (a.actividades && a.tasaEntrega < 70) debilidades.push(`${a.aula}: baja participación, ${a.tasaEntrega}% de entregas (${a.pendientes} pendientes).`);
    else if (a.actividades && a.tasaEntrega >= 90) fortalezas.push(`${a.aula}: alta participación, ${a.tasaEntrega}% de entregas.`);
    if (a.enRiesgo.length) debilidades.push(`${a.aula}: ${a.enRiesgo.length} estudiante(s) en riesgo académico.`);
  }
  for (const x of actividades) if (x.promedio !== null && x.promedio >= 16) fortalezas.push(`«${x.titulo}» (${x.aula}): promedio ${x.promedio.toFixed(2)}/20.`);

  return { generado: ahora.toISOString(), docente, alcance, global, aulas, actividades, estudiantes, debilidades, fortalezas, registros };
}

// ───────────────────────────── Salidas ─────────────────────────────

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const nf = (n: number | null) => (n === null ? '—' : n.toFixed(2));
const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' });
const COLOR: Record<Logro, string> = { AD: '#0f766e', A: '#2563eb', B: '#d97706', C: '#dc2626' };

/** Barra horizontal compatible con clientes de correo (tablas, sin CSS externo). */
function barras(dist: Record<Logro, number>): string {
  const total = LOGROS.reduce((s, l) => s + dist[l], 0);
  if (!total) return '<p style="color:#64748b;margin:4px 0">Sin entregas todavía.</p>';
  return '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">' + LOGROS.map((l) => {
    const p = pct(dist[l], total);
    return `<tr><td style="width:32px;padding:3px 6px 3px 0;font-weight:bold">${l}</td><td style="padding:3px 0"><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#eef2f6"><tr>${dist[l] ? `<td style="height:14px;width:${Math.max(p, 1)}%;background:${COLOR[l]}"></td>` : ''}<td style="height:14px"></td></tr></table></td><td style="width:70px;padding:3px 0 3px 8px;text-align:right;font-family:monospace">${dist[l]} · ${p}%</td></tr>`;
  }).join('') + '</table>';
}
const th = (s: string) => `<th style="text-align:left;padding:6px 8px;background:#e2e8f0;border:1px solid #cbd5e1;font-size:12px">${esc(s)}</th>`;
const td = (s: unknown, extra = '') => `<td style="padding:5px 8px;border:1px solid #e2e8f0;font-size:12px;${extra}">${esc(s)}</td>`;
const tablaHTML = (cab: string[], filas: string[]) => `<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:6px 0 14px">${'<tr>' + cab.map(th).join('') + '</tr>'}${filas.join('')}</table>`;
const colorNota = (n: number | null) => (n === null ? '#64748b' : n < APROBATORIA ? '#dc2626' : n >= 16 ? '#0f766e' : '#0f172a');
const tarjeta = (titulo: string, valor: string) => `<td style="padding:10px;border:1px solid #cbd5e1;background:#f8fafc;width:25%"><div style="font-size:11px;color:#64748b;text-transform:uppercase">${esc(titulo)}</div><div style="font-size:22px;font-weight:bold;color:#0f766e">${esc(valor)}</div></td>`;
const h2 = (s: string) => `<h2 style="font-size:17px;margin:22px 0 6px;color:#0f172a;border-bottom:2px solid #0f766e;padding-bottom:4px">${esc(s)}</h2>`;

/** Cuerpo HTML del correo, con estilos en línea para Gmail/Outlook. */
export function informeHTML(i: Informe): string {
  const g = i.global;
  const lista = (xs: string[], color: string, vacio: string) => xs.length ? '<ul style="margin:4px 0 0;padding-left:20px">' + xs.map((x) => `<li style="margin:3px 0;color:${color}">${esc(x)}</li>`).join('') + '</ul>' : `<p style="color:#64748b">${esc(vacio)}</p>`;
  let h = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:860px;margin:0 auto">
<div style="background:#0f766e;color:#fff;padding:16px 20px"><div style="font-size:20px;font-weight:bold">Informe de rendimiento académico · Química</div><div style="font-size:13px;margin-top:4px">Docente: ${esc(i.docente)} · Alcance: ${esc(i.alcance)} · ${esc(fecha(i.generado))}</div></div>
${h2('Resumen general')}
<table role="presentation" cellpadding="0" cellspacing="6" style="width:100%"><tr>${tarjeta('Promedio general', nf(g.promedio))}${tarjeta('Entregas', g.entregas + '/' + g.esperadas + ' (' + g.tasaEntrega + '%)')}${tarjeta('Aprobados', g.aprobados + ' de ' + (g.aprobados + g.desaprobados))}${tarjeta('Estudiantes', String(g.estudiantes))}</tr></table>
<p style="font-size:13px;margin:8px 0 4px"><strong>Distribución de logros</strong> (AD ≥ 18 · A ≥ 14 · B ≥ 11 · C &lt; 11)</p>${barras(g.distribucion)}
${h2('Puntos débiles')}${lista(i.debilidades, '#991b1b', 'No se detectaron puntos débiles relevantes.')}
${h2('Fortalezas')}${lista(i.fortalezas, '#065f46', 'Aún no hay suficientes datos para destacar fortalezas.')}
${h2('Rendimiento por aula')}`;
  h += tablaHTML(['Aula', 'Estudiantes', 'Actividades', 'Promedio', 'Aprobados', 'Desaprobados', 'Entregas', 'En riesgo'],
    i.aulas.map((a) => '<tr>' + td(a.aula, 'font-weight:bold') + td(a.estudiantes) + td(a.actividades) + td(nf(a.promedio), 'font-weight:bold;color:' + colorNota(a.promedio)) + td(a.aprobados) + td(a.desaprobados) + td(a.tasaEntrega + '%') + td(a.enRiesgo.length, a.enRiesgo.length ? 'color:#dc2626;font-weight:bold' : '') + '</tr>'));
  for (const a of i.aulas) {
    h += `<h3 style="font-size:15px;margin:16px 0 4px">${esc(a.aula)}</h3>${barras(a.distribucion)}`;
    if (a.enRiesgo.length) h += '<p style="font-size:13px;margin:8px 0 2px;color:#991b1b"><strong>Estudiantes en riesgo</strong></p>' + tablaHTML(['Estudiante', 'Promedio', 'Entregadas', 'Pendientes', 'Motivo'], a.enRiesgo.map((e) => '<tr>' + td(e.nombre) + td(nf(e.promedio), 'color:' + colorNota(e.promedio)) + td(e.entregadas) + td(e.pendientes) + td(e.motivo) + '</tr>'));
    if (a.destacados.length) h += '<p style="font-size:13px;margin:8px 0 2px;color:#065f46"><strong>Estudiantes destacados</strong></p>' + tablaHTML(['Estudiante', 'Promedio'], a.destacados.map((e) => '<tr>' + td(e.nombre) + td(nf(e.promedio), 'color:#0f766e;font-weight:bold') + '</tr>'));
  }
  h += h2('Rendimiento por actividad') + tablaHTML(['Actividad', 'Aula', 'Tema', 'Promedio', 'Teoría', 'Práctica', 'Entregas', 'Aprobados'],
    i.actividades.map((x) => '<tr>' + td(x.titulo) + td(x.aula) + td(x.tema) + td(nf(x.promedio), 'font-weight:bold;color:' + colorNota(x.promedio)) + td(nf(x.teoria)) + td(nf(x.practica)) + td(x.entregas + '/' + x.total) + td(x.aprobados) + '</tr>'));
  h += h2('Promedio por estudiante') + tablaHTML(['Aula', 'Estudiante', 'Promedio', 'Entregadas', 'Pendientes'],
    i.estudiantes.map((e) => '<tr>' + td(e.aula) + td(e.nombre) + td(nf(e.promedio), 'font-weight:bold;color:' + colorNota(e.promedio)) + td(e.entregadas) + td(e.pendientes) + '</tr>'));
  h += `<p style="font-size:12px;color:#64748b;margin-top:18px">Se adjunta el detalle de todas las notas (archivo CSV, se abre con Excel). Se considera la última entrega de cada estudiante; las actividades pendientes no se cuentan como cero. Nota aprobatoria: ${APROBATORIA}/20.</p></div>`;
  return h;
}

/** Versión en texto plano (clientes sin HTML y vista previa de notificaciones). */
export function informeTexto(i: Informe): string {
  const g = i.global;
  const l = [`INFORME DE RENDIMIENTO ACADÉMICO · QUÍMICA`, `Docente: ${i.docente} · Alcance: ${i.alcance} · ${fecha(i.generado)}`, '',
    `Promedio general: ${nf(g.promedio)}/20 · Entregas: ${g.entregas}/${g.esperadas} (${g.tasaEntrega}%) · Aprobados: ${g.aprobados} · Desaprobados: ${g.desaprobados}`,
    `Logros: AD ${g.distribucion.AD} · A ${g.distribucion.A} · B ${g.distribucion.B} · C ${g.distribucion.C}`, '', 'PUNTOS DÉBILES', ...(i.debilidades.length ? i.debilidades.map((x) => '- ' + x) : ['- Ninguno relevante.']),
    '', 'FORTALEZAS', ...(i.fortalezas.length ? i.fortalezas.map((x) => '- ' + x) : ['- Sin datos suficientes.']), '', 'POR AULA'];
  for (const a of i.aulas) {
    l.push(`- ${a.aula}: promedio ${nf(a.promedio)}, entregas ${a.tasaEntrega}%, aprobados ${a.aprobados}, desaprobados ${a.desaprobados}, en riesgo ${a.enRiesgo.length}`);
    for (const e of a.enRiesgo) l.push(`    · ${e.nombre}: ${e.motivo}`);
  }
  l.push('', 'El detalle de notas va adjunto en CSV.');
  return l.join('\n');
}

/** Todas las notas en CSV (separador ; y BOM para que Excel en español lo abra bien). */
export function informeCSV(i: Informe): string {
  const seguro = (v: unknown) => { const s = String(v ?? ''); return /^[\s﻿]*[=+\-@]/.test(s) ? "'" + s : s; };
  const filas = [['Aula', 'Estudiante', 'Actividad', 'Unidad', 'Tema', 'Estado', 'Nota / 20', 'Logro', 'Intentos'],
    ...i.registros.map((r) => [r.aula, r.estudiante, r.actividad, r.unidad, r.tema, r.estado, r.nota ?? '', r.logro ?? '', r.intentos])];
  return '﻿' + filas.map((f) => f.map((v) => '"' + seguro(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
}

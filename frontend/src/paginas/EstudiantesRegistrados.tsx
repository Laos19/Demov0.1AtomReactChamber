import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { EstudianteDashboard } from '../data/tipos';

type Filtro = 'todos' | 'm1-completa' | 'm1-iniciada' | 'sin-actividad';

const FILTROS: Array<[Filtro, string]> = [
  ['todos', 'Todos'],
  ['m1-completa', 'Completaron la misión 1'],
  ['m1-iniciada', 'Iniciaron la misión 1'],
  ['sin-actividad', 'Sin actividad'],
];

const esDemo = (e: EstudianteDashboard) => e.email.toLowerCase().endsWith('@demo.arc.pe');
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-PE') : '—');

function cumple(e: EstudianteDashboard, f: Filtro) {
  if (f === 'm1-completa') return e.mision1_total > 0 && e.mision1_completados >= e.mision1_total;
  if (f === 'm1-iniciada') return e.mision1_iniciados > 0;
  if (f === 'sin-actividad') return e.mision1_iniciados === 0 && e.niveles_completados === 0;
  return true;
}

/** Descarga la lista filtrada como CSV (se abre en Excel). */
function descargarCsv(filas: EstudianteDashboard[]) {
  const cab = ['Nombre', 'Correo', 'Grado', 'Registrado', 'Misión 1 (niveles)', 'Niveles completados', 'XP', 'Última actividad'];
  const esc = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cuerpo = filas.map((e) => [e.nombre, e.email, e.grado ? `${e.grado}.º` : '', fecha(e.registrado), `${e.mision1_completados}/${e.mision1_total}`, e.niveles_completados, e.xp, fecha(e.ultima_actividad)].map(esc).join(','));
  const blob = new Blob(['﻿' + [cab.map(esc).join(','), ...cuerpo].join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `estudiantes-registrados-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Lista de estudiantes que crearon una cuenta y su avance en la misión 1. */
export function EstudiantesRegistrados({ estudiantes }: { estudiantes: EstudianteDashboard[] }) {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [conDemo, setConDemo] = useState(false);
  const base = useMemo(() => estudiantes.filter((e) => conDemo || !esDemo(e)), [estudiantes, conDemo]);
  const filas = useMemo(() => base.filter((e) => cumple(e, filtro)), [base, filtro]);
  const nDemo = estudiantes.filter(esDemo).length;
  const completaron = base.filter((e) => cumple(e, 'm1-completa')).length;

  return (
    <section className="panel mt-5 p-5" aria-labelledby="t-estudiantes">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="t-estudiantes" className="font-sans text-lg font-bold">Estudiantes registrados</h2>
          <p className="text-sm text-tinta-suave">
            {estudiantes.length - nDemo} con cuenta propia{nDemo ? ` y ${nDemo} de demostración` : ''} · {completaron} completaron la misión 1.
          </p>
        </div>
        <button type="button" className="btn btn-secundario" onClick={() => descargarCsv(filas)} disabled={!filas.length}>
          <Download size={18} aria-hidden /> Descargar CSV
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar estudiantes">
        {FILTROS.map(([f, t]) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)}
            className={`rounded-md border-2 px-3 py-1.5 text-sm font-bold ${filtro === f ? 'border-tinta bg-tinta text-papel' : 'border-linea hover:bg-linea/70'}`}>
            {t} <span className="lectura">({base.filter((e) => cumple(e, f)).length})</span>
          </button>
        ))}
        {nDemo > 0 && (
          <label className="ml-auto flex items-center gap-2 text-sm">
            <input type="checkbox" checked={conDemo} onChange={(e) => setConDemo(e.target.checked)} /> Incluir cuentas de demostración
          </label>
        )}
      </div>

      {filas.length === 0 ? (
        <p className="mt-4 rounded bg-papel px-3 py-3 text-sm text-tinta-suave">No hay estudiantes con este filtro.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-tinta-suave">
              <tr><th className="py-2">Estudiante</th><th className="py-2">Grado</th><th className="py-2">Registrado</th><th className="py-2">Misión 1</th><th className="py-2 text-right">Niveles</th><th className="py-2 text-right">XP</th><th className="py-2 text-right">Última actividad</th></tr>
            </thead>
            <tbody>
              {filas.map((e) => {
                const completa = e.mision1_total > 0 && e.mision1_completados >= e.mision1_total;
                return (
                  <tr key={e.id} className="border-t border-linea">
                    <td className="py-2 pr-2"><span className="font-bold">{e.nombre}</span>{esDemo(e) && <span className="ml-2 rounded bg-linea px-1.5 py-0.5 text-xs">demo</span>}<br /><span className="text-xs text-tinta-suave">{e.email}</span></td>
                    <td className="py-2">{e.grado ? `${e.grado}.º` : '—'}</td>
                    <td className="py-2">{fecha(e.registrado)}</td>
                    <td className="py-2">
                      <span className={`rounded px-2 py-0.5 text-xs font-bold ${completa ? 'bg-cobre text-white' : e.mision1_iniciados ? 'bg-sodio text-tinta' : 'bg-linea'}`}>
                        {completa ? 'Completa' : e.mision1_iniciados ? 'En curso' : 'Sin iniciar'}
                      </span>
                      <span className="lectura ml-2 text-tinta-suave">{e.mision1_completados}/{e.mision1_total}</span>
                    </td>
                    <td className="lectura py-2 text-right">{e.niveles_completados}</td>
                    <td className="lectura py-2 text-right">{e.xp}</td>
                    <td className="py-2 text-right">{fecha(e.ultima_actividad)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

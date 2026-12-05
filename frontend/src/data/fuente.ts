/**
 * Fuentes de datos: API remota (`VITE_API_URL`) o modo demostración local (sin servidor).
 * El modo demo replica las reglas de negocio de PostgreSQL (estrellas, XP, insignias) para
 * que la app sea usable en GitHub Pages o si el servidor gratuito está dormido.
 */
import contenido from './contenido.generated.json';
import dashboardDemo from './dashboard-demo.json';
import { aulasDemo, crearAulaDemo, unirseDemo, detalleAulaDemo } from '../academico/demoAulas';
import type { Catalogo } from '../engine/chemistry';
import type {
  Aula, Dashboard, DetalleAula, EstudianteDashboard, Fuente, Insignia, Juego, Nivel, Perfil, ProgresoNivel, ResultadoIntento, Rol, Usuario,
} from './tipos';

/** Error de API con mensaje en español para la interfaz. */
export class ErrorApi extends Error {
  constructor(readonly status: number, message: string, readonly code = 'ERROR') {
    super(message);
  }
}

/* --------------------------------- API ---------------------------------- */

const TOKEN_KEY = 'arc:token';
const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const escribir = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* almacenamiento bloqueado */ }
};

/** Cliente de la API REST de AtomReactChamber. */
export class FuenteApi implements Fuente {
  readonly modo = 'api' as const;
  constructor(private readonly base: string) {}

  async req<T>(metodo: 'GET' | 'POST', ruta: string, body?: unknown): Promise<T> {
    const token = leer(TOKEN_KEY);
    const r = await fetch(`${this.base}/api${ruta}`, {
      method: metodo,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) throw new ErrorApi(r.status, data?.mensaje ?? 'No se pudo conectar con el servidor', data?.error);
    return data as T;
  }

  catalogo() { return this.req<Catalogo>('GET', '/catalogo'); }
  juego() { return this.req<Juego>('GET', '/juego'); }
  async login(email: string, password: string) {
    const r = await this.req<{ usuario: Usuario; token: string }>('POST', '/auth/login', { email, password });
    escribir(TOKEN_KEY, r.token);
    return r;
  }
  async registro(datos: Parameters<Fuente['registro']>[0]) {
    const r = await this.req<{ usuario: Usuario; token: string }>('POST', '/auth/registro', datos);
    escribir(TOKEN_KEY, r.token);
    return r;
  }
  async yo() { return (await this.req<{ usuario: Usuario }>('GET', '/auth/yo')).usuario; }
  async progreso() { return (await this.req<{ niveles: ProgresoNivel[] }>('GET', '/progreso')).niveles; }
  perfil() { return this.req<Perfil>('GET', '/perfil'); }
  iniciar(nivel: string) { return this.req<{ intento: number }>('POST', '/intentos', { nivel }); }
  async completarPaso(intento: number, orden: number, segundos: number) {
    await this.req('POST', `/intentos/${intento}/pasos`, { orden, segundos: Math.round(segundos) });
  }
  pedirAyuda(intento: number, orden: number, nivelAyuda: number) {
    return this.req<{ texto: string; costoXp: number; yaUsada: boolean }>('POST', `/intentos/${intento}/ayudas`, { orden, nivelAyuda });
  }
  responder(intento: number, pregunta: number, opcion: number) {
    return this.req<{ correcta: boolean; explicacion: string; opcionCorrecta: number }>('POST', `/intentos/${intento}/respuestas`, { pregunta, opcion });
  }
  finalizar(intento: number) { return this.req<ResultadoIntento>('POST', `/intentos/${intento}/finalizar`, {}); }
  quimi(q: string, nivel?: string, paso?: number) {
    const p = new URLSearchParams({ q, ...(nivel ? { nivel } : {}), ...(paso ? { paso: String(paso) } : {}) });
    return this.req<Awaited<ReturnType<Fuente['quimi']>>>('GET', `/quimi?${p}`);
  }
  async aulas() { return (await this.req<{ aulas: Aula[] }>('GET', '/aulas')).aulas; }
  crearAula(nombre: string, grado: number) { return this.req<Aula>('POST', '/aulas', { nombre, grado }); }
  unirse(codigo: string) { return this.req<{ nombre: string }>('POST', '/aulas/unirse', { codigo }); }
  detalleAula(id: number) { return this.req<DetalleAula>('GET', `/aulas/${id}`); }
  dashboard() { return this.req<Dashboard>('GET', '/dashboard'); }
  async eventos(lote: Parameters<Fuente['eventos']>[0]) { await this.req('POST', '/eventos', { origen: 'web', ...lote }); }

  /** Cierra la sesión local (descarta el token). */
  static salir() { escribir(TOKEN_KEY, null); }
}

/* ------------------------------ modo demo ------------------------------- */

interface IntentoLocal {
  id: number;
  nivel: string;
  estado: 'en_curso' | 'completado' | 'abandonado';
  pasos: number;
  ayudas: Array<{ paso: number; nivel: number }>;
  aciertos: number;
  respondidas: number[];
  xpPistas: number;
  estrellas?: number;
  xp?: number;
  iniciado: string;
}
interface EstadoLocal {
  usuario: Usuario | null;
  intentos: IntentoLocal[];
  logros: Array<{ codigo: string; fecha: string }>;
  ultimoDia: string | null;
  rachaMax: number;
  aulas: string[];
}

const ESTADO_KEY = 'arc:demo:v1';
const juegoLocal = contenido.juego as unknown as {
  niveles: Array<Omit<Nivel, 'pasos' | 'cuestionario'> & { pasos: Array<Omit<Nivel['pasos'][number], 'orden' | 'ayudas'> & { pistas: string[] }>; cuestionario: Array<{ enunciado: string; explicacion: string; opciones: Array<[string, boolean]> }> }>;
  misiones: Juego['misiones'];
  insignias: Insignia[];
  costos_pista: Record<string, number>;
  glosario: Array<[string, string]>;
};
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const hoyLima = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

/**
 * Fuente local: contenido incluido en el bundle + progreso en localStorage.
 * Replica `fn_calcular_estrellas`, `fn_finalizar_intento` y `fn_otorgar_insignias`.
 */
export class FuenteDemo implements Fuente {
  readonly modo = 'demo' as const;

  private estado(): EstadoLocal {
    try {
      const raw = leer(ESTADO_KEY);
      if (raw) return JSON.parse(raw) as EstadoLocal;
    } catch { /* estado corrupto: se reinicia */ }
    return { usuario: null, intentos: [], logros: [], ultimoDia: null, rachaMax: 0, aulas: [] };
  }
  private guardar(e: EstadoLocal) {
    escribir(ESTADO_KEY, JSON.stringify(e));
    if (e.usuario) {
      escribir('arc:demo:cuenta:'+e.usuario.email.toLowerCase(), JSON.stringify(e));
      const completados=e.intentos.filter(i=>i.estado==='completado');
      const best=new Map<string,number>();for(const i of completados)best.set(i.nivel,Math.max(best.get(i.nivel)??0,i.estrellas??0));
      escribir('arc:demo:perfil:'+e.usuario.id,JSON.stringify({xp:e.usuario.xp,niveles:best.size,estrellas:[...best.values()].reduce((a,b)=>a+b,0)}));
    }
  }
  static salir() { escribir(ESTADO_KEY,null); }
  private nivel(codigo: string) {
    const n = juegoLocal.niveles.find((x) => x.codigo === codigo);
    if (!n) throw new ErrorApi(404, 'Nivel no encontrado');
    return n;
  }
  private yoSync(): Usuario {
    const u = this.estado().usuario;
    if (!u) throw new ErrorApi(401, 'Inicia sesión para continuar', 'NO_AUTENTICADO');
    return u;
  }

  async catalogo() { return contenido.catalogo as unknown as Catalogo; }

  async juego(): Promise<Juego> {
    return {
      misiones: juegoLocal.misiones,
      insignias: juegoLocal.insignias,
      costos_pista: juegoLocal.costos_pista,
      niveles: juegoLocal.niveles.map((n) => ({
        ...n,
        pasos: n.pasos.map((p, i) => ({ orden: i + 1, titulo: p.titulo, instruccion: p.instruccion, concepto: p.concepto, condicion: p.condicion, ayudas: p.pistas.length })),
        cuestionario: n.cuestionario.map((q, i) => ({ orden: i + 1, enunciado: q.enunciado, opciones: q.opciones.map(([texto], k) => ({ orden: k + 1, texto })) })),
      })),
    };
  }

  async login(email: string, password: string) {
    const correo = email.trim().toLowerCase();
    const guardado = leer('arc:demo:cuenta:' + correo);
    if (correo.endsWith('@demo.arc.pe') || !guardado || leer('arc:demo:clave:' + correo) !== await this.hash(password)) {
      throw new ErrorApi(401, 'Correo o contraseña incorrectos. Para el modo demo, usa sus botones de acceso.');
    }
    const estado: EstadoLocal = JSON.parse(guardado);
    if (!estado.usuario) throw new ErrorApi(401, 'Cuenta no encontrada');
    this.guardar(estado);
    return { usuario: estado.usuario, token: 'demo' };
  }

  async ingresarDemo(rol: 'estudiante' | 'docente') {
    if (rol !== 'estudiante' && rol !== 'docente') throw new ErrorApi(403, 'Rol demo inválido');
    const email = rol + '@demo.arc.pe';
    const guardado = leer('arc:demo:cuenta:' + email);
    const usuario: Usuario = rol === 'estudiante'
      ? { id: 18, nombre: 'Estudiante Demo', email, rol, grado: 3, xp: 0, racha: 0 }
      : { id: 17, nombre: 'Docente Demo', email, rol, grado: null, xp: 0, racha: 0 };
    const estado: EstadoLocal = guardado
      ? JSON.parse(guardado)
      : { usuario, intentos: [], logros: [], ultimoDia: null, rachaMax: 0, aulas: [] };
    estado.usuario ??= usuario;
    this.guardar(estado);
    return { usuario: estado.usuario, token: 'demo' };
  }

  private async hash(password:string) {
    if(!crypto.subtle)throw new ErrorApi(400,'Registro demo requiere abrir la aplicación en localhost.');
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(password));
    return [...new Uint8Array(h)].map(n=>n.toString(16).padStart(2,'0')).join('');
  }
  async registro(datos: Parameters<Fuente['registro']>[0]) {
    const correo=datos.email.trim().toLowerCase();
    if(!correo.includes('@')||datos.nombre.trim().length<2||datos.password.length<8)throw new ErrorApi(400,'Completa los datos (contraseña de al menos 8 caracteres).');
    if(correo.endsWith('@demo.arc.pe')||leer('arc:demo:cuenta:'+correo))throw new ErrorApi(409,'Correo ya registrado');
    const e:EstadoLocal={usuario:{id:Date.now(),nombre:datos.nombre.trim(),email:correo,rol:datos.rol,grado:datos.grado??null,xp:0,racha:0},intentos:[],logros:[],ultimoDia:null,rachaMax:0,aulas:[]};
    escribir('arc:demo:clave:'+correo,await this.hash(datos.password));this.guardar(e);return {usuario:e.usuario!,token:'demo'};
  }

  async yo() { return this.yoSync(); }

  async progreso(): Promise<ProgresoNivel[]> {
    const e = this.estado();
    let previoCompleto = true;
    return juegoLocal.niveles.map((n) => {
      const ints = e.intentos.filter((i) => i.nivel === n.codigo);
      const comp = ints.filter((i) => i.estado === 'completado');
      const p = { nivel: n.codigo, completado: comp.length > 0, estrellas: Math.max(0, ...comp.map((i) => i.estrellas ?? 0)), intentos: ints.length, desbloqueado: previoCompleto };
      previoCompleto = p.completado;
      return p;
    });
  }

  async perfil(): Promise<Perfil> {
    const u = this.yoSync();
    const e = this.estado();
    const prog = await this.progreso();
    return {
      usuario: u,
      resumen: { xp: u.xp, racha: u.racha, racha_maxima: e.rachaMax, niveles_completados: prog.filter((p) => p.completado).length, estrellas_totales: prog.reduce((t, p) => t + p.estrellas, 0) },
      insignias: e.logros.map((l) => ({ ...juegoLocal.insignias.find((i) => i.codigo === l.codigo)!, obtenido_en: l.fecha })),
      historial: [...e.intentos].reverse().slice(0, 20).map((i) => ({
        nivel: i.nivel, titulo: this.nivel(i.nivel).titulo, estado: i.estado, estrellas: i.estrellas ?? null, xp_obtenido: i.xp ?? null, pistas_usadas: i.ayudas.length, iniciado_en: i.iniciado,
      })),
    };
  }

  async iniciar(nivel: string) {
    this.yoSync();
    const prog = await this.progreso();
    if (!prog.find((p) => p.nivel === nivel)?.desbloqueado) throw new ErrorApi(409, 'Este nivel está bloqueado: completa el anterior');
    const e = this.estado();
    for (const i of e.intentos) if (i.nivel === nivel && i.estado === 'en_curso') i.estado = 'abandonado';
    const id = (e.intentos.at(-1)?.id ?? 0) + 1;
    e.intentos.push({ id, nivel, estado: 'en_curso', pasos: 0, ayudas: [], aciertos: 0, respondidas: [], xpPistas: 0, iniciado: new Date().toISOString() });
    this.guardar(e);
    return { intento: id };
  }

  private conIntento<T>(id: number, fn: (i: IntentoLocal, e: EstadoLocal) => T): T {
    const e = this.estado();
    const i = e.intentos.find((x) => x.id === id);
    if (!i) throw new ErrorApi(404, 'Intento no encontrado');
    const out = fn(i, e);
    this.guardar(e);
    return out;
  }

  async completarPaso(intento: number, orden: number) {
    this.conIntento(intento, (i) => {
      if (orden !== i.pasos + 1) throw new ErrorApi(409, `paso fuera de orden: se esperaba el paso ${i.pasos + 1}`);
      i.pasos = orden;
    });
  }

  async pedirAyuda(intento: number, orden: number, nivelAyuda: number) {
    return this.conIntento(intento, (i) => {
      const paso = this.nivel(i.nivel).pasos[orden - 1];
      if (nivelAyuda > 1 && !i.ayudas.some((a) => a.paso === orden && a.nivel === nivelAyuda - 1)) throw new ErrorApi(409, `primero abre la ayuda ${nivelAyuda - 1}`);
      const ya = i.ayudas.some((a) => a.paso === orden && a.nivel === nivelAyuda);
      const costo = juegoLocal.costos_pista[String(nivelAyuda)];
      if (!ya) {
        i.ayudas.push({ paso: orden, nivel: nivelAyuda });
        i.xpPistas += costo;
      }
      return { texto: paso.pistas[nivelAyuda - 1], costoXp: ya ? 0 : costo, yaUsada: ya };
    });
  }

  async responder(intento: number, pregunta: number, opcion: number) {
    return this.conIntento(intento, (i) => {
      const q = this.nivel(i.nivel).cuestionario[pregunta - 1];
      if (i.respondidas.includes(pregunta)) throw new ErrorApi(409, 'Ya respondiste esta pregunta');
      const correcta = q.opciones[opcion - 1]?.[1] === true;
      i.respondidas.push(pregunta);
      if (correcta) i.aciertos++;
      return { correcta, explicacion: q.explicacion, opcionCorrecta: q.opciones.findIndex(([, ok]) => ok) + 1 };
    });
  }

  async finalizar(intento: number): Promise<ResultadoIntento> {
    return this.conIntento(intento, (i, e) => {
      const n = this.nivel(i.nivel);
      if (i.estado !== 'en_curso') throw new ErrorApi(409, 'el intento ya terminó');
      if (i.pasos < n.pasos.length) throw new ErrorApi(409, `faltan pasos: ${i.pasos} de ${n.pasos.length}`);
      const maxAyuda = Math.max(0, ...i.ayudas.map((a) => a.nivel));
      let est = 3;
      if (maxAyuda >= 2) est--;
      if (maxAyuda >= 3) est--;
      if (i.aciertos * 3 < n.cuestionario.length * 2) est--;
      est = Math.max(1, est);
      let xp = Math.round((n.xp * est) / 3) + 10 * i.aciertos - i.xpPistas;
      const rep = e.intentos.some((x) => x.nivel === i.nivel && x.estado === 'completado');
      if (rep) xp = Math.round(xp * 0.25);
      xp = Math.max(0, xp);
      Object.assign(i, { estado: 'completado', estrellas: est, xp });
      const u = e.usuario!;
      u.xp += xp;
      const hoy = hoyLima();
      const ayer = new Date(Date.parse(hoy) - 86_400_000).toISOString().slice(0, 10);
      if (e.ultimoDia !== hoy) u.racha = e.ultimoDia === ayer ? u.racha + 1 : 1;
      e.ultimoDia = hoy;
      e.rachaMax = Math.max(e.rachaMax, u.racha);
      // Insignias (misma lógica que fn_otorgar_insignias).
      const comp = e.intentos.filter((x) => x.estado === 'completado');
      const mejores = new Map<string, number>();
      for (const x of comp) mejores.set(x.nivel, Math.max(mejores.get(x.nivel) ?? 0, x.estrellas ?? 0));
      const m: Record<string, number> = {
        niveles_completados: mejores.size,
        sin_pistas: comp.filter((x) => x.ayudas.length === 0).length,
        racha: e.rachaMax,
        estrellas_totales: [...mejores.values()].reduce((t, v) => t + v, 0),
        xp_total: u.xp,
        cuestionarios_perfectos: comp.filter((x) => x.aciertos === this.nivel(x.nivel).cuestionario.length).length,
      };
      const nuevas = juegoLocal.insignias.filter((b) => (m[b.tipo!] ?? 0) >= b.umbral! && !e.logros.some((l) => l.codigo === b.codigo));
      for (const b of nuevas) e.logros.push({ codigo: b.codigo, fecha: new Date().toISOString() });
      return { estrellas: est, xp_obtenido: xp, xp_total: u.xp, racha: u.racha, es_repeticion: rep, insignias_nuevas: nuevas };
    });
  }

  async quimi(q: string, nivel?: string, paso?: number) {
    const palabras = sinTildes(q).split(/\W+/).filter((w) => w.length > 3);
    const terminos = juegoLocal.glosario
      .map(([termino, definicion]) => {
        const t = sinTildes(termino);
        const d = sinTildes(definicion);
        const relevancia = palabras.reduce((s, w) => s + (t.includes(w.slice(0, -1)) ? 1 : 0) + (d.includes(w.slice(0, -1)) ? 0.2 : 0), 0);
        return { termino, definicion, relevancia };
      })
      .filter((t) => t.relevancia > 0)
      .sort((a, b) => b.relevancia - a.relevancia)
      .slice(0, 3);
    const concepto = nivel && paso ? this.nivel(nivel).pasos[paso - 1]?.concepto : undefined;
    const mensaje = terminos.length
      ? `Esto te puede ayudar: ${terminos[0].termino.toLowerCase()} — ${terminos[0].definicion}`
      : 'No encontré ese término en mi glosario. Prueba con otras palabras o abre una pista del paso: la primera cuesta poca XP.';
    return { mensaje, terminos, concepto };
  }

  async aulas(): Promise<Aula[]> { return aulasDemo(this.yoSync()); }
  async crearAula(nombre:string, grado:number): Promise<Aula> { return crearAulaDemo(this.yoSync(),nombre,grado); }
  async unirse(codigo: string) { return unirseDemo(this.yoSync(),codigo); }
  async detalleAula(id:number) { return detalleAulaDemo(this.yoSync(),id); }
  async dashboard(): Promise<Dashboard> {
    return { ...(dashboardDemo as unknown as Dashboard), estudiantes: estudiantesDemo() };
  }
  async eventos() { /* en modo demo no se envía telemetría */ }
}

/** URL de la API definida en el build (vacía ⇒ modo demo). */
export const API_URL = (import.meta.env?.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/** Elige la fuente según la configuración y la preferencia guardada. */
export function crearFuente(): Fuente {
  const forzarDemo = leer('arc:modo') === 'demo';
  return API_URL && !forzarDemo ? new FuenteApi(API_URL) : new FuenteDemo();
}

/* -------------------- estudiantes registrados (modo demo) -------------------- */

/** Niveles de la misión de menor orden (la «misión 1»). */
function nivelesMision1(): string[] {
  const m1 = [...juegoLocal.misiones].sort((a, b) => a.orden - b.orden)[0];
  return juegoLocal.niveles.filter((n) => n.mision === m1?.codigo).map((n) => n.codigo);
}

/** Estudiantes de ejemplo (mismos de 902-datos-demo.sql) + cuentas registradas en este navegador. */
function estudiantesDemo(): EstudianteDashboard[] {
  const m1 = nivelesMision1();
  const filas: EstudianteDashboard[] = DEMO_ESTUDIANTES.map(([nombre, xp, niveles], i) => ({
    id: 100 + i, nombre, email: `e${String(i + 1).padStart(2, '0')}@demo.arc.pe`, grado: 3, xp,
    registrado: '2026-11-07T15:00:00.000Z', niveles_completados: niveles,
    mision1_iniciados: Math.min(niveles + 1, m1.length), mision1_completados: Math.min(niveles, m1.length), mision1_total: m1.length,
    ultima_actividad: niveles ? '2026-11-20T15:00:00.000Z' : null,
  }));
  try {
    for (let k = 0; k < localStorage.length; k++) {
      const clave = localStorage.key(k);
      if (!clave?.startsWith('arc:demo:cuenta:')) continue;
      const e = JSON.parse(localStorage.getItem(clave) ?? 'null') as EstadoLocal | null;
      if (!e?.usuario || e.usuario.rol !== 'estudiante') continue;
      const hechos = new Set(e.intentos.filter((i) => i.estado === 'completado').map((i) => i.nivel));
      const tocados = new Set(e.intentos.map((i) => i.nivel));
      filas.push({
        id: e.usuario.id, nombre: e.usuario.nombre, email: e.usuario.email, grado: e.usuario.grado, xp: e.usuario.xp,
        registrado: new Date(e.usuario.id > 1e12 ? e.usuario.id : Date.now()).toISOString(),
        niveles_completados: hechos.size,
        mision1_iniciados: m1.filter((c) => tocados.has(c)).length,
        mision1_completados: m1.filter((c) => hechos.has(c)).length,
        mision1_total: m1.length,
        ultima_actividad: e.intentos.map((i) => i.iniciado).sort().at(-1) ?? null,
      });
    }
  } catch { /* almacenamiento bloqueado: solo los de ejemplo */ }
  return filas.sort((a, b) => b.registrado.localeCompare(a.registrado));
}

/** [nombre, xp, niveles completados] de las cuentas de ejemplo e01…e12. */
const DEMO_ESTUDIANTES: Array<[string, number, number]> = [
  ['Valeria Quispe', 790, 5],
  ['Mateo Mamani', 1143, 7],
  ['Camila Flores', 995, 6],
  ['Thiago Condori', 260, 2],
  ['Luciana Huamán', 1002, 7],
  ['Santiago Ramos', 168, 3],
  ['Ariana Chura', 1045, 6],
  ['Joaquín Ticona', 580, 4],
  ['Fernanda Apaza', 1030, 7],
  ['Diego Vargas', 1080, 6],
  ['Isabella Cutipa', 1305, 7],
  ['Gael Pari', 785, 5],
];

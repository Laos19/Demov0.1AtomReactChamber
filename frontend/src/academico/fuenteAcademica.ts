import type { Fuente,Usuario } from '../data/tipos';
import {FuenteApi} from '../data/fuente';
import {aulasDemo,miembrosDemo} from './demoAulas';
import {errorFormatoCorreo,normalizarCorreo,sugerirCorreo,type VerificacionCorreo} from '../../../backend/src/correo/formato';
import {UNIDADES,conUnidad,validarUnidades,validarDefinicion,publicacionEstudiante,validarInicio,segundosIntento,evaluar,type Unidad,type Practica,type Asignacion,type Intento,type Definicion,type PanelAcademico,type DetalleAcademico,type Publicar,type Tarea,type Evidencia} from '../../../backend/src/academico/modelo';

interface Estado { planes:Record<number,Unidad[]>; practicas:Array<Practica&{docenteId:number}>; asignaciones:Asignacion[]; intentos:Intento[] }
const KEY='arc:academico:v1';
const leer=():Estado=>{const data=localStorage.getItem(KEY);return data?JSON.parse(data):{planes:{},practicas:[],asignaciones:[],intentos:[]};};
const mutar=<T>(fn:(s:Estado)=>T):T=>{const s=leer(),r=fn(s);localStorage.setItem(KEY,JSON.stringify(s));return r;};
const fecha=()=>new Date().toISOString();
const id=()=>crypto.randomUUID();
export interface FuenteAcademica {
  panel():Promise<PanelAcademico>;
  plan(u:Unidad[]):Promise<{unidades:Unidad[]}>;
  guardar(d:Definicion, id?:string):Promise<Practica>;
  publicar(p:Publicar):Promise<Asignacion>;
  seguimiento(id:string):Promise<DetalleAcademico>;
  tareas():Promise<Tarea[]>;
  iniciar(asignacionId:string):Promise<Intento>;
  entregar(intentoId:string,evidencia:Evidencia):Promise<Intento>;
  /** true si el servidor envía el correo; false en la demo sin servidor (se usa el programa de correo del equipo). */
  readonly envioDirecto:boolean;
  verificarCorreo(correo:string):Promise<VerificacionCorreo>;
  enviarInforme(correo:string,aulaId:number|null):Promise<{enviado:boolean;correo:string}>;
}
export function academico(f:Fuente,u:Usuario):FuenteAcademica{
  if(f instanceof FuenteApi)return {
    panel:()=>f.req('GET','/academico/panel'),
    plan:(unidades)=>f.req('POST','/academico/plan',unidades),
    guardar:(definicion,id)=>f.req('POST','/academico/practicas',{id,definicion}),
    publicar:p=>f.req('POST','/academico/publicar',p),
    seguimiento:id=>f.req('GET','/academico/seguimiento/'+id),
    tareas:()=>f.req('GET','/academico/tareas'),
    iniciar:asignacionId=>f.req('POST','/academico/iniciar',{asignacionId}),
    entregar:(intentoId,evidencia)=>f.req('POST','/academico/entregar',{intentoId,evidencia}),
    envioDirecto:true,
    verificarCorreo:correo=>f.req('POST','/academico/correo/verificar',{correo}),
    enviarInforme:(correo,aulaId)=>f.req('POST','/academico/informe-director',{correo,aulaId}),
  };
  const docente=()=>{if(u.rol==='estudiante')throw Error('Acceso exclusivo del docente.');};
  const estudiante=()=>{if(u.rol!=='estudiante')throw Error('Acceso exclusivo del estudiante.');};
  const unidades=(s:Estado)=>s.planes[u.id]??structuredClone(UNIDADES);
  const asignacion=(s:Estado,aid:string)=>{
    const a=s.asignaciones.find(x=>x.id===aid&&aulasDemo(u).some(t=>t.id===x.aulaId));if(!a)throw Error('No tienes acceso a esta actividad.');return a;
  };
  return {
    envioDirecto:false,
    // Sin servidor no hay consulta DNS: solo se comprueba el formato.
    async verificarCorreo(c){docente();const correo=normalizarCorreo(c),e=errorFormatoCorreo(correo),sugerencia=sugerirCorreo(correo)??undefined;
      return e?{estado:'invalido',correo,motivo:e}:{estado:'valido',correo,motivo:sugerencia?'El dominio parece mal escrito. En la demo sin servidor no se comprueba si existe.':'Formato correcto. En la demo sin servidor no se comprueba el dominio.',...(sugerencia?{sugerencia}:{})};},
    async enviarInforme(){throw Error('La demo sin servidor no envía correos directamente.');},
    async panel(){docente();const s=leer();return {unidades:unidades(s),practicas:s.practicas.filter(p=>p.docenteId===u.id),asignaciones:s.asignaciones.filter(a=>a.docenteId===u.id)};},
    async plan(us){docente();return mutar(s=>({unidades:s.planes[u.id]=validarUnidades(us)}));},
    async guardar(d,pid){docente();d=validarDefinicion(d);return mutar(s=>{
      d=conUnidad(d,unidades(s));
      if(pid){const p=s.practicas.find(x=>x.id===pid&&x.docenteId===u.id);if(!p)throw Error('Práctica no encontrada.');p.definicion=d;p.version++;return p;}
      const p={id:id(),docenteId:u.id,definicion:d,creada:fecha(),version:1};s.practicas.unshift(p);return p;
    });},
    async publicar(p){docente();return mutar(s=>{
      const practica=s.practicas.find(x=>x.id===p.practicaId&&x.docenteId===u.id);
      const aula=aulasDemo(u).find(x=>x.id===p.aulaId);
      if(!practica||!aula)throw Error('Selecciona una práctica y un aula propias.');
      if(p.vence&&(!Number.isFinite(Date.parse(p.vence))||Date.parse(p.vence)<=Date.now()))throw Error('Selecciona una fecha futura.');
      const a:Asignacion={id:id(),practicaId:practica.id,version:practica.version,definicion:conUnidad(practica.definicion,unidades(s)),aulaId:aula.id,aulaNombre:aula.nombre,docenteId:u.id,vence:p.vence,publicada:fecha()};s.asignaciones.unshift(a);return a;
    });},
    async seguimiento(aid){docente();const s=leer(),a=s.asignaciones.find(x=>x.id===aid&&x.docenteId===u.id);if(!a)throw Error('No tienes acceso a esta evaluación.');
      const ints=s.intentos.filter(i=>i.asignacionId===aid),miembros=miembrosDemo(u,a.aulaId);
      for(const i of ints)if(!miembros.some(m=>m.id===i.estudianteId))miembros.push({id:i.estudianteId,nombre:i.nombre});
      return {asignacion:a,filas:miembros.map(m=>({...m,intentos:ints.filter(i=>i.estudianteId===m.id)}))};},
    async tareas(){estudiante();const s=leer();return s.asignaciones.filter(a=>aulasDemo(u).some(t=>t.id===a.aulaId)).map(a=>({asignacion:publicacionEstudiante(a),intentos:s.intentos.filter(i=>i.asignacionId===a.id&&i.estudianteId===u.id)}));},
    async iniciar(aid){estudiante();return mutar(s=>{
      const a=asignacion(s,aid),prev=s.intentos.filter(i=>i.asignacionId===aid&&i.estudianteId===u.id);
      const activo=prev.find(i=>!i.finalizado&&Date.now()-Date.parse(i.iniciado)<=a.definicion.minutos*60000&&(!a.vence||Date.parse(a.vence)>=Date.now()));
      if(activo)return activo;validarInicio(a,prev);
      const i:Intento={id:id(),asignacionId:aid,estudianteId:u.id,nombre:u.nombre,iniciado:fecha(),finalizado:null,resultado:null,evidencia:null};s.intentos.push(i);return i;
    });},
    async entregar(iid,e){estudiante();return mutar(s=>{
      const i=s.intentos.find(x=>x.id===iid&&x.estudianteId===u.id);if(!i)throw Error('Intento no encontrado.');if(i.finalizado)return i;
      const a=asignacion(s,i.asignacionId),seg=segundosIntento(i,a);i.resultado=evaluar(a.definicion,e,seg);i.evidencia=structuredClone(e);i.finalizado=fecha();return i;
    });},
  };
}

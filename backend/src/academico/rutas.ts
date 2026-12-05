import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { HttpError } from '../errors.js';
import { UNIDADES, conUnidad, validarUnidades, validarDefinicion, publicacionEstudiante, validarInicio, segundosIntento, evaluar,
  type Unidad,type Definicion,type Practica,type Asignacion,type Intento,type PanelAcademico,type DetalleAcademico,type Tarea,type Evidencia,type Publicar } from './modelo.js';

import { construirInforme, informeCSV, informeHTML, informeTexto } from './informe.js';
import { verificarCorreo } from '../correo/verificar.js';
import { sinConfigurar } from '../correo/Mailer.js';

const bad=(m:string)=>new HttpError(400,m,'VALIDACION');
const deny=()=>new HttpError(403,'No tienes acceso a este recurso','PROHIBIDO');
const uuid=(id:unknown):string=>{if(typeof id!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))throw bad('Identificador inválido.');return id;};
const check=<T>(fn:()=>T):T=>{try{return fn();}catch(e){throw bad((e as Error).message);}};
const colsA='e.id,e.practica_id AS "practicaId",e.version,e.definicion,e.aula_id AS "aulaId",a.nombre AS "aulaNombre",e.docente_id AS "docenteId",e.vence,e.publicada';
const colsI='i.id,i.evaluacion_id AS "asignacionId",i.estudiante_id AS "estudianteId",u.nombre,i.iniciado,i.finalizado,i.resultado,i.evidencia';

export async function rutasAcademicas(app:FastifyInstance) {
  const {db}=app.servicios;
  const doc={onRequest:[app.requiereRol('docente','admin')],schema:{tags:['academico'],security:[{bearerAuth:[]}]}};
  const est={onRequest:[app.requiereRol('estudiante')],schema:{tags:['academico'],security:[{bearerAuth:[]}]}};
  const plan=async(uid:number)=>(await db.query<{unidades:Unidad[]}>('SELECT unidades FROM plan_academico WHERE docente_id=$1',[uid]))[0]?.unidades??UNIDADES;

  app.get('/academico/panel',doc,async(req):Promise<PanelAcademico>=>{
    const id=req.user.sub;
    const [unidades,practicas,asignaciones]=await Promise.all([plan(id),
      db.query<Practica>('SELECT id,definicion,creada,version FROM practica_docente WHERE docente_id=$1 ORDER BY creada DESC',[id]),
      db.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id WHERE e.docente_id=$1 ORDER BY publicada DESC',[id])]);
    return {unidades,practicas,asignaciones};
  });
  app.post('/academico/plan',doc,async(req)=>{
    const u=check(()=>validarUnidades(req.body as Unidad[]));
    await db.query('INSERT INTO plan_academico(docente_id,unidades) VALUES($1,$2::jsonb) ON CONFLICT(docente_id) DO UPDATE SET unidades=excluded.unidades,actualizado_en=now()',[req.user.sub,JSON.stringify(u)]);
    return {unidades:u};
  });
  app.post('/academico/practicas',doc,async(req)=>{
    const b=req.body as {id?:string;definicion:Definicion};
    const unidades=await plan(req.user.sub);
    const d=check(()=>conUnidad(validarDefinicion(b?.definicion),unidades));
    const p=b.id
      ?(await db.query<Practica>('UPDATE practica_docente SET definicion=$1::jsonb,version=version+1 WHERE id=$2 AND docente_id=$3 RETURNING id,definicion,version,creada',[JSON.stringify(d),uuid(b.id),req.user.sub]))[0]
      :(await db.query<Practica>('INSERT INTO practica_docente(id,docente_id,definicion) VALUES($1,$2,$3::jsonb) RETURNING id,definicion,version,creada',[randomUUID(),req.user.sub,JSON.stringify(d)]))[0];
    if(!p)throw deny();return p;
  });
  app.post('/academico/publicar',doc,async(req)=>{
    const b=req.body as Publicar;
    const id=uuid(b?.practicaId);
    if(!Number.isInteger(b.aulaId)||b.vence!==null&&(typeof b.vence!=='string'||!Number.isFinite(Date.parse(b.vence))||Date.parse(b.vence)<=Date.now()))throw bad('Selecciona aula y fecha futura.');
    const [p]=await db.query<Practica>('SELECT * FROM practica_docente WHERE id=$1 AND docente_id=$2',[id,req.user.sub]);
    if(!p)throw deny();
    const [a]=await db.query<{nombre:string}>('SELECT nombre FROM aula WHERE id=$1 AND docente_id=$2',[b.aulaId,req.user.sub]);
    if(!a)throw deny();
    const pubId=randomUUID();
    const unidades=await plan(req.user.sub);
    const snapshot=check(()=>conUnidad(p.definicion,unidades));
    await db.query('INSERT INTO evaluacion_aula(id,practica_id,version,docente_id,aula_id,definicion,vence) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)',[pubId,id,p.version,req.user.sub,b.aulaId,JSON.stringify(snapshot),b.vence]);
    return (await db.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id WHERE e.id=$1',[pubId]))[0];
  });
  const detalleDe=async(a:Asignacion):Promise<DetalleAcademico>=>{
    const [roster,intentos]=await Promise.all([
      db.query<{id:number;nombre:string}>('SELECT u.id,u.nombre FROM matricula m JOIN usuario u ON u.id=m.estudiante_id WHERE m.aula_id=$1 ORDER BY u.nombre',[a.aulaId]),
      db.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.evaluacion_id=$1 ORDER BY i.iniciado',[a.id])]);
    // Conservar entregas de estudiantes que ya no están matriculados.
    for(const i of intentos)if(!roster.some(r=>r.id===i.estudianteId))roster.push({id:i.estudianteId,nombre:i.nombre});
    return {asignacion:a,filas:roster.map(r=>({...r,intentos:intentos.filter(i=>i.estudianteId===r.id)}))};
  };
  app.get('/academico/seguimiento/:id',doc,async(req):Promise<DetalleAcademico>=>{
    const id=uuid((req.params as {id:string}).id);
    const [a]=await db.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id WHERE e.id=$1 AND e.docente_id=$2',[id,req.user.sub]);
    if(!a)throw deny();
    return detalleDe(a);
  });
  /** Comprueba el formato del correo y que su dominio exista y reciba mensajes. */
  app.post('/academico/correo/verificar',{...doc,config:{rateLimit:{max:30,timeWindow:'1 minute'}}},async(req)=>
    verificarCorreo(String((req.body as {correo?:unknown})?.correo??''),app.servicios.dns));
  /** Envía al director el informe con todas las notas y estadísticas de un aula o de todas las aulas del docente. */
  app.post('/academico/informe-director',{...doc,config:{rateLimit:{max:5,timeWindow:'10 minutes'}}},async(req)=>{
    const {mailer,dns}=app.servicios;
    if(!mailer.configurado)throw sinConfigurar();
    const b=req.body as {correo?:unknown;aulaId?:unknown};
    const aulaId=b?.aulaId===null||b?.aulaId===undefined||b?.aulaId===''?null:Number(b.aulaId);
    if(aulaId!==null&&!Number.isInteger(aulaId))throw bad('Aula inválida.');
    const v=await verificarCorreo(String(b?.correo??''),dns);
    if(v.estado==='invalido')throw new HttpError(422,v.motivo,'CORREO_INVALIDO');
    if(v.estado==='no_verificable')throw new HttpError(503,v.motivo,'CORREO_NO_VERIFICABLE');
    const asigs=await db.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id WHERE e.docente_id=$1 AND ($2::int IS NULL OR e.aula_id=$2) ORDER BY a.nombre,e.publicada',[req.user.sub,aulaId]);
    if(!asigs.length)throw bad(aulaId===null?'Aún no tienes actividades publicadas para informar.':'Esta aula no tiene actividades publicadas.');
    const detalles=await Promise.all(asigs.map(detalleDe));
    const [yo]=await db.query<{nombre:string;email:string}>('SELECT nombre,email FROM usuario WHERE id=$1',[req.user.sub]);
    const alcance=aulaId===null?'Todas mis aulas':asigs[0].aulaNombre;
    const informe=construirInforme(detalles,yo?.nombre??req.user.nombre,alcance);
    const hoy=new Date().toLocaleDateString('es-PE',{timeZone:'America/Lima'});
    await mailer.enviar({
      para:v.correo,responderA:yo?.email,
      asunto:'Informe de rendimiento · '+alcance+' · '+hoy,
      html:informeHTML(informe),texto:informeTexto(informe),
      adjuntos:[{nombre:'notas-'+hoy.replace(/\//g,'-')+'.csv',contenido:informeCSV(informe),tipo:'text/csv; charset=utf-8'}],
    });
    req.log.info({docente:req.user.sub,aulaId,actividades:asigs.length},'informe enviado al director');
    return {enviado:true,correo:v.correo,global:informe.global};
  });
  app.get('/academico/tareas',est,async(req):Promise<Tarea[]>=>{
    const [asigs,intentos]=await Promise.all([
      db.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id JOIN matricula m ON m.aula_id=e.aula_id WHERE m.estudiante_id=$1 ORDER BY e.publicada DESC',[req.user.sub]),
      db.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.estudiante_id=$1 ORDER BY i.iniciado',[req.user.sub])]);
    return asigs.map(a=>({asignacion:publicacionEstudiante(a),intentos:intentos.filter(i=>i.asignacionId===a.id)}));
  });
  app.post('/academico/iniciar',est,async(req)=>{
    const id=uuid((req.body as {asignacionId:string})?.asignacionId),uid=req.user.sub;
    return db.tx(async c=>{
      const {rows:[a]}=await c.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id JOIN matricula m ON m.aula_id=e.aula_id WHERE e.id=$1 AND m.estudiante_id=$2 FOR UPDATE OF e',[id,uid]);
      if(!a)throw deny();
      const {rows:prev}=await c.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.evaluacion_id=$1 AND i.estudiante_id=$2 ORDER BY i.iniciado',[id,uid]);
      const vigente=prev.find(i=>!i.finalizado&&Date.now()-new Date(i.iniciado).getTime()<=a.definicion.minutos*60000&&(!a.vence||new Date(a.vence).getTime()>=Date.now()));
      if(vigente)return vigente;
      check(()=>validarInicio(a,prev));
      const intentoId=randomUUID();
      await c.query('INSERT INTO entrega_academica(id,evaluacion_id,estudiante_id) VALUES($1,$2,$3)',[intentoId,id,uid]);
      return (await c.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.id=$1',[intentoId])).rows[0];
    });
  });
  app.post('/academico/entregar',est,async(req)=>{
    const b=req.body as {intentoId:string;evidencia:Evidencia};const id=uuid(b?.intentoId);
    return db.tx(async c=>{
      const {rows:[i]}=await c.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.id=$1 AND i.estudiante_id=$2 FOR UPDATE OF i',[id,req.user.sub]);
      if(!i)throw deny();if(i.finalizado)return i;
      const {rows:[a]}=await c.query<Asignacion>('SELECT '+colsA+' FROM evaluacion_aula e JOIN aula a ON a.id=e.aula_id JOIN matricula m ON m.aula_id=e.aula_id WHERE e.id=$1 AND m.estudiante_id=$2',[i.asignacionId,req.user.sub]);
      if(!a)throw deny();
      const seg=check(()=>segundosIntento(i,a));
      const resultado=check(()=>evaluar(a.definicion,b.evidencia,seg));
      await c.query('UPDATE entrega_academica SET finalizado=now(),evidencia=$1::jsonb,resultado=$2::jsonb WHERE id=$3',[JSON.stringify(b.evidencia),JSON.stringify(resultado),id]);
      return (await c.query<Intento>('SELECT '+colsI+' FROM entrega_academica i JOIN usuario u ON u.id=i.estudiante_id WHERE i.id=$1',[id])).rows[0];
    });
  });
}

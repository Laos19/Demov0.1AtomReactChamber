import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Mail,Send,CheckCircle2,XCircle,AlertTriangle,Loader2,FileDown} from 'lucide-react';
import {Dialogo} from './Dialogo';
import {Aviso,Cargando} from '../componentes/ui';
import type {Aula} from '../data/tipos';
import type {FuenteAcademica} from './fuenteAcademica';
import type {Asignacion} from '../../../backend/src/academico/modelo';
import {construirInforme,informeCSV,informeTexto,type Informe,type Logro} from '../../../backend/src/academico/informe';
import type {VerificacionCorreo} from '../../../backend/src/correo/formato';

const CLAVE='arc:correo-director';
const mini='btn btn-secundario text-sm';
const nf=(n:number|null)=>n===null?'—':n.toFixed(2);
const COLOR:Record<Logro,string>={AD:'bg-exito',A:'bg-cobre',B:'bg-calcio',C:'bg-peligro'};

/** Diálogo para enviar al director un informe con todas las notas, estadísticas y puntos débiles. */
export function InformeDirector({api,asignaciones,aulas,docente,cerrar}:{api:FuenteAcademica;asignaciones:Asignacion[];aulas:Aula[];docente:string;cerrar:()=>void}){
  const [correo,setCorreo]=useState(()=>localStorage.getItem(CLAVE)??'');
  const [aulaId,setAulaId]=useState<number|null>(null);
  const [verif,setVerif]=useState<VerificacionCorreo|null>(null),[verificando,setVerificando]=useState(false);
  const [informe,setInforme]=useState<Informe|null>(null),[cargando,setCargando]=useState(true);
  const [enviando,setEnviando]=useState(false),[error,setError]=useState(''),[exito,setExito]=useState('');
  const ultimoVerificado=useRef('');

  const aulasConActividad=aulas.filter(a=>asignaciones.some(x=>x.aulaId===a.id));
  const alcance=aulaId===null?'Todas mis aulas':aulas.find(a=>a.id===aulaId)?.nombre??'Aula';

  // Vista previa: el mismo cálculo que hace el servidor para el correo.
  useEffect(()=>{
    let vivo=true;setCargando(true);setError('');
    const lista=asignaciones.filter(a=>aulaId===null||a.aulaId===aulaId);
    Promise.all(lista.map(a=>api.seguimiento(a.id)))
      .then(ds=>{if(vivo)setInforme(construirInforme(ds,docente,alcance));})
      .catch(e=>{if(vivo)setError((e as Error).message);})
      .finally(()=>{if(vivo)setCargando(false);});
    return()=>{vivo=false;};
  },[api,asignaciones,aulaId,docente,alcance]);

  const verificar=async(valor=correo):Promise<VerificacionCorreo|null>=>{
    const c=valor.trim();if(!c){setVerif(null);return null;}
    if(c===ultimoVerificado.current&&verif)return verif;
    setVerificando(true);
    try{const v=await api.verificarCorreo(c);ultimoVerificado.current=c;setVerif(v);return v;}
    catch(e){setVerif({estado:'no_verificable',correo:c,motivo:(e as Error).message});return null;}
    finally{setVerificando(false);}
  };
  const cambiarCorreo=(v:string)=>{setCorreo(v);setVerif(null);setExito('');ultimoVerificado.current='';};

  const enviar=async(e:FormEvent)=>{
    e.preventDefault();setError('');setExito('');
    const v=await verificar();
    if(!v||v.estado!=='valido'||!informe)return;
    localStorage.setItem(CLAVE,v.correo);
    if(!api.envioDirecto){
      // Demo sin servidor: descarga el CSV y abre el programa de correo con el resumen escrito.
      const u=URL.createObjectURL(new Blob([informeCSV(informe)],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=u;a.download='notas-informe.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
      const cuerpo=informeTexto(informe).slice(0,1800);
      window.location.href='mailto:'+encodeURIComponent(v.correo)+'?subject='+encodeURIComponent('Informe de rendimiento · '+alcance)+'&body='+encodeURIComponent(cuerpo);
      setExito('Se abrió tu programa de correo con el resumen y se descargó el archivo de notas. Adjúntalo antes de enviar.');
      return;
    }
    setEnviando(true);
    try{const r=await api.enviarInforme(v.correo,aulaId);setExito('Informe enviado a '+r.correo+'. El director lo recibirá en unos minutos (revisa también la carpeta de spam).');}
    catch(err){setError((err as Error).message);}
    finally{setEnviando(false);}
  };

  const g=informe?.global;
  const sinDatos=!cargando&&informe&&!informe.actividades.length;
  return <Dialogo titulo="Enviar informe al director" subtitulo="Notas de tus aulas, estadísticas de rendimiento y puntos débiles en un solo correo." cerrar={cerrar}>
    <form className="space-y-4" onSubmit={e=>void enviar(e)} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="etiqueta">Correo del director</span>
          <input className="campo" type="email" inputMode="email" autoComplete="email" placeholder="director@colegio.edu.pe" value={correo} required maxLength={254}
            onChange={e=>cambiarCorreo(e.target.value)} onBlur={()=>void verificar()} aria-describedby="estado-correo"/>
        </label>
        <label className="block"><span className="etiqueta">¿Qué aulas incluir?</span>
          <select className="campo" value={aulaId??''} onChange={e=>setAulaId(e.target.value?Number(e.target.value):null)}>
            <option value="">Todas mis aulas</option>{aulasConActividad.map(a=><option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </label>
      </div>
      <div id="estado-correo" aria-live="polite" className="min-h-6 text-sm">
        {verificando?<span className="flex items-center gap-2 text-tinta-suave"><Loader2 size={16} className="animate-spin"/>Comprobando el correo…</span>
        :verif?<div className="space-y-1">
          <span className={'flex items-center gap-2 font-bold '+(verif.estado==='valido'&&!verif.sugerencia?'text-exito':verif.estado==='invalido'?'text-peligro':'text-calcio')}>
            {verif.estado==='valido'&&!verif.sugerencia?<CheckCircle2 size={16}/>:verif.estado==='invalido'?<XCircle size={16}/>:<AlertTriangle size={16}/>}{verif.motivo}</span>
          {verif.sugerencia&&verif.sugerencia!==correo.trim()&&<button type="button" className="underline text-cobre font-bold" onClick={()=>{cambiarCorreo(verif.sugerencia!);void verificar(verif.sugerencia!);}}>¿Quisiste decir {verif.sugerencia}? Usar esta dirección</button>}
        </div>:<span className="text-tinta-suave">Al salir del campo comprobaremos que el correo exista.</span>}
      </div>

      {cargando?<Cargando texto="Preparando el informe…"/>:sinDatos?<Aviso>No hay actividades publicadas{aulaId!==null?' en esta aula':''}. Publica una actividad para poder informar notas.</Aviso>:informe&&g&&<>
        <section className="rounded-ficha border-2 border-linea p-4 space-y-3">
          <h3 className="font-bold">Vista previa · {alcance}</h3>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">{[['Promedio general',nf(g.promedio)],['Entregas',g.entregas+'/'+g.esperadas+' · '+g.tasaEntrega+'%'],['Aprobados',g.aprobados+' de '+(g.aprobados+g.desaprobados)],['En riesgo',informe.aulas.reduce((s,a)=>s+a.enRiesgo.length,0)]].map(([k,v])=><div className="rounded-lg bg-papel p-3" key={k}><p className="etiqueta">{k}</p><p className="lectura font-bold text-lg text-cobre">{v}</p></div>)}</div>
          <div className="space-y-1">{(['AD','A','B','C'] as Logro[]).map(l=>{const n=g.distribucion[l],t=g.entregas||1;return <div key={l} className="flex items-center gap-3 text-sm"><span className="w-8 font-bold">{l}</span><div className="flex-1 h-3 rounded bg-papel overflow-hidden"><div className={'h-full '+COLOR[l]} style={{width:n/t*100+'%'}}/></div><span className="lectura w-10 text-right">{n}</span></div>;})}</div>
        </section>
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="rounded-ficha border-2 border-peligro/40 p-4"><h3 className="font-bold text-peligro">Puntos débiles ({informe.debilidades.length})</h3>
            {informe.debilidades.length?<ul className="mt-2 space-y-1 text-sm list-disc pl-5">{informe.debilidades.slice(0,6).map(x=><li key={x}>{x}</li>)}{informe.debilidades.length>6&&<li className="text-tinta-suave">…y {informe.debilidades.length-6} más en el correo.</li>}</ul>:<p className="text-sm text-tinta-suave mt-2">No se detectan puntos débiles relevantes.</p>}
          </section>
          <section className="rounded-ficha border-2 border-exito/40 p-4"><h3 className="font-bold text-exito">Fortalezas ({informe.fortalezas.length})</h3>
            {informe.fortalezas.length?<ul className="mt-2 space-y-1 text-sm list-disc pl-5">{informe.fortalezas.slice(0,6).map(x=><li key={x}>{x}</li>)}</ul>:<p className="text-sm text-tinta-suave mt-2">Aún no hay datos suficientes.</p>}
          </section>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-papel border-y border-linea"><tr>{['Aula','Estudiantes','Actividades','Promedio','Entregas','En riesgo'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
          <tbody>{informe.aulas.map(a=><tr key={a.aula} className="border-b border-linea"><th scope="row" className="p-2">{a.aula}</th><td className="p-2 lectura">{a.estudiantes}</td><td className="p-2 lectura">{a.actividades}</td><td className="p-2 lectura font-bold">{nf(a.promedio)}</td><td className="p-2 lectura">{a.tasaEntrega}%</td><td className={'p-2 lectura '+(a.enRiesgo.length?'text-peligro font-bold':'')}>{a.enRiesgo.length}</td></tr>)}</tbody></table></div>
        <p className="text-xs text-tinta-suave">El correo incluye además las tablas por actividad y por estudiante, la lista de estudiantes en riesgo y un archivo CSV con todas las notas.</p>
      </>}

      {error&&<Aviso tipo="error">{error}</Aviso>}{exito&&<Aviso tipo="exito">{exito}</Aviso>}
      {!api.envioDirecto&&<Aviso>Estás en la demo sin servidor: se abrirá tu programa de correo con el resumen y se descargará el archivo de notas para que lo adjuntes.</Aviso>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primario" disabled={enviando||verificando||cargando||!informe?.actividades.length||!correo.trim()||verif?.estado==='invalido'}>
          {enviando?<Loader2 size={17} className="animate-spin"/>:api.envioDirecto?<Send size={17}/>:<Mail size={17}/>}{enviando?'Enviando…':api.envioDirecto?'Enviar informe':'Abrir en mi correo'}</button>
        {informe&&informe.actividades.length>0&&<button type="button" className={mini} onClick={()=>{const u=URL.createObjectURL(new Blob([informeCSV(informe)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='notas-informe.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}}><FileDown size={16}/>Descargar notas (CSV)</button>}
        <button type="button" className={mini} onClick={cerrar}>Cerrar</button>
      </div>
    </form>
  </Dialogo>;
}

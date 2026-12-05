import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {BookOpen,ClipboardList,BarChart3,Plus,Copy,ArrowUp,ArrowDown,FileDown,Send,Eye,Check,Save,FlaskConical,Play,Mail} from 'lucide-react';
import {Dialogo} from './Dialogo';
import {Simulador,type Registrar} from './Simuladores';
import {Aviso,Cargando} from '../componentes/ui';
import type {Aula,Usuario} from '../data/tipos';
import type {FuenteAcademica} from './fuenteAcademica';
import {ATOMOS,MOLECULAS,FASES,TIPOS,PLANTILLAS,PASOS,ETIQUETAS_EVENTO,MODALIDADES,modalidad,cambiarModalidad,escenarioDensidad,pasosEvaluables,validarDefinicion,evaluar,type ModalidadAcademica,type Evidencia,type PanelAcademico,type Unidad,type Definicion,type Practica,type DetalleAcademico,type Intento,type TipoPractica} from '../../../backend/src/academico/modelo';
import {exportarCSV,exportarExcel,exportarPDF,ultimo} from './reportes';
import {InformeDirector} from './InformeDirector';

const date=(d:string|null)=>d?new Date(d).toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'}):'Sin fecha límite';
const clone=<T,>(x:T)=>structuredClone(x);
const mini='btn btn-secundario text-sm';
const tabList=[{id:'plan',label:'Plan curricular',Icon:BookOpen},{id:'banco',label:'Banco de prácticas',Icon:ClipboardList},{id:'asignaciones',label:'Asignaciones',Icon:Send},{id:'seguimiento',label:'Seguimiento y reportes',Icon:BarChart3}] as const;
type Tab=typeof tabList[number]['id'];
export function Docente({api,usuario,aulas}:{api:FuenteAcademica;usuario:Usuario;aulas:Aula[]}){
  const [panel,setPanel]=useState<PanelAcademico|null>(null),[tab,setTab]=useState<Tab>('banco'),[error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[busy,setBusy]=useState(false);
  const [edicion,setEdicion]=useState<{id?:string;d:Definicion}|null>(null);
  const [publicar,setPublicar]=useState<Practica|null>(null),[aula,setAula]=useState<number>(aulas[0]?.id??0),[vence,setVence]=useState('');
  const [detalle,setDetalle]=useState<DetalleAcademico|null>(null),[selSeguimiento,setSelSeguimiento]=useState(''),[informe,setInforme]=useState(false);
  const cargar=useCallback(async()=>{try{setPanel(await api.panel());}catch(e){setError((e as Error).message);}},[api]);
  useEffect(()=>{void cargar();},[cargar]);
  const ejecutar=async(fn:()=>Promise<void>,exito:string)=>{setBusy(true);setError('');setMensaje('');try{await fn();await cargar();setMensaje(exito);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  const ver=async(id:string)=>{setError('');setTab('seguimiento');setSelSeguimiento(id);setDetalle(null);if(!id)return;try{setDetalle(await api.seguimiento(id));}catch(e){setError((e as Error).message);}};
  const plantilla=(d:Definicion)=>{if(!panel)return;const u=panel.unidades.find(x=>x.id===d.unidad)??panel.unidades[0];setEdicion({d:{...clone(d),unidad:u.id,tema:u.temas.includes(d.tema)?d.tema:u.temas[0]}});setPublicar(null);setTab('banco');setMensaje('');};
  const cambiarTab=(t:Tab)=>{setTab(t);setError('');setMensaje('');};
  if(!panel)return <>{error&&<Aviso tipo="error">{error}</Aviso>}<Cargando texto="Cargando espacio académico…"/></>;
  return <>
    <div className="grid gap-3 sm:grid-cols-3 mt-5">
      {[['Unidades curriculares',panel.unidades.length],['Prácticas en el banco',panel.practicas.length],['Actividades publicadas',panel.asignaciones.length]].map(([t,n])=><div className="panel p-4" key={t}><p className="etiqueta">{t}</p><p className="text-3xl font-bold lectura text-cobre">{n}</p></div>)}
    </div>
    <nav className="mt-6 flex flex-wrap gap-2" aria-label="Herramientas académicas">{tabList.map(({id,label,Icon})=><button type="button" key={id} className={'btn text-sm '+(tab===id?'btn-primario':'btn-secundario')} onClick={()=>cambiarTab(id)}><Icon size={17}/>{label}</button>)}</nav>
    {error&&<div className="mt-4"><Aviso tipo="error">{error}</Aviso></div>}{mensaje&&<div className="mt-4"><Aviso tipo="exito">{mensaje}</Aviso></div>}
    <div className="mt-5">
      {tab==='plan'&&<Plan unidades={panel.unidades} busy={busy} guardar={us=>ejecutar(async()=>{await api.plan(us);},'Plan curricular guardado.')}/>}
      {tab==='banco'&&<>
        {edicion?<Editor key={edicion.id??edicion.d.tipo+edicion.d.titulo} inicial={edicion.d} unidades={panel.unidades} busy={busy} editar={Boolean(edicion.id)} cancelar={()=>setEdicion(null)} guardar={d=>ejecutar(async()=>{await api.guardar(d,edicion.id);setEdicion(null);},'Práctica guardada en el banco.')}/>:<>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Crea tus propias prácticas</h2><p className="text-sm text-tinta-suave">Partir de una plantilla conserva el simulador y permite definir preguntas, objetivos y evaluación.</p></div><button className="btn btn-primario" onClick={()=>plantilla({...PLANTILLAS[0],titulo:'Nueva práctica'})}><Plus size={18}/> Nueva práctica</button></div>
          <div className="grid gap-3 mt-4 sm:grid-cols-2 xl:grid-cols-3">{PLANTILLAS.map(p=><article className="panel p-4 flex flex-col" key={p.tipo}><span className="etiqueta text-cobre">PLANTILLA · {MODALIDADES[modalidad(p)]} · {TIPOS[p.tipo]}</span><h3 className="mt-2 font-bold font-sans">{p.titulo}</h3><p className="mt-1 text-sm text-tinta-suave flex-1">{p.instrucciones}</p><button className={mini+' mt-4'} onClick={()=>plantilla(p)}>Usar plantilla</button></article>)}</div>
          <h2 className="mt-8 text-xl font-bold">Mis prácticas guardadas</h2>
          {panel.practicas.length===0?<div className="panel mt-3 p-5 text-tinta-suave">Todavía no tienes prácticas. Elige una plantilla para comenzar.</div>:<div className="mt-3 space-y-3">{panel.practicas.map(p=><article className="panel p-4 flex flex-wrap items-center justify-between gap-3" key={p.id}><div className="min-w-0"><span className="etiqueta">{MODALIDADES[modalidad(p.definicion)]} · {TIPOS[p.definicion.tipo]} · versión {p.version}</span><h3 className="font-sans font-bold break-words">{p.definicion.titulo}</h3><p className="text-sm text-tinta-suave">{panel.unidades.find(u=>u.id===p.definicion.unidad)?.titulo??'Unidad anterior'} / {p.definicion.tema} · {p.definicion.minutos} min</p></div><div className="flex flex-wrap gap-2"><button className={mini} onClick={()=>setEdicion({id:p.id,d:clone(p.definicion)})}>Editar</button><button className={mini} onClick={()=>plantilla({...p.definicion,titulo:p.definicion.titulo+' (copia)'})}><Copy size={15}/>Duplicar</button><button className="btn btn-primario text-sm" onClick={()=>{setPublicar(p);setAula(aulas[0]?.id??0);setVence('');}}><Send size={15}/>Asignar</button></div></article>)}</div>}
          {publicar&&<form className="panel mt-4 p-5 space-y-3 border-cobre" onSubmit={e=>{e.preventDefault();void ejecutar(async()=>{await api.publicar({practicaId:publicar.id,aulaId:aula,vence:vence?new Date(vence).toISOString():null});setPublicar(null);setTab('asignaciones');},'Actividad publicada para el aula.');}}><h3 className="font-bold">Publicar: {publicar.definicion.titulo}</h3><p className="text-sm text-tinta-suave">La publicación conserva esta versión de la práctica y su rúbrica, aunque edites el original más adelante.</p>
            <label className="block"><span className="etiqueta">Aula de destino</span><select className="campo" value={aula} onChange={e=>setAula(Number(e.target.value))} required><option value={0}>Seleccionar aula</option>{aulas.map(a=><option value={a.id} key={a.id}>{a.nombre}</option>)}</select></label>
            <label className="block"><span className="etiqueta">Fecha y hora límite (opcional)</span><input className="campo" type="datetime-local" value={vence} onChange={e=>setVence(e.target.value)}/></label>
            <div className="flex flex-wrap gap-2"><button className="btn btn-primario" disabled={busy||!aula}><Send size={16}/>Publicar</button><button type="button" className={mini} onClick={()=>setPublicar(null)}>Cancelar</button></div>{!aulas.length&&<Aviso>Crea un aula en la sección Aulas antes de publicar.</Aviso>}
          </form>}
        </>}
      </>}
      {tab==='asignaciones'&&<section><h2 className="text-xl font-bold">Actividades asignadas</h2><p className="text-sm text-tinta-suave">Cada publicación conserva la versión y la configuración original.</p>
        {panel.asignaciones.length===0?<div className="panel p-5 mt-4">No hay actividades publicadas.</div>:<div className="mt-4 space-y-3">{panel.asignaciones.map(a=><article className="panel p-4 flex flex-wrap justify-between items-center gap-3" key={a.id}><div><p className="etiqueta">{a.aulaNombre} · v{a.version}</p><h3 className="font-bold font-sans">{a.definicion.titulo}</h3><p className="text-sm text-tinta-suave">{MODALIDADES[modalidad(a.definicion)]} · {TIPOS[a.definicion.tipo]} · {date(a.vence)} · {a.definicion.intentos} intentos</p></div><button className="btn btn-primario text-sm" onClick={()=>void ver(a.id)}><Eye size={16}/> Ver resultados</button></article>)}</div>}
      </section>}
      {tab==='seguimiento'&&<section><div className="flex flex-wrap gap-4 items-end justify-between"><div><h2 className="text-xl font-bold">Seguimiento pedagógico</h2><p className="text-sm text-tinta-suave">Notas, intentos, secuencia, tiempo y consultas de ayuda.</p></div><label className="block min-w-[240px] flex-1 max-w-lg"><span className="etiqueta">Evaluación</span><select className="campo" value={selSeguimiento} onChange={e=>void ver(e.target.value)}><option value="">Seleccionar evaluación</option>{panel.asignaciones.map(a=><option key={a.id} value={a.id}>{a.definicion.titulo} · {a.aulaNombre}</option>)}</select></label>{selSeguimiento&&<button className={mini} onClick={()=>void ver(selSeguimiento)}>Actualizar</button>}<button type="button" className="btn btn-primario text-sm" disabled={!panel.asignaciones.length} title={panel.asignaciones.length?undefined:'Publica una actividad para poder informar notas'} onClick={()=>setInforme(true)}><Mail size={16}/> Enviar informe al director</button></div>
        {detalle?<Seguimiento d={detalle} docente={usuario.nombre}/>:selSeguimiento&&!error?<Cargando/>:<div className="panel mt-4 p-5 text-tinta-suave">Selecciona una actividad publicada para consultar sus resultados y generar actas.</div>}
      </section>}
    </div>
    {informe&&<InformeDirector api={api} asignaciones={panel.asignaciones} aulas={aulas} docente={usuario.nombre} cerrar={()=>setInforme(false)}/>}
  </>;
}
function Plan({unidades,busy,guardar}:{unidades:Unidad[];busy:boolean;guardar:(u:Unidad[])=>void}){
  const [us,setUs]=useState(()=>clone(unidades));
  const move=(i:number,delta:number)=>{const out=[...us],j=i+delta;if(j<0||j>=out.length)return;[out[i],out[j]]=[out[j],out[i]];setUs(out);};
  const change=(i:number,d:Partial<Unidad>)=>setUs(us.map((u,k)=>i===k?{...u,...d}:u));
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();guardar(us.map(u=>({...u,temas:u.temas.map(t=>t.trim()).filter(Boolean)})));}}>
    <div className="flex flex-wrap justify-between items-center gap-3"><div><h2 className="text-xl font-bold">Plan de química</h2><p className="text-sm text-tinta-suave">Orden de enseñanza editable. Las publicaciones anteriores conservan su contenido.</p></div><button type="submit" className="btn btn-primario" disabled={busy}><Save size={17}/> Guardar plan</button></div>
    {us.map((u,i)=><section className="panel p-4" key={u.id}><div className="flex gap-3 items-start"><span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-lg bg-cobre font-bold text-white lectura">{String(i+1).padStart(2,'0')}</span><div className="flex-1 space-y-2"><label className="block"><span className="etiqueta">Unidad</span><input className="campo" required value={u.titulo} maxLength={120} onChange={e=>change(i,{titulo:e.target.value})}/></label><label className="block"><span className="etiqueta">Temas (uno por línea)</span><textarea rows={Math.max(2,u.temas.length)} className="campo" required value={u.temas.join('\n')} onChange={e=>change(i,{temas:e.target.value.split('\n')})}/></label></div><div className="flex flex-col gap-2"><button className={mini} type="button" disabled={i===0} onClick={()=>move(i,-1)} aria-label={'Subir unidad '+(i+1)}><ArrowUp size={17}/></button><button className={mini} type="button" disabled={i===us.length-1} onClick={()=>move(i,1)} aria-label={'Bajar unidad '+(i+1)}><ArrowDown size={17}/></button><button type="button" className={mini} disabled={us.length===1} onClick={()=>setUs(us.filter((_,j)=>j!==i))} aria-label={'Quitar unidad '+(i+1)}>×</button></div></div></section>)}
    <button type="button" className={mini} onClick={()=>setUs([...us,{id:crypto.randomUUID(),titulo:'Nueva unidad',temas:['Nuevo tema']}])}><Plus size={17}/> Añadir unidad</button>
  </form>;
}
function Editor({inicial,unidades,busy,editar,guardar,cancelar}:{inicial:Definicion;unidades:Unidad[];busy:boolean;editar:boolean;guardar:(d:Definicion)=>void;cancelar:()=>void}){
  const [d,setD]=useState(()=>cambiarModalidad(clone(inicial),modalidad(inicial)));
  const [previo,setPrevio]=useState<Definicion|null>(null),[errorPrevia,setErrorPrevia]=useState('');
  const [recuerdo,setRecuerdo]=useState<Definicion|null>(inicial.tipo!=='teoria'?clone(inicial):null);
  const [preguntasGuardadas,setPreguntasGuardadas]=useState(()=>clone(inicial.preguntas));
  const u=unidades.find(u=>u.id===d.unidad)??unidades[0];
  const modo=modalidad(d),sim=escenarioDensidad(d),evaluables=pasosEvaluables(d);
  const update=(p:Partial<Definicion>)=>setD(prev=>({...prev,...p}));
  const cambiarModo=(m:ModalidadAcademica)=>{
    if(m===modo)return;
    if(d.tipo!=='teoria')setRecuerdo(clone(d));
    if(d.preguntas.length)setPreguntasGuardadas(clone(d.preguntas));
    const base=m!=='teorica'&&d.tipo==='teoria'&&recuerdo?{...d,tipo:recuerdo.tipo,objetivo:recuerdo.objetivo,atomo:recuerdo.atomo,molecula:recuerdo.molecula,pasosGuia:recuerdo.pasosGuia,pasosEvaluados:recuerdo.pasosEvaluados,escenarioDensidad:recuerdo.escenarioDensidad,tolerancia:recuerdo.tolerancia}:d;
    const next=cambiarModalidad(base,m);
    if(m!=='practica'&&preguntasGuardadas.length&&d.preguntas.length===0)next.preguntas=clone(preguntasGuardadas);
    const anterior=PLANTILLAS.find(t=>t.tipo===d.tipo);
    const nueva=PLANTILLAS.find(t=>t.tipo===next.tipo);
    if(anterior&&nueva&&d.tipo!==next.tipo){
      if(d.instrucciones===anterior.instrucciones)next.instrucciones=nueva.instrucciones;
      if(d.pista===anterior.pista)next.pista=nueva.pista;
    }
    setD(next);
  };
  const changeTipo=(tipo:TipoPractica)=>{
    if(tipo==='teoria')return;
    const t=PLANTILLAS.find(p=>p.tipo===tipo)!;
    const ante=PLANTILLAS.find(p=>p.tipo===d.tipo);
    update({tipo,objetivo:t.objetivo,atomo:t.atomo,molecula:t.molecula,pasosGuia:undefined,pasosEvaluados:undefined,escenarioDensidad:undefined,tolerancia:undefined,
      instrucciones:d.instrucciones===ante?.instrucciones?t.instrucciones:d.instrucciones,
      pista:d.pista===ante?.pista?t.pista:d.pista,
      preguntas:modo==='mixta'&&JSON.stringify(d.preguntas)===JSON.stringify(ante?.preguntas)?clone(t.preguntas):d.preguntas});

  };
  const abrirPrevia=()=>{
    setErrorPrevia('');
    try{
      const prueba=validarDefinicion({...d,titulo:d.titulo||'Vista previa',instrucciones:d.instrucciones||'Prueba del simulador',preguntas:[],pesoTeoria:0});
      setPrevio(prueba);
    }catch(e){setErrorPrevia((e as Error).message);}
  };
  const pesoProc=(d.pesoProcedimiento??40)/100;
  const submit=(e:FormEvent)=>{e.preventDefault();guardar(d);};
  return <><form onSubmit={submit} className="space-y-4">
    <div className="panel p-5 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="etiqueta uppercase tracking-widest">Constructor de prácticas</p><h2 className="text-xl font-bold">{editar?'Editar práctica':'Nueva práctica'}</h2></div><button type="button" className={mini} onClick={cancelar}>Cancelar</button></div>
      <fieldset><legend className="etiqueta mb-2">¿Qué evaluará esta actividad?</legend>
        <div className="grid gap-3 sm:grid-cols-3">{([
          {id:'teorica',t:'Solo teoría',desc:'Preguntas y alternativas. Sin simulador.',Icon:BookOpen},
          {id:'practica',t:'Solo práctica',desc:'Experimento virtual y evidencia. Sin preguntas.',Icon:FlaskConical},
          {id:'mixta',t:'Teoría + práctica',desc:'Simulador y cuestionario en una sola actividad.',Icon:ClipboardList}
        ] as const).map(({id,t,desc,Icon})=><button type="button" key={id} aria-pressed={modo===id} onClick={()=>cambiarModo(id)} className={'rounded-ficha border-2 p-4 text-left transition-colors '+(modo===id?'border-cobre bg-cobre/10':'border-linea bg-papel hover:border-cobre')}><Icon size={24} className="text-cobre"/><span className="mt-2 block font-bold">{t}</span><span className="block mt-1 text-sm text-tinta-suave">{desc}</span>{modo===id&&<span className="text-cobre text-xs font-bold mt-2 block">✓ Seleccionada</span>}</button>)}</div>
      </fieldset>
      <label className="block"><span className="etiqueta">Título de la práctica</span><input className="campo" required maxLength={120} value={d.titulo} onChange={e=>update({titulo:e.target.value})}/></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="etiqueta">Unidad curricular</span><select className="campo" value={d.unidad} onChange={e=>{const n=unidades.find(u=>u.id===e.target.value)!;update({unidad:n.id,tema:n.temas[0]});}}>{unidades.map(u=><option key={u.id} value={u.id}>{u.titulo}</option>)}</select></label><label className="block"><span className="etiqueta">Tema</span><select className="campo" value={d.tema} onChange={e=>update({tema:e.target.value})}>{u.temas.map(t=><option key={t}>{t}</option>)}</select></label></div>
      <label className="block"><span className="etiqueta">Objetivo e instrucciones</span><textarea className="campo" required rows={3} maxLength={2000} value={d.instrucciones} onChange={e=>update({instrucciones:e.target.value})}/></label>
      {modo!=='teorica'&&<section className="rounded-ficha border-2 border-cobre/60 p-4 space-y-4"><div className="flex items-center gap-2"><FlaskConical size={20} className="text-cobre"/><h3 className="font-bold">Configuración de la parte práctica</h3></div>
      <label className="block"><span className="etiqueta">Simulador / laboratorio</span><select className="campo" value={d.tipo} onChange={e=>changeTipo(e.target.value as TipoPractica)}>{Object.entries(TIPOS).filter(([v])=>v!=='teoria').map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      <div className="rounded-lg bg-cobre/5 border border-cobre/30 p-3"><p className="font-bold text-sm">Actividad interactiva</p><p className="text-sm text-tinta-suave">{PLANTILLAS.find(t=>t.tipo===d.tipo)?.instrucciones}</p></div>
      {d.tipo==='densidad'&&<div><p className="etiqueta mb-2">Configura el escenario de densidad</p><div className="grid sm:grid-cols-3 gap-3">
        <label className="block"><span className="etiqueta">Masa del sólido (g)</span><input className="campo" type="number" min="1" max="500" step="0.1" value={sim.masa} required onChange={e=>update({escenarioDensidad:{...sim,masa:Number(e.target.value)}})}/></label>
        <label className="block"><span className="etiqueta">Volumen inicial (mL)</span><input className="campo" type="number" min="5" max="99" value={sim.volumenInicial} required onChange={e=>update({escenarioDensidad:{...sim,volumenInicial:Number(e.target.value)}})}/></label>
        <label className="block"><span className="etiqueta">Volumen final (mL)</span><input className="campo" type="number" min="6" max="100" value={sim.volumenFinal} required onChange={e=>update({escenarioDensidad:{...sim,volumenFinal:Number(e.target.value)}})}/></label>
      </div><p className="text-sm mt-2 text-tinta-suave">Resultado esperado (solo docente): <strong className="lectura">{sim.volumenFinal>sim.volumenInicial&&sim.masa>0?(sim.masa/(sim.volumenFinal-sim.volumenInicial)).toFixed(3)+' g/mL':'Revisa los volúmenes'}</strong></p></div>}
      {d.tipo==='medicion'&&<label className="block"><span className="etiqueta">Volumen virtual objetivo (mL, múltiplo de 5)</span><input className="campo" type="number" min={5} max={100} step={5} value={d.objetivo} onChange={e=>update({objetivo:Number(e.target.value)})}/></label>}
      {d.tipo==='camara'&&<label className="block"><span className="etiqueta">Estado del agua que se debe observar</span><select className="campo" value={d.objetivo} onChange={e=>update({objetivo:Number(e.target.value)})}>{FASES.map((f,i)=><option value={i+1} key={f}>{f}</option>)}</select></label>}
      {d.tipo==='atomo'&&<label className="block"><span className="etiqueta">Átomo objetivo</span><select className="campo" value={d.atomo} onChange={e=>update({atomo:e.target.value})}>{ATOMOS.map(a=><option key={a.simbolo} value={a.simbolo}>{a.nombre} ({a.simbolo})</option>)}</select></label>}
      {d.tipo==='molecula'&&<label className="block"><span className="etiqueta">Molécula a explorar</span><select className="campo" value={d.molecula} onChange={e=>update({molecula:e.target.value})}>{MOLECULAS.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>}
      {(d.tipo==='densidad'||d.tipo==='medicion')&&<label className="block"><span className="etiqueta">Tolerancia de exactitud para puntaje completo (%)</span><input type="number" className="campo" min="1" max="20" value={d.tolerancia??5} required onChange={e=>update({tolerancia:Number(e.target.value)})}/></label>}
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn btn-secundario" onClick={abrirPrevia}><Play size={17}/> Probar simulador</button><p className="text-sm text-tinta-suave">Abre una prueba interactiva sin crear intentos ni guardar notas.</p></div>
      {errorPrevia&&<Aviso tipo="error">{errorPrevia}</Aviso>}
      </section>}
      <div className="grid sm:grid-cols-2 gap-3"><label className="block"><span className="etiqueta">Tiempo máximo (minutos)</span><input className="campo" type="number" min="1" max="180" required value={d.minutos} onChange={e=>update({minutos:Number(e.target.value)})}/></label><label className="block"><span className="etiqueta">Intentos permitidos</span><input className="campo" type="number" min="1" max="10" required value={d.intentos} onChange={e=>update({intentos:Number(e.target.value)})}/></label></div>
      <label className="flex gap-2 items-center font-bold"><input type="checkbox" checked={d.quimi} onChange={e=>update({quimi:e.target.checked})}/>Habilitar pista de Quimi en esta actividad</label>
      {d.quimi&&<label className="block"><span className="etiqueta">Ayuda contextual (opcional)</span><textarea className="campo" value={d.pista} maxLength={2000} onChange={e=>update({pista:e.target.value})}/></label>}
    </div>
    <section className="panel p-5 space-y-3"><h3 className="font-bold">Rúbrica de evaluación</h3>{modo==='mixta'?<label className="block"><span className="etiqueta">Peso de teoría: {d.pesoTeoria}% · Práctica: {100-d.pesoTeoria}%</span><input type="range" className="w-full" min={5} max={95} step={5} value={d.pesoTeoria} onChange={e=>update({pesoTeoria:Number(e.target.value)})}/></label>:<p className="rounded-lg bg-papel p-3 font-bold text-sm">{modo==='practica'?'100% práctica · 0% cuestionario':'100% cuestionario · sin parte práctica'}</p>}
      {d.tipo!=='teoria'&&<label className="block"><span className="etiqueta">Dentro de la práctica: procedimiento {d.pesoProcedimiento??40}% · exactitud {100-(d.pesoProcedimiento??40)}%</span><input type="range" className="w-full" min={0} max={100} step={5} value={d.pesoProcedimiento??40} onChange={e=>update({pesoProcedimiento:Number(e.target.value)})}/></label>}
      <div className="grid sm:grid-cols-3 gap-2 text-sm">{[['Procedimiento',20*(1-d.pesoTeoria/100)*pesoProc],['Exactitud',20*(1-d.pesoTeoria/100)*(1-pesoProc)],['Cuestionario',20*d.pesoTeoria/100]].map(([t,n])=><div className="rounded-lg bg-papel border border-linea p-3" key={t}><p className="etiqueta">{t}</p><p className="lectura text-lg font-bold">{Number(n).toFixed(1)} pts</p></div>)}</div>
      {PASOS[d.tipo].length>0&&<div><p className="etiqueta">Instrucciones editables de la secuencia de la plantilla</p><p className="text-xs text-tinta-suave">Elige qué acciones cuentan para el procedimiento. Las demás serán pasos de apoyo y pueden seguir siendo necesarias para completar el experimento.</p><div className="space-y-2 mt-2">{PASOS[d.tipo].map((p,j)=><div className="rounded-lg border border-linea p-3 space-y-2" key={p}><div className="flex flex-wrap gap-2 justify-between items-center"><span className="etiqueta">{j+1}. {ETIQUETAS_EVENTO[p]}</span><label className="text-sm font-bold flex gap-2 items-center"><input type="checkbox" checked={evaluables.includes(p)} onChange={e=>update({pasosEvaluados:e.target.checked?[...evaluables,p]:evaluables.filter(x=>x!==p)})}/> Calificar acción</label></div><input className="campo" aria-label={'Instrucción de '+ETIQUETAS_EVENTO[p]} required maxLength={200} value={d.pasosGuia?.[j]??ETIQUETAS_EVENTO[p]} onChange={e=>update({pasosGuia:PASOS[d.tipo].map((p,k)=>k===j?e.target.value:d.pasosGuia?.[k]??ETIQUETAS_EVENTO[p])})}/></div>)}</div></div>}
    </section>
    {modo!=='practica'&&<section className="panel p-5 space-y-4"><div className="flex flex-wrap justify-between gap-3 items-center"><h3 className="font-bold">Parte teórica · Cuestionario ({d.preguntas.length})</h3><button type="button" className={mini} disabled={d.preguntas.length===25} onClick={()=>update({preguntas:[...d.preguntas,{texto:'',opciones:['','',''],correcta:0}]})}><Plus size={17}/> Pregunta</button></div>
      {d.preguntas.map((p,i)=>{const patch=(q:Partial<typeof p>)=>update({preguntas:d.preguntas.map((p,j)=>j===i?{...p,...q}:p)});return <fieldset key={i} className="rounded-lg border-2 border-linea p-4 space-y-2"><legend className="font-bold text-sm">Pregunta {i+1}</legend><label className="block"><span className="etiqueta">Enunciado</span><input className="campo" required value={p.texto} maxLength={500} onChange={e=>patch({texto:e.target.value})}/></label><p className="etiqueta">Selecciona la opción correcta</p>{p.opciones.map((o,j)=><div className="flex items-center gap-2" key={j}><input type="radio" aria-label={'Correcta: opción '+(j+1)} name={'pregunta-'+i} checked={p.correcta===j} onChange={()=>patch({correcta:j})}/><input className="campo" aria-label={'Opción '+(j+1)+' de pregunta '+(i+1)} required value={o} maxLength={300} onChange={e=>patch({opciones:p.opciones.map((x,k)=>k===j?e.target.value:x)})}/><button className={mini} type="button" disabled={p.opciones.length<=2} aria-label={'Quitar opción '+(j+1)} onClick={()=>patch({opciones:p.opciones.filter((_,k)=>k!==j),correcta:p.correcta===j?0:p.correcta>j?p.correcta-1:p.correcta})}>×</button></div>)}<div className="flex flex-wrap gap-2"><button className={mini} type="button" disabled={p.opciones.length>=5} onClick={()=>patch({opciones:[...p.opciones,'']})}>Añadir opción</button><button className={mini} type="button" onClick={()=>update({preguntas:d.preguntas.filter((_,j)=>j!==i)})}>Quitar pregunta</button></div></fieldset>;})}
    </section>}
    <div className="flex flex-wrap gap-2"><button className="btn btn-primario" type="submit" disabled={busy}><Save size={17}/>{busy?'Guardando…':'Guardar en el banco'}</button><button type="button" className={mini} onClick={cancelar}>Cancelar</button></div>
  </form>{previo&&<VistaPrevia d={previo} cerrar={()=>setPrevio(null)}/>}</>;
}
function VistaPrevia({d,cerrar}:{d:Definicion;cerrar:()=>void}){
  const [ev,setEv]=useState<Evidencia>({eventos:[],respuestas:[],datos:{}}),[k,setK]=useState(0);
  const registro:Registrar=(tipo,valor,datos)=>setEv(p=>({...p,eventos:[...p.eventos.slice(0,1999),{tipo,valor,segundo:0}],datos:{...p.datos,...datos}}));
  const r=evaluar(d,ev,0);
  return <Dialogo titulo="Vista previa de la práctica" subtitulo="Simulación para el docente · no guarda intentos ni calificaciones" cerrar={cerrar}>
    <div className="space-y-4"><Simulador key={k} definicion={d} datos={ev.datos} registro={registro}/>
      <section className="rounded-lg border-2 border-linea p-4 bg-papel"><div className="flex flex-wrap justify-between gap-2 items-center"><h3 className="font-bold">Puntaje práctico de prueba</h3><span className="lectura text-cobre font-bold text-xl">{r.practica??0}/20</span></div><p className="text-sm text-tinta-suave mt-1">{r.pasos}/{r.totalPasos} acciones evaluables en orden. En una actividad mixta este puntaje se pondera según la rúbrica.</p><div className="grid gap-2 mt-3 sm:grid-cols-2">{r.criterios.map(c=><div key={c.nombre} className="rounded border border-linea p-3 bg-superficie"><p className="font-bold text-sm">{c.nombre} · {c.puntos}/{c.maximo}</p><p className="text-xs text-tinta-suave">{c.retroalimentacion}</p></div>)}</div></section>
      <button type="button" className={mini} onClick={()=>{setEv({eventos:[],respuestas:[],datos:{}});setK(x=>x+1);}}>Reiniciar prueba</button></div>
  </Dialogo>;
}

export function FichaIntento({i,definicion}:{i:Intento;definicion?:Definicion}){
  const r=i.resultado;if(!r)return <p className="text-tinta-suave text-sm">Intento aún sin entrega.</p>;
  return <div className="space-y-3"><div className="grid gap-2 grid-cols-2 sm:grid-cols-4">{[['Nota',r.nota+'/20 · '+r.literal],['Práctica',r.practica===null?'—':r.practica+'/20'],['Teoría',r.teoria===null?'—':r.teoria+'/20'],['Tiempo',Math.floor(r.segundos/60)+'m '+r.segundos%60+'s'],['Pistas',r.pistas],['Pasos',r.totalPasos?r.pasos+'/'+r.totalPasos:'—']].map(([k,v])=><div className="rounded bg-papel p-3" key={k}><p className="etiqueta">{k}</p><p className="lectura font-bold">{v}</p></div>)}</div>
      <div className="space-y-2">{r.criterios.map(c=><div className="rounded border border-linea p-3" key={c.nombre}><div className="flex justify-between gap-2 font-bold text-sm"><span>{c.nombre}</span><span className="lectura">{c.puntos}/{c.maximo}</span></div><p className="text-sm text-tinta-suave">{c.retroalimentacion}</p></div>)}</div>
      {definicion&&i.evidencia&&definicion.preguntas.length>0&&<details><summary className="font-bold cursor-pointer">Respuestas del estudiante · {r.aciertos}/{r.totalPreguntas}</summary><div className="space-y-2 mt-3">{definicion.preguntas.map((p,j)=>{const op=i.evidencia!.respuestas[j];return <div key={j} className="rounded border border-linea p-3 text-sm"><p className="font-bold">{j+1}. {p.texto}</p><p className={op===p.correcta?'text-exito':'text-peligro'}>Respondió: {p.opciones[op]??'Sin responder'}</p><p className="text-tinta-suave">Correcta: {p.opciones[p.correcta]}</p></div>;})}</div></details>}
      {definicion&&i.evidencia&&Object.keys(i.evidencia.datos).length>0&&<details><summary className="font-bold cursor-pointer">Datos registrados en el simulador</summary><dl className="mt-2 grid gap-2 grid-cols-2 sm:grid-cols-3">{Object.entries(i.evidencia.datos).map(([k,v])=><div key={k} className="rounded border border-linea bg-papel p-2 min-w-0"><dt className="etiqueta capitalize">{k}</dt><dd className="lectura font-bold break-all">{v}</dd></div>)}</dl></details>}
      <details><summary className="font-bold cursor-pointer">Evidencia · {r.acciones} eventos</summary><ul className="max-h-60 overflow-auto mt-2 space-y-1 text-sm">{i.evidencia?.eventos.map((e,j)=><li key={j} className="flex gap-3 border-b border-linea py-1"><span className="lectura text-tinta-suave shrink-0">{e.segundo}s</span><span>{ETIQUETAS_EVENTO[e.tipo]??e.tipo}</span><span className="ml-auto lectura">{e.valor??''}</span></li>)}</ul></details>
    </div>;
}
function Seguimiento({d,docente}:{d:DetalleAcademico;docente:string}){
  const [seleccion,setSeleccion]=useState<number|null>(null);
  const notas=d.filas.map(f=>ultimo(f)?.resultado).filter((r):r is NonNullable<Intento['resultado']>=>Boolean(r));
  const promedio=notas.length?notas.reduce((s,r)=>s+r.nota,0)/notas.length:0;
  const fila=d.filas.find(f=>f.id===seleccion);
  return <div className="space-y-4 mt-4"><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Entregas',notas.length+'/'+d.filas.length],['Promedio',notas.length?promedio.toFixed(2):'—'],['Aprobados (≥ 11)',notas.filter(n=>n.nota>=11).length],['Pendientes',d.filas.length-notas.length]].map(([t,n])=><article className="panel p-3" key={t}><p className="etiqueta">{t}</p><p className="lectura text-2xl font-bold text-cobre">{n}</p></article>)}</div>
    <div className="panel p-4"><div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-bold font-sans">Acta · {d.asignacion.definicion.titulo}</h3><p className="text-sm text-tinta-suave">Última entrega de cada estudiante. Cero es una nota válida; pendiente no se contabiliza.</p></div><div className="flex flex-wrap gap-2"><button className={mini} onClick={()=>exportarPDF(d,docente)}><FileDown size={16}/>PDF</button><button className={mini} onClick={()=>exportarExcel(d)}><FileDown size={16}/>Excel</button><button className={mini} onClick={()=>exportarCSV(d)}>CSV</button></div></div>
      <div className="overflow-x-auto mt-3"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-papel border-y border-linea"><tr>{['Estudiante','Nota','Logro','Intentos','Tiempo','Pistas','Errores','Detalle'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{d.filas.map(f=>{const r=ultimo(f)?.resultado;return <tr key={f.id} className="border-b border-linea"><th scope="row" className="p-2 font-bold">{f.nombre}</th><td className="p-2 lectura">{r?.nota??'—'}</td><td className="p-2">{r?<span className="text-cobre font-bold">{r.literal}</span>:f.intentos.length?'Sin entrega':'Pendiente'}</td><td className="p-2 lectura">{f.intentos.length}</td><td className="p-2 lectura">{r?Math.round(r.segundos/6)/10+'m':'—'}</td><td className="p-2 lectura">{r?.pistas??'—'}</td><td className="p-2 lectura">{r?.errores??'—'}</td><td className="p-2"><button type="button" className={mini} onClick={()=>setSeleccion(f.id)} aria-label={'Ver detalle de '+f.nombre}><Eye size={16}/> Ver</button></td></tr>;})}</tbody></table>{!d.filas.length&&<p className="p-3 text-tinta-suave">Este aula aún no tiene estudiantes matriculados.</p>}</div>
    </div>
    {notas.length>0&&<section className="panel p-4"><h3 className="font-bold font-sans">Distribución de logros</h3><div className="mt-3 space-y-2">{['AD','A','B','C'].map(l=>{const n=notas.filter(r=>r.literal===l).length;return <div key={l} className="flex items-center gap-3 text-sm"><span className="w-8 font-bold">{l}</span><div className="flex-1 h-4 rounded bg-papel overflow-hidden"><div className="h-full bg-cobre" style={{width:n/notas.length*100+'%'}}/></div><span className="lectura w-12 text-right">{n}</span></div>;})}</div><p className="text-xs text-tinta-suave mt-3">Tiempos y pistas son indicadores de apoyo; no demuestran por sí solos el nivel de comprensión.</p></section>}
    {notas.length>0&&<section className="panel p-4 space-y-4"><h3 className="font-bold">Indicadores de aprendizaje</h3><div className="grid gap-3 sm:grid-cols-3">{[['Tiempo medio', (notas.reduce((s,r)=>s+r.segundos,0)/notas.length/60).toFixed(1)+' min'],['Pistas promedio',(notas.reduce((s,r)=>s+r.pistas,0)/notas.length).toFixed(1)],['Pasos en orden',notas.some(r=>r.totalPasos)?Math.round(notas.reduce((s,r)=>s+r.pasos,0)/notas.reduce((s,r)=>s+r.totalPasos,0)*100)+'%':'—']].map(([k,v])=><div className="rounded-lg bg-papel p-3" key={k}><p className="etiqueta">{k}</p><p className="lectura font-bold">{v}</p></div>)}</div>
      {d.asignacion.definicion.preguntas.length>0&&<div><h4 className="font-bold text-sm">Preguntas para reforzar</h4><ul className="mt-2 space-y-2">{d.asignacion.definicion.preguntas.map((p,j)=>{const incorrectas=d.filas.filter(f=>{const i=ultimo(f);return i&&i.evidencia?.respuestas[j]!==p.correcta;}).length;return <li key={j} className="rounded border border-linea p-3 text-sm"><div className="flex gap-2 justify-between"><span>{p.texto}</span><span className="lectura shrink-0">{Math.round(incorrectas/notas.length*100)}% error</span></div><div className="mt-2 h-2 rounded bg-papel"><div className="h-2 rounded bg-calcio" style={{width:incorrectas/notas.length*100+'%'}}/></div></li>;})}</ul></div>}
      <p className="text-xs text-tinta-suave">Los indicadores se calculan a partir de la última entrega de cada estudiante, no de valores ficticios del dashboard demo.</p></section>}
    {fila&&<Dialogo titulo={fila.nombre} subtitulo={d.asignacion.definicion.titulo+' · Historial de intentos'} cerrar={()=>setSeleccion(null)}>
      <div className="space-y-4"><div className="grid grid-cols-2 gap-3"><div className="rounded-lg border border-linea bg-papel p-3"><p className="etiqueta">Estado</p><p className="font-bold">{ultimo(fila)?.resultado?'Entregado':fila.intentos.length?'Iniciado / sin entrega':'Pendiente'}</p></div><div className="rounded-lg border border-linea bg-papel p-3"><p className="etiqueta">Intentos realizados</p><p className="lectura font-bold">{fila.intentos.length}/{d.asignacion.definicion.intentos}</p></div></div>
      {!fila.intentos.length?<Aviso>El estudiante aún no ha iniciado esta actividad. Se mostrarán aquí sus notas y evidencias cuando realice una entrega.</Aviso>:[...fila.intentos].reverse().map((i,j)=><details key={i.id} open={j===0} className="rounded border-2 border-linea p-3"><summary className="cursor-pointer font-bold flex items-center gap-2">{i.finalizado&&<Check size={16} className="text-exito"/>}{date(i.iniciado)} · {i.resultado?i.resultado.nota+'/20':'Sin entrega'}</summary><div className="mt-3"><FichaIntento i={i} definicion={d.asignacion.definicion}/></div></details>)}</div>
    </Dialogo>}
  </div>;
}

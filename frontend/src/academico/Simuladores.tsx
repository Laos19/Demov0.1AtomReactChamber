import { useState,useRef } from 'react';
import {useApp} from '../estado/AppContext';
import {Camara} from '../componentes/Camara';
import type {Instantanea} from '../engine/Simulation';
import {Cargando} from '../componentes/ui';
import { ATOMOS, MOLECULAS, FASES, GEOMETRIAS, escenarioDensidad, type Definicion, type Evidencia } from '../../../backend/src/academico/modelo';

export type Datos=Evidencia['datos'];
export type Registrar=(tipo:string,valor?:number|string,datos?:Datos)=>void;
const numero=(d:Datos,k:string,base=0)=>typeof d[k]==='number'?d[k] as number:base;
const boton='btn btn-secundario text-sm';
const info='rounded-lg border-2 border-linea bg-papel p-3';
function Probeta({volumen,menisco=false}:{volumen:number;menisco?:boolean}){
  return <svg viewBox="0 0 220 260" className="mx-auto max-h-[250px] w-full" aria-label={'Probeta virtual: '+volumen+' mL'}>
    <rect x="76" y="15" width="68" height="215" rx="8" fill="#dce5f0" stroke="#4a5a73" strokeWidth="3"/>
    <rect x="81" y={220-volumen*2} width="58" height={volumen*2} rx="3" fill="#2d9dda" opacity=".65"/>
    {Array.from({length:11},(_,i)=><g key={i}><path d={'M 82 '+(220-i*20)+' h 18'} stroke="#13233a" strokeWidth="1.5"/><text x="104" y={224-i*20} fill="#13233a" fontSize="9">{i*10}</text></g>)}
    <rect x="60" y="229" width="100" height="12" rx="5" fill="#a0b0c6" stroke="#4a5a73"/>
    {menisco&&<g><path d={'M 82 '+(220-volumen*2)+' Q 110 '+(229-volumen*2)+' 139 '+(220-volumen*2)} fill="none" stroke="#0a7266" strokeWidth="3"/><path d={'M 42 '+(220-volumen*2)+' H 180'} stroke="#0a7266" strokeDasharray="5 4"/><text x="150" y={214-volumen*2} fill="currentColor" fontSize="10">menisco</text></g>}
  </svg>;
}
function Densidad({d,datos,registro}:{d:Definicion;datos:Datos;registro:Registrar}){
  const [entrada,setEntrada]=useState(typeof datos.resultado==='number'?String(datos.resultado):'');
  const c=escenarioDensidad(d);
  const masa=datos.masa===c.masa,ini=datos.inicial===c.volumenInicial,sum=datos.sumergido===1,fin=datos.final===c.volumenFinal;
  return <section className="panel p-4">
    <h2 className="text-lg font-bold">Laboratorio de densidad</h2><p className="mt-1 text-sm text-tinta-suave">Escenario configurado por el docente. Registra las lecturas de los instrumentos y calcula el resultado.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr]">
      <div className="rounded-lg bg-visor p-4 text-white"><Probeta volumen={sum?c.volumenFinal:c.volumenInicial}/><div className="mx-auto max-w-[200px] rounded bg-[#193049] p-3 text-center"><div className="text-xs">Balanza digital</div><div className="lectura text-2xl">{masa?c.masa.toFixed(1)+' g':'— g'}</div></div></div>
      <div className="space-y-3">
        <button type="button" className={boton+' w-full'} onClick={()=>registro('balanza',c.masa,{masa:c.masa})}>1 · Leer la balanza</button>
        <button type="button" className={boton+' w-full'} disabled={sum} onClick={()=>registro('volumen_inicial',c.volumenInicial,{inicial:c.volumenInicial})}>2 · Leer volumen inicial</button>
        <button type="button" className={boton+' w-full'} disabled={!ini} onClick={()=>registro('sumergir',1,{sumergido:1})}>3 · Sumergir objeto virtual</button>
        <button type="button" className={boton+' w-full'} disabled={!sum} onClick={()=>registro('volumen_final',c.volumenFinal,{final:c.volumenFinal})}>4 · Leer volumen final</button>
        <div className={info+' grid grid-cols-3 gap-2 text-center text-sm'}><span>Masa<br/><strong className="lectura">{masa?c.masa+' g':'—'}</strong></span><span>Inicio<br/><strong className="lectura">{ini?c.volumenInicial+' mL':'—'}</strong></span><span>Final<br/><strong className="lectura">{fin?c.volumenFinal+' mL':'—'}</strong></span></div>
        <label className="block"><span className="etiqueta">Densidad calculada (g/mL)</span><input className="campo" type="number" step=".01" min="0" value={entrada} onChange={e=>setEntrada(e.target.value)}/></label>
        <button type="button" className="btn btn-primario w-full" disabled={!fin||entrada.trim()===''||!Number.isFinite(Number(entrada))||Number(entrada)<0} onClick={()=>registro('calcular',Number(entrada),{resultado:Number(entrada)})}>5 · Registrar resultado</button>
        {typeof datos.resultado==='number'&&<p className="text-sm text-exito">Medición registrada: {datos.resultado} g/mL.</p>}
      </div>
    </div>
  </section>;
}
function Medicion({d,datos,registro}:{d:Definicion;datos:Datos;registro:Registrar}){
  const v=numero(datos,'volumen'),menisco=datos.menisco===v;
  const cambiar=(dv:number)=>{const nuevo=Math.min(100,Math.max(0,v+dv));registro(dv>0?'agregar':'retirar',nuevo,{volumen:nuevo,menisco:-1});};
  return <section className="panel p-4"><h2 className="text-lg font-bold">Mesa de laboratorio</h2><p className="text-sm text-tinta-suave">Probeta y agua virtual. Objetivo de la práctica: <strong>{d.objetivo} mL</strong>.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-2"><div className="rounded-lg bg-visor p-4 text-white"><Probeta volumen={v} menisco={menisco}/><div className="text-center lectura">{v} mL</div></div>
      <div className="space-y-3"><div className={info}><span className="etiqueta">Instrumentos disponibles</span><p>Probeta graduada · vaso de precipitados · agua virtual.</p></div>
        <div className="grid grid-cols-2 gap-2"><button type="button" className={boton} disabled={v===100} onClick={()=>cambiar(5)}>+5 mL</button><button type="button" className={boton} disabled={v===0} onClick={()=>cambiar(-5)}>−5 mL</button></div>
        <button type="button" className={boton+' w-full'} onClick={()=>registro('menisco',v,{menisco:v})}>Consultar menisco</button>
        {menisco&&<p className="text-sm text-cobre">Lectura del menisco: {v} mL.</p>}
        <button type="button" className="btn btn-primario w-full" disabled={!menisco} onClick={()=>registro('registrar',v,{resultado:v})}>Registrar volumen</button>
        {typeof datos.resultado==='number'&&<div className={info}>Último volumen registrado: <strong className="lectura">{datos.resultado} mL</strong></div>}
      </div></div>
  </section>;
}
function Atomo({d,datos,registro}:{d:Definicion;datos:Datos;registro:Registrar}){
  const at=ATOMOS.find(a=>a.simbolo===d.atomo)!;
  const p=numero(datos,'protones'),n=numero(datos,'neutrones'),e=numero(datos,'electrones');
  const es=ATOMOS.find(a=>a.z===p);
  const electrones=Array.from({length:e},(_,i)=>{const capa=i<2?0:1,angle=(i-(capa?2:0))*Math.PI*2/Math.max(1,capa?e-2:Math.min(e,2)),r=capa?101:68;return {x:150+r*Math.cos(angle),y:127+r*Math.sin(angle)};});
  return <section className="panel p-4"><h2 className="text-lg font-bold">Constructor atómico</h2><p className="text-sm text-tinta-suave">Objetivo: construir el átomo neutro de {at.nombre} ({at.simbolo}), número másico {at.z+at.n}.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-2"><div className="rounded-lg bg-visor p-2"><svg viewBox="0 0 300 255" className="mx-auto max-h-[300px] w-full" aria-label="Modelo didáctico de capas electrónicas"><circle cx="150" cy="127" r="101" fill="none" stroke="#54718f" strokeDasharray="5 4"/><circle cx="150" cy="127" r="68" fill="none" stroke="#54718f" strokeDasharray="5 4"/>
      {Array.from({length:p+n},(_,i)=>{const ang=i*2.39996,r=8*Math.sqrt(i);return <circle key={i} cx={150+r*Math.cos(ang)} cy={127+r*Math.sin(ang)} r="8" fill={i<p?'#e87960':'#9cb1ce'} stroke="#0b1524"/>;})}
      {electrones.map((a,i)=><circle key={i} cx={a.x} cy={a.y} r="6" fill="#43d8cf" stroke="#fff"/>)}
      <text x="15" y="20" fill="#dce5f0" fontSize="12">Modelo de capas (esquemático)</text></svg></div>
      <div className="space-y-3">{(['protones','neutrones','electrones'] as const).map((k)=><label key={k} className="block"><span className="etiqueta capitalize">{k}</span><input className="campo" type="number" value={numero(datos,k)} min="0" max="12" onBlur={()=>{if(datos[k]===undefined)registro(k,0,{[k]:0,comprobado:0});}} onChange={ev=>{const v=Math.min(12,Math.max(0,Math.round(Number(ev.target.value)||0)));registro(k,v,{[k]:v,comprobado:0});}}/></label>)}
        <div className={info+' grid grid-cols-3 gap-2 text-sm'}><span>Elemento<br/><strong>{es?.simbolo??'—'}</strong></span><span>Masa A<br/><strong>{p+n}</strong></span><span>Carga<br/><strong>{p-e}</strong></span></div>
        <button type="button" className="btn btn-primario w-full" onClick={()=>registro('comprobar',p+n,{comprobado:1})}>Comprobar modelo</button>{datos.comprobado===1&&<p className="text-sm text-cobre">Modelo registrado para su evaluación.</p>}
      </div></div>
  </section>;
}
type Bola={x:number;y:number;z:number;s:string;c:string;r:number};
const agua:Bola[]=[{x:0,y:0,z:0,s:'O',c:'#ed6958',r:28},{x:70,y:48,z:0,s:'H',c:'#edf5ff',r:18},{x:-70,y:48,z:0,s:'H',c:'#edf5ff',r:18}];
const co2:Bola[]=[{x:0,y:0,z:0,s:'C',c:'#8395ad',r:25},{x:90,y:0,z:0,s:'O',c:'#ed6958',r:26},{x:-90,y:0,z:0,s:'O',c:'#ed6958',r:26}];
const metano:Bola[]=[{x:0,y:0,z:0,s:'C',c:'#8395ad',r:26},...[[-50,-50,50],[50,50,50],[-50,50,-50],[50,-50,-50]].map(([x,y,z])=>({x,y,z,s:'H',c:'#edf5ff',r:18}))];
function Molecula({d,datos,registro}:{d:Definicion;datos:Datos;registro:Registrar}){
  const mol=MOLECULAS.find(m=>m.id===d.molecula)!;
  const a=numero(datos,'angulo',25),b=numero(datos,'anguloY',15),espacio=datos.representacion==='espacio';
  const base=d.molecula==='agua'?agua:d.molecula==='co2'?co2:metano;
  const rad=a*Math.PI/180,rad2=b*Math.PI/180;
  const projected=base.map(o=>{const x=o.x*Math.cos(rad)+o.z*Math.sin(rad),z=-o.x*Math.sin(rad)+o.z*Math.cos(rad),y=o.y*Math.cos(rad2)-z*Math.sin(rad2),zz=o.y*Math.sin(rad2)+z*Math.cos(rad2);return {...o,x:180+x,y:132+y,z:zz};});
  return <section className="panel p-4"><h2 className="text-lg font-bold">Explorador molecular 3D</h2><p className="text-sm text-tinta-suave">Modelo geométrico didáctico de {mol.nombre} · {mol.formula}. Gira el modelo y cambia su representación.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-2"><div className="rounded-lg bg-visor p-2"><svg viewBox="0 0 360 270" className="mx-auto max-h-[300px] w-full" aria-label="Modelo molecular rotatorio con coordenadas tridimensionales">
      <defs>{projected.map((o,i)=><radialGradient id={'atom-'+i} key={i} cx="32%" cy="30%"><stop offset="0" stopColor="#fff"/><stop offset=".35" stopColor={o.c}/><stop offset="1" stopColor={o.s==='H'?'#8195ac':'#354354'}/></radialGradient>)}</defs>
      {!espacio&&projected.slice(1).map((o,i)=><line key={i} x1={projected[0].x} y1={projected[0].y} x2={o.x} y2={o.y} stroke="#9bb1c9" strokeWidth="14" strokeLinecap="round"/>)}
      {projected.map((o,i)=>({...o,i})).sort((a,b)=>a.z-b.z).map(o=><g key={o.i}><circle cx={o.x} cy={o.y} r={o.r*(espacio?1.7:1)} fill={'url(#atom-'+o.i+')'} stroke="#53687f"/><text x={o.x} y={o.y+4} textAnchor="middle" fill="#13233a" fontSize="12" fontWeight="bold">{o.s}</text></g>)}
      <text x="14" y="24" fill="#dce5f0" fontSize="12">{mol.nombre} · {mol.formula}</text>
    </svg></div><div className="space-y-3">
      <label className="block"><span className="etiqueta">Giro horizontal · {a}°</span><input className="w-full" type="range" min="0" max="360" value={a} onChange={ev=>registro('rotar',Number(ev.target.value),{angulo:Number(ev.target.value)})}/></label>
      <label className="block"><span className="etiqueta">Giro vertical · {b}°</span><input className="w-full" type="range" min="-180" max="180" value={b} onChange={ev=>registro('rotar',Number(ev.target.value),{anguloY:Number(ev.target.value)})}/></label>
      <div className="flex flex-wrap gap-2">{['bolas','espacio'].map(k=><button key={k} type="button" aria-pressed={espacio===(k==='espacio')} className={'btn text-sm '+(espacio===(k==='espacio')?'btn-primario':'btn-secundario')} onClick={()=>registro('representacion',k,{representacion:k})}>{k==='bolas'?'Bolas y varillas':'Espacio ocupado'}</button>)}</div>
      <label className="block"><span className="etiqueta">Geometría observada</span><select className="campo" value={String(datos.geometria??'')} onChange={ev=>registro('geometria',ev.target.value,{geometria:ev.target.value})}><option value="">Seleccionar</option>{GEOMETRIAS.map(g=><option key={g} value={g}>{g==='tetraedrica'?'Tetraédrica':g}</option>)}</select></label>
      <p className="text-xs text-tinta-suave">Geometrías esquemáticas de una biblioteca local; no son predicciones estructurales ni simulaciones cuánticas.</p>
    </div></div>
  </section>;
}
function CamaraAcademica({d,datos,registro}:{d:Definicion;datos:Datos;registro:Registrar}){
  const {quimica}=useApp();const [snap,setSnap]=useState<Instantanea|null>(null);const [enMarcha,setEnMarcha]=useState(true);
  const carga=useRef({H2O:60}).current;
  const t=numero(datos,'temperatura',250);
  const params={T:t,P:1,V:20,UV:0,lambda:254};
  const fase=snap?.phases.H2O;
  if(!quimica)return <Cargando/>;
  return <section className="panel p-4"><h2 className="text-lg font-bold">Cámara molecular de AtomReactChamber</h2><p className="text-sm text-tinta-suave">Práctica de observación de agua. Estado objetivo: <strong>{FASES[d.objetivo-1]}</strong>. Utiliza la cámara original con un escenario didáctico.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-2"><div className="aspect-square rounded-lg bg-visor overflow-hidden"><Camara quimica={quimica} params={params} carga={carga} enMarcha={enMarcha} onInstantanea={setSnap} descripcion="Cámara de agua virtual"/></div>
    <div className="space-y-3"><div className={info+' grid grid-cols-2 gap-2 text-sm'}><span>Estado actual<br/><strong className="lectura">{fase??'—'}</strong></span><span>Temperatura virtual<br/><strong className="lectura">{snap?Math.round(snap.Tch)+' K':'—'}</strong></span></div>
    <button className={boton+' w-full'} type="button" disabled={!fase} onClick={()=>registro('camara_observar',fase,{faseInicial:fase??''})}>Registrar observación inicial</button>
    <label className="block"><span className="etiqueta">Temperatura de la cámara · {t} K</span><input className="w-full" type="range" min="230" max="440" step="5" value={t} onChange={e=>registro('camara_cambiar',Number(e.target.value),{temperatura:Number(e.target.value)})}/></label>
    <button className={boton+' w-full'} type="button" onClick={()=>setEnMarcha(!enMarcha)}>{enMarcha?'Pausar simulación':'Continuar simulación'}</button>
    <button className="btn btn-primario w-full" type="button" disabled={!fase||!snap||Math.abs(snap.Tch-t)>8} onClick={()=>registro('camara_registrar',fase,{fase:fase??''})}>Registrar fase estabilizada</button>
    {typeof datos.fase==='string'&&<div className={info}>Última observación final: <strong>{datos.fase}</strong></div>}
    </div></div>
  </section>;
}
export function Simulador({definicion,datos,registro}:{definicion:Definicion;datos:Datos;registro:Registrar}){
  if(definicion.tipo==='camara')return <CamaraAcademica d={definicion} datos={datos} registro={registro}/>;
  if(definicion.tipo==='densidad')return <Densidad d={definicion} datos={datos} registro={registro}/>;
  if(definicion.tipo==='medicion')return <Medicion d={definicion} datos={datos} registro={registro}/>;
  if(definicion.tipo==='atomo')return <Atomo d={definicion} datos={datos} registro={registro}/>;
  if(definicion.tipo==='molecula')return <Molecula d={definicion} datos={datos} registro={registro}/>;
  return null;
}

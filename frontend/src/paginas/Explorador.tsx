import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ATOMOS,MOLECULAS,FASES,PLANTILLAS,TIPOS,type Definicion} from '../../../backend/src/academico/modelo';
import {Simulador,type Datos} from '../academico/Simuladores';
export default function Explorador(){
  const [revision,setRevision]=useState(0);const [def,setDef]=useState<Definicion>(PLANTILLAS[0]);const [datos,setDatos]=useState<Datos>({});
  return <div className="mx-auto max-w-6xl px-4 py-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="etiqueta uppercase tracking-widest">Exploración libre</p><h1 className="text-3xl font-bold">Laboratorios complementarios</h1><p className="mt-2 text-tinta-suave">Experimenta sin calificación. Los mismos módulos se pueden utilizar en una práctica docente.</p></div><Link className="btn btn-secundario" to="/laboratorio">Cámara molecular original</Link></div>
    <div className="mt-5 flex flex-wrap gap-2">{PLANTILLAS.filter(p=>p.tipo!=='teoria').map(p=><button key={p.tipo} className={'btn '+(p.tipo===def.tipo?'btn-primario':'btn-secundario')} onClick={()=>{setDef(p);setDatos({});}}>{TIPOS[p.tipo]}</button>)}</div>
    <div className="mt-4 flex flex-wrap gap-3 items-end">{def.tipo==='camara'&&<label className="block"><span className="etiqueta">Fase objetivo</span><select className="campo" value={def.objetivo} onChange={e=>setDef({...def,objetivo:Number(e.target.value)})}>{FASES.map((f,i)=><option value={i+1} key={f}>{f}</option>)}</select></label>}{def.tipo==='atomo'&&<label className="block"><span className="etiqueta">Elemento</span><select className="campo" value={def.atomo} onChange={e=>{setDef({...def,atomo:e.target.value});setDatos({});}}>{ATOMOS.map(a=><option key={a.simbolo} value={a.simbolo}>{a.nombre}</option>)}</select></label>}
    {def.tipo==='molecula'&&<label className="block"><span className="etiqueta">Molécula</span><select className="campo" value={def.molecula} onChange={e=>{setDef({...def,molecula:e.target.value});setDatos({});}}>{MOLECULAS.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>}
    <button className="btn btn-secundario" onClick={()=>{setDatos({});setRevision(v=>v+1);}}>Reiniciar</button></div>
    <div className="mt-5"><Simulador key={def.tipo+def.atomo+def.molecula+revision} definicion={def} datos={datos} registro={(_,__,cambio)=>setDatos(prev=>({...prev,...cambio}))}/></div>
  </div>;
}

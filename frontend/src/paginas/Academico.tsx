import {useEffect,useMemo,useState} from 'react';
import {Navigate,Link} from 'react-router-dom';
import {useApp} from '../estado/AppContext';
import {academico} from '../academico/fuenteAcademica';
import {Docente} from '../academico/Docente';
import {Estudiante} from '../academico/Estudiante';
import {Cargando,Aviso} from '../componentes/ui';
import type {Aula,Usuario} from '../data/tipos';
export default function Academico(){
  const {usuario,sesionCargando}=useApp();
  if(sesionCargando)return <div className="mx-auto max-w-7xl px-4"><Cargando/></div>;
  if(!usuario)return <Navigate to="/ingresar?volver=/academico" replace/>;
  return <Espacio key={usuario.id} usuario={usuario}/>;
}
function Espacio({usuario}:{usuario:Usuario}){
  const {fuente}=useApp();
  const api=useMemo(()=>academico(fuente,usuario),[fuente,usuario]);
  const [aulas,setAulas]=useState<Aula[]|null>(null),[error,setError]=useState('');
  useEffect(()=>{if(usuario.rol!=='estudiante')fuente.aulas().then(setAulas).catch(e=>setError((e as Error).message));},[fuente,usuario]);
  const estudiante=usuario.rol==='estudiante';
  return <div className="mx-auto max-w-7xl px-4 py-8"><div className="flex flex-wrap justify-between items-end gap-3"><div><p className="etiqueta uppercase tracking-widest text-cobre">Aula · prácticas · evaluación</p><h1 className="text-3xl font-bold mt-1">{estudiante?'Mis actividades':'Espacio docente'}</h1><p className="mt-2 text-tinta-suave">{estudiante?'Prácticas de química de tu aula, notas y retroalimentación.':'Organiza contenidos, crea evaluaciones y sigue el aprendizaje de tu aula.'}</p></div><Link to="/aula" className="btn btn-secundario">{estudiante?'Mi aula':'Gestionar aulas'}</Link></div>
    {fuente.modo==='demo'&&<div className="mt-4"><Aviso>Modo local: los datos académicos se conservan en este navegador. Las notas demo no constituyen un acta oficial. El aula inicial incluye estudiantes ficticios de ejemplo.</Aviso></div>}
    {error&&<Aviso tipo="error">{error}</Aviso>}
    {estudiante?<Estudiante api={api}/>:aulas?<Docente api={api} usuario={usuario} aulas={aulas}/>:<Cargando/>}
  </div>;
}

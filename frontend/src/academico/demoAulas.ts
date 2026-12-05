import demo from '../data/aula-demo.json';
import type { Aula, DetalleAula, Usuario } from '../data/tipos';
type Sala={aula:Aula;docenteId:number;docenteNombre:string;miembros:{id:number;nombre:string}[]};
const KEY='arc:demo:aulas:v2';
function cargar():Sala[]{
  const s=localStorage.getItem(KEY);
  if(s){try{return JSON.parse(s) as Sala[];}catch{/* recuperar semilla */}}
  return [{aula:demo.aula,docenteId:17,docenteNombre:'Docente Demo',miembros:demo.ranking.map(r=>({id:r.usuario_id,nombre:r.nombre}))}];
}
function guardar(s:Sala[]){localStorage.setItem(KEY,JSON.stringify(s));}
export function aulasDemo(u:Usuario):Aula[]{
  return cargar().filter(s=>u.rol==='estudiante'?s.miembros.some(m=>m.id===u.id):s.docenteId===u.id).map(s=>({...s.aula,estudiantes:s.miembros.length,docente:s.docenteNombre}));
}
export function crearAulaDemo(u:Usuario,nombre:string,grado:number):Aula{
  if(u.rol==='estudiante')throw Error('Solo docentes pueden crear aulas.');
  if(nombre.trim().length<3)throw Error('Escribe un nombre de al menos tres caracteres.');
  const s=cargar();let codigo='';do{codigo=Math.random().toString(36).slice(2,8).toUpperCase().padEnd(6,'0');}while(s.some(x=>x.aula.codigo===codigo));
  const aula={id:Math.max(2,...s.map(x=>x.aula.id))+1,codigo,nombre:nombre.trim(),grado,seccion:'',estudiantes:0};
  s.push({aula,docenteId:u.id,docenteNombre:u.nombre,miembros:[]});guardar(s);return aula;
}
export function unirseDemo(u:Usuario,codigo:string){
  if(u.rol!=='estudiante')throw Error('Solo estudiantes pueden unirse a un aula.');
  const s=cargar(),a=s.find(x=>x.aula.codigo===codigo.trim().toUpperCase());
  if(!a)throw Error('No existe un aula con ese código.');
  if(!a.miembros.some(m=>m.id===u.id))a.miembros.push({id:u.id,nombre:u.nombre});
  guardar(s);return {nombre:a.aula.nombre};
}
export function miembrosDemo(u:Usuario,id:number){
  const s=cargar().find(x=>x.aula.id===id&&x.docenteId===u.id);
  if(!s)throw Error('No tienes acceso al aula.');
  return s.miembros;
}
export function detalleAulaDemo(u:Usuario,id:number):DetalleAula{
  const s=cargar().find(x=>x.aula.id===id&&x.docenteId===u.id);
  if(!s)throw Error('No tienes acceso al aula.');
  const ranking=s.miembros.map(m=>{
    const saved=localStorage.getItem('arc:demo:perfil:'+m.id);
    let xp=0;let niveles=0;let estrellas=0;
    if(saved){try{const p=JSON.parse(saved);xp=p.xp;niveles=p.niveles;estrellas=p.estrellas;}catch{/* ignorar */}}
    else if(id===2){const r=demo.ranking.find(x=>x.usuario_id===m.id);xp=r?.xp??0;niveles=r?.niveles_completados??0;estrellas=r?.estrellas_totales??0;}
    return {puesto:0,usuario_id:m.id,nombre:m.nombre,xp,estrellas_totales:estrellas,niveles_completados:niveles};
  }).sort((a,b)=>b.xp-a.xp).map((r,i)=>({...r,puesto:i+1}));
  return {aula:s.aula,ranking,asignados:id===2?demo.asignados:[],matriz:id===2?demo.matriz:[]};
}

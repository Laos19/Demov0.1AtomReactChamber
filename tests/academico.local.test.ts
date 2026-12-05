import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {FuenteDemo} from '../frontend/src/data/fuente';
import {academico} from '../frontend/src/academico/fuenteAcademica';
import {exportarPDF,exportarExcel,exportarCSV,tabla} from '../frontend/src/academico/reportes';
import {PLANTILLAS,UNIDADES,evaluar,cambiarModalidad,modalidad,pasosEvaluables,validarDefinicion,validarInicio,segundosIntento,type Evidencia,type DetalleAcademico,type Asignacion,type Intento} from '../backend/src/academico/modelo';

const m=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,String(v)),removeItem:(k:string)=>m.delete(k),clear:()=>m.clear()}});
beforeEach(()=>m.clear());
const evento=(tipo:string,valor:number|string,segundo=0)=>({tipo,valor,segundo});
const eCompleta:Evidencia={eventos:[evento('balanza',54),evento('volumen_inicial',50),evento('sumergir',1),evento('volumen_final',70),evento('calcular',2.7),evento('respuesta',1)],respuestas:[0],datos:{resultado:2.7}};
async function setup(){
  const f=new FuenteDemo();const t=(await f.ingresarDemo('docente')).usuario;
  const doc=academico(f,t);const p=await doc.guardar(structuredClone(PLANTILLAS[0]));const aula=(await f.aulas())[0];const a=await doc.publicar({practicaId:p.id,aulaId:aula.id,vence:null});
  return {f,t,doc,p,a,aula};
}
async function entrega(){
  const setupResult=await setup();const {f,a}=setupResult;FuenteDemo.salir();
  const u=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,u);const i=await est.iniciar(a.id);const r=await est.entregar(i.id,eCompleta);
  FuenteDemo.salir();const t=(await f.ingresarDemo('docente')).usuario;const doc=academico(f,t);return {...setupResult,r,detalle:await doc.seguimiento(a.id)};
}
test('flujo docente → estudiante → calificación → seguimiento persiste tras cambiar sesión',async()=>{
  const {r,detalle}=await entrega();
  assert.equal(r.resultado?.nota,20);assert.equal(r.resultado?.literal,'AD');assert.equal(r.resultado?.pasos,5);
  const f=detalle.filas.find(x=>x.nombre==='Estudiante Demo')!;assert.equal(f.intentos.length,1);assert.equal(f.intentos[0].resultado?.nota,20);assert.equal(detalle.filas.filter(x=>!x.intentos.length).length,12);
});
test('crear aula docente, unirse por código y asignar actividad en nueva aula',async()=>{
  const {f,doc,p}=await setup();const aula=await f.crearAula('Química 4.º B',4);const a=await doc.publicar({practicaId:p.id,aulaId:aula.id,vence:null});
  FuenteDemo.salir();const s=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,s);
  assert.ok(!(await est.tareas()).some(t=>t.asignacion.id===a.id));await f.unirse(aula.codigo);
  assert.ok((await est.tareas()).some(t=>t.asignacion.id===a.id));
});
test('publicación conserva definición original y oculta respuesta correcta al estudiante',async()=>{
  const {f,doc,p,a}=await setup();const v=await doc.guardar({...p.definicion,titulo:'Nueva versión',preguntas:[{texto:'Pregunta nueva',opciones:['A','B'],correcta:1}]},p.id);assert.equal(v.version,2);
  FuenteDemo.salir();const s=(await f.ingresarDemo('estudiante')).usuario;const t=(await academico(f,s).tareas()).find(t=>t.asignacion.id===a.id)!;
  assert.equal(t.asignacion.version,1);assert.equal(t.asignacion.definicion.titulo,PLANTILLAS[0].titulo);assert.equal(t.asignacion.definicion.preguntas[0].correcta,-1);
});
test('orden curricular personalizado se conserva en la publicación',async()=>{
  const {doc,p,aula}=await setup();const us=structuredClone(UNIDADES);us.push(us.shift()!);us.at(-1)!.titulo='Magnitudes y mediciones';await doc.plan(us);
  const a=await doc.publicar({practicaId:p.id,aulaId:aula.id,vence:null});assert.equal(a.definicion.ordenUnidad,13);assert.equal(a.definicion.unidadNombre,'Magnitudes y mediciones');
});
test('intento en curso se reanuda y una entrega repetida no recalifica',async()=>{
  const {f,a}=await setup();FuenteDemo.salir();const u=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,u);const i=await est.iniciar(a.id);assert.equal((await est.iniciar(a.id)).id,i.id);
  const first=await est.entregar(i.id,eCompleta);assert.equal((await est.entregar(i.id,{eventos:[],respuestas:[],datos:{}})).resultado?.nota,first.resultado?.nota);
  const j=await est.iniciar(a.id);await est.entregar(j.id,eCompleta);await assert.rejects(est.iniciar(a.id),/Agotaste/);
});
test('notas cero y pendientes se distinguen en actas',async()=>{
  const {f,a}=await setup();FuenteDemo.salir();const u=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,u);const i=await est.iniciar(a.id);await est.entregar(i.id,{eventos:[],respuestas:[-1],datos:{}});FuenteDemo.salir();const t=(await f.ingresarDemo('docente')).usuario;const rows=tabla(await academico(f,t).seguimiento(a.id));assert.equal(rows.find(r=>r[0]==='Estudiante Demo')?.[2],0);assert.equal(rows.find(r=>r[1]==='Pendiente')?.[2],'');
});
test('valida parámetros y protege ámbitos docentes en modo demo',async()=>{
  const {f,a}=await setup();FuenteDemo.salir();const s=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,s);await assert.rejects(est.panel(),/docente/);await assert.rejects(est.seguimiento(a.id),/docente/);
  assert.throws(()=>validarDefinicion({...PLANTILLAS[0],pesoTeoria:120}),/Peso/);
  assert.throws(()=>validarDefinicion({...PLANTILLAS[0],preguntas:[]}),/preguntas/);
});
test('la rúbrica premia evidencia completa y nunca inventa un resultado faltante',()=>{
  const r=evaluar(PLANTILLAS[0],eCompleta,5);assert.equal(r.nota,20);
  assert.equal(evaluar(PLANTILLAS[0],{eventos:[],respuestas:[],datos:{}},3).nota,0);
  assert.equal(evaluar(PLANTILLAS[0],{...eCompleta,eventos:eCompleta.eventos.filter(e=>e.tipo!=='calcular')},3).criterios[1].puntos,0);
  const mal=evaluar(PLANTILLAS[0],{...eCompleta,eventos:eCompleta.eventos.map(e=>e.tipo==='calcular'?{...e,valor:5}:e),datos:{resultado:5}},3);
  assert.equal(mal.criterios[1].puntos,0);
});
test('las plantillas de medición, átomo y molécula califican sus acciones',()=>{
  const med=evaluar(PLANTILLAS[1],{eventos:[evento('agregar',25),evento('menisco',25),evento('registrar',25)],respuestas:[1],datos:{resultado:25}},2);assert.equal(med.nota,20);
  const ato=evaluar(PLANTILLAS[2],{eventos:[evento('protones',6),evento('neutrones',6),evento('electrones',6),evento('comprobar',12)],respuestas:[0],datos:{protones:6,neutrones:6,electrones:6,comprobado:1}},2);assert.equal(ato.nota,20);
  const mol=evaluar(PLANTILLAS[3],{eventos:[evento('rotar',80),evento('geometria','angular')],respuestas:[0],datos:{geometria:'angular'}},2);assert.equal(mol.nota,20);
  assert.equal(evaluar(PLANTILLAS[4],{eventos:[],respuestas:[1],datos:{}},2).nota,20);
  assert.equal(evaluar(PLANTILLAS[5],{eventos:[evento('camara_observar','Sólido'),evento('camara_cambiar',300),evento('camara_registrar','Líquido')],respuestas:[0],datos:{fase:'Líquido'}},2).nota,20);
});
test('el docente personaliza pesos e instrucciones sin afectar versiones publicadas',()=>{
 const d=validarDefinicion({...PLANTILLAS[0],pesoProcedimiento:70,pasosGuia:['Leer masa','Leer volumen','Sumergir','Leer volumen final','Calcular']});
 const r=evaluar(d,eCompleta,2);assert.equal(r.nota,20);assert.equal(r.criterios[0].maximo,9.8);assert.equal(r.criterios[1].maximo,4.2);
 assert.throws(()=>validarDefinicion({...d,pasosGuia:[]}),/instrucciones/);
});
test('rechaza secuencia temporal inválida, pistas no permitidas y plazo vencido',()=>{
  assert.throws(()=>evaluar(PLANTILLAS[4],{eventos:[evento('pista','',0)],respuestas:[1],datos:{}},2),/pistas/);
  assert.throws(()=>evaluar(PLANTILLAS[0],{eventos:[evento('balanza',54,2),evento('sumergir',1,1)],respuestas:[],datos:{}},4),/Secuencia/);
  const a={definicion:PLANTILLAS[0],vence:'2020-01-01T00:00:00Z'} as Asignacion;assert.throws(()=>validarInicio(a,[]),/plazo/);
  assert.throws(()=>segundosIntento({iniciado:'2020-01-01T00:00:00Z'} as Intento,{...a,vence:null}),/tiempo/);
});
test('exporta PDF, XLSX y CSV reales',async()=>{
  const {detalle}=await entrega();const blobs:Blob[]=[];const names:string[]=[];
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({download:'',href:'',click(){names.push(this.download);}})}});
  const old=URL.createObjectURL;URL.createObjectURL=(blob:any)=>{blobs.push(blob);return 'blob:test';};
  const revoke=URL.revokeObjectURL;URL.revokeObjectURL=()=>{};
  try{exportarPDF(detalle,'Docente Demo');exportarExcel(detalle);exportarCSV(detalle);assert.equal(blobs.length,3);assert.ok(names[0].endsWith('.pdf'));assert.ok(names[1].endsWith('.xlsx'));assert.ok(names[2].endsWith('.csv'));
    const data=await Promise.all(blobs.map(async b=>Buffer.from(await b.arrayBuffer())));assert.ok(data[0].toString('latin1').startsWith('%PDF-1.4'));assert.equal(data[1].readUInt32LE(0),0x04034b50);assert.ok(data[2].toString().includes('Estudiante Demo'));
    if(process.env.ARC_TEST_OUTPUT){mkdirSync(process.env.ARC_TEST_OUTPUT,{recursive:true});for(let n=0;n<data.length;n++)writeFileSync(process.env.ARC_TEST_OUTPUT+'/'+names[n],data[n]);}
  }finally{URL.createObjectURL=old;URL.revokeObjectURL=revoke;}
});

test('modalidad exclusivamente práctica: no hay preguntas ni criterio teórico, nota sobre 20',()=>{
 const d=validarDefinicion(cambiarModalidad(PLANTILLAS[0],'practica'));
 assert.equal(d.pesoTeoria,0);assert.deepEqual(d.preguntas,[]);assert.equal(modalidad(d),'practica');
 const e={...eCompleta,respuestas:[]};const resultado=evaluar(d,e,5);
 assert.equal(resultado.nota,20);assert.equal(resultado.teoria,null);assert.equal(resultado.criterios.length,2);
 const m=cambiarModalidad(d,'mixta');assert.equal(m.pesoTeoria,30);assert.ok(m.preguntas.length);
 const t=cambiarModalidad(m,'teorica');assert.equal(t.tipo,'teoria');assert.equal(t.pesoTeoria,100);
});
test('escenario de densidad configurable, objetivo y tolerancia se reflejan en la nota',()=>{
 const d=validarDefinicion({...cambiarModalidad(PLANTILLAS[0],'practica'),escenarioDensidad:{masa:80,volumenInicial:30,volumenFinal:50},tolerancia:2});
 assert.equal(d.objetivo,4);
 const e={eventos:[evento('balanza',80),evento('volumen_inicial',30),evento('sumergir',1),evento('volumen_final',50),evento('calcular',4)],respuestas:[],datos:{resultado:4}};
 assert.equal(evaluar(d,e,3).nota,20);
 const impreciso={...e,eventos:e.eventos.map(x=>x.tipo==='calcular'?{...x,valor:4.12}:x),datos:{resultado:4.12}};
 assert.ok(evaluar(d,impreciso,3).nota<20);
 assert.throws(()=>validarDefinicion({...d,escenarioDensidad:{masa:80,volumenInicial:50,volumenFinal:30}}),/Densidad/);
});
test('solo las acciones seleccionadas se califican en el procedimiento',()=>{
 const d=validarDefinicion({...cambiarModalidad(PLANTILLAS[1],'practica'),pasosEvaluados:['registrar','agregar']});
 assert.deepEqual(pasosEvaluables(d),['agregar','registrar']);
 const e={eventos:[evento('agregar',25),evento('registrar',25)],respuestas:[],datos:{resultado:25}};
 assert.equal(evaluar(d,e,3).nota,20);assert.equal(evaluar(d,e,3).totalPasos,2);
 assert.throws(()=>validarDefinicion({...d,pasosEvaluados:[]}),/paso verificable/);
 assert.throws(()=>validarDefinicion({...d,pasosEvaluados:['balanza']}),/paso verificable/);
});
test('nueva práctica exclusivamente experimental se publica y entrega sin un cuestionario',async()=>{
 const {f,doc,aula}=await setup();
 const p=await doc.guardar({...cambiarModalidad(PLANTILLAS[1],'practica'),titulo:'Medición experimental',objetivo:40,pasosEvaluados:['agregar','registrar']});
 const a=await doc.publicar({practicaId:p.id,aulaId:aula.id,vence:null});
 FuenteDemo.salir();const u=(await f.ingresarDemo('estudiante')).usuario;const est=academico(f,u);
 const t=(await est.tareas()).find(t=>t.asignacion.id===a.id)!;
 assert.equal(t.asignacion.definicion.preguntas.length,0);assert.equal(t.asignacion.definicion.objetivo,40);
 const i=await est.iniciar(a.id);
 const r=await est.entregar(i.id,{eventos:[evento('agregar',40),evento('menisco',40),evento('registrar',40)],datos:{resultado:40},respuestas:[]});
 assert.equal(r.resultado?.nota,20);assert.equal(r.resultado?.teoria,null);assert.equal(r.resultado?.totalPasos,2);
});

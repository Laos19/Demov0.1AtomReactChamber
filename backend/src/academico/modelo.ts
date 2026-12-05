/** Dominio académico compartido: evaluación determinista y currículo. */
export type TipoPractica = 'teoria' | 'densidad' | 'medicion' | 'atomo' | 'molecula' | 'camara';
export interface Unidad { id: string; titulo: string; temas: string[] }
export const UNIDADES: Unidad[] = [
  {id:'u1',titulo:'Química y magnitudes',temas:['Medición y densidad','Magnitudes y unidades']},
  {id:'u2',titulo:'Materia y sus estados',temas:['Estados de la materia','Cambios físicos']},
  {id:'u3',titulo:'Clasificación de la materia',temas:['Sustancias y mezclas','Separación de mezclas']},
  {id:'u4',titulo:'Estructura atómica',temas:['Protones, neutrones y electrones','Isótopos']},
  {id:'u5',titulo:'Zona extranuclear',temas:['Configuración electrónica']},
  {id:'u6',titulo:'Tabla periódica',temas:['Elementos y familias']},
  {id:'u7',titulo:'Enlaces químicos',temas:['Enlaces y geometría molecular']},
  {id:'u8',titulo:'Nomenclatura',temas:['Compuestos y fórmulas']},
  {id:'u9',titulo:'Reacciones químicas',temas:['Representación de reacciones']},
  {id:'u10',titulo:'Estequiometría',temas:['Relaciones cuantitativas']},
  {id:'u11',titulo:'Disoluciones',temas:['Mediciones y concentración']},
  {id:'u12',titulo:'Ácidos y bases',temas:['Conceptos e indicadores']},
  {id:'u13',titulo:'Química orgánica',temas:['Estructuras moleculares']},
];
export const TIPOS: Record<TipoPractica,string> = {teoria:'Cuestionario teórico',densidad:'Densidad virtual',medicion:'Mesa experimental · agua',atomo:'Constructor atómico',molecula:'Explorador molecular 3D',camara:'Cámara molecular ARC'};
export const ATOMOS = [{simbolo:'H',nombre:'Hidrógeno',z:1,n:0},{simbolo:'He',nombre:'Helio',z:2,n:2},{simbolo:'C',nombre:'Carbono',z:6,n:6},{simbolo:'N',nombre:'Nitrógeno',z:7,n:7},{simbolo:'O',nombre:'Oxígeno',z:8,n:8},{simbolo:'Ne',nombre:'Neón',z:10,n:10}];
export const MOLECULAS = [{id:'agua',nombre:'Agua',formula:'H₂O',geometria:'angular'},{id:'co2',nombre:'Dióxido de carbono',formula:'CO₂',geometria:'lineal'},{id:'metano',nombre:'Metano',formula:'CH₄',geometria:'tetraedrica'}];
export const FASES = ['Sólido','Líquido','Gas'];
export const GEOMETRIAS = ['angular','lineal','tetraedrica'];
export interface Pregunta { texto:string; opciones:string[]; correcta:number }
export type ModalidadAcademica = 'teorica' | 'practica' | 'mixta';
export interface EscenarioDensidad { masa:number; volumenInicial:number; volumenFinal:number }
export interface Definicion {
  titulo:string; unidad:string; tema:string; instrucciones:string; tipo:TipoPractica; unidadNombre?:string; ordenUnidad?:number;
  minutos:number; intentos:number; quimi:boolean; pista:string; pesoTeoria:number; pesoProcedimiento?:number; pasosGuia?:string[]; pasosEvaluados?:string[]; escenarioDensidad?:EscenarioDensidad; tolerancia?:number;
  preguntas:Pregunta[]; objetivo:number; atomo:string; molecula:string;
}
export interface Practica { id:string; definicion:Definicion; creada:string; version:number }
export interface Asignacion { id:string; practicaId:string; version:number; definicion:Definicion; aulaId:number; aulaNombre:string; docenteId:number; vence:string|null; publicada:string }
export interface Evento { tipo:string; segundo:number; valor?:number|string }
export interface Evidencia { eventos:Evento[]; respuestas:number[]; datos:Record<string,number|string> }
export interface Criterio { nombre:string; puntos:number; maximo:number; retroalimentacion:string }
export interface Resultado { nota:number; literal:string; practica:number|null; teoria:number|null; criterios:Criterio[]; aciertos:number; totalPreguntas:number; pistas:number; acciones:number; segundos:number; errores:number; pasos:number; totalPasos:number }
export interface Intento { id:string; asignacionId:string; estudianteId:number; nombre:string; iniciado:string; finalizado:string|null; resultado:Resultado|null; evidencia:Evidencia|null }
export interface Fila { id:number; nombre:string; intentos:Intento[] }
export interface PanelAcademico { unidades:Unidad[]; practicas:Practica[]; asignaciones:Asignacion[] }
export interface DetalleAcademico { asignacion:Asignacion; filas:Fila[] }
export interface Tarea { asignacion:Asignacion; intentos:Intento[] }
export interface Publicar { practicaId:string; aulaId:number; vence:string|null }
export const ETIQUETAS_EVENTO:Record<string,string>={balanza:'Lectura de balanza',volumen_inicial:'Volumen inicial',sumergir:'Objeto sumergido',volumen_final:'Volumen final',calcular:'Resultado registrado',agregar:'Agua añadida',retirar:'Agua retirada',menisco:'Lectura de menisco',registrar:'Medición registrada',protones:'Protones ajustados',neutrones:'Neutrones ajustados',electrones:'Electrones ajustados',comprobar:'Modelo comprobado',rotar:'Modelo rotado',representacion:'Representación cambiada',geometria:'Geometría seleccionada',pista:'Pista consultada',respuesta:'Pregunta respondida',camara_observar:'Estado inicial observado',camara_cambiar:'Temperatura de cámara ajustada',camara_registrar:'Fase final registrada'};
export const PASOS:Record<TipoPractica,string[]>={teoria:[],densidad:['balanza','volumen_inicial','sumergir','volumen_final','calcular'],medicion:['agregar','menisco','registrar'],atomo:['protones','neutrones','electrones','comprobar'],molecula:['rotar','geometria'],camara:['camara_observar','camara_cambiar','camara_registrar']};
export const PLANTILLAS:Definicion[] = [
  {titulo:'Densidad por desplazamiento',unidad:'u1',tema:'Medición y densidad',instrucciones:'Observa la masa, mide el volumen inicial y final del líquido virtual y calcula la densidad del sólido.',tipo:'densidad',minutos:15,intentos:2,quimi:true,pista:'Divide la masa entre la diferencia de los dos volúmenes.',pesoTeoria:30,preguntas:[{texto:'¿Qué magnitud relaciona masa y volumen?',opciones:['Densidad','Temperatura','Longitud'],correcta:0}],objetivo:2.7,atomo:'C',molecula:'agua'},
  {titulo:'Medición de agua en probeta',unidad:'u1',tema:'Medición y densidad',instrucciones:'Utiliza la mesa virtual para medir el volumen solicitado. Registra la medición después de consultar el menisco.',tipo:'medicion',minutos:10,intentos:2,quimi:true,pista:'Observa la escala de la probeta a la altura del menisco.',pesoTeoria:30,preguntas:[{texto:'¿Qué instrumento sirve para medir volumen?',opciones:['Balanza','Probeta','Termómetro'],correcta:1}],objetivo:25,atomo:'C',molecula:'agua'},
  {titulo:'Construye un átomo neutro',unidad:'u4',tema:'Protones, neutrones y electrones',instrucciones:'Construye el átomo indicado ajustando sus partículas subatómicas y verifica el modelo.',tipo:'atomo',minutos:10,intentos:2,quimi:true,pista:'Un átomo neutro tiene igual cantidad de protones y electrones.',pesoTeoria:30,preguntas:[{texto:'¿Qué partícula determina el número atómico?',opciones:['Protón','Neutrón','Electrón'],correcta:0}],objetivo:0,atomo:'C',molecula:'agua'},
  {titulo:'Explora la geometría molecular',unidad:'u7',tema:'Enlaces y geometría molecular',instrucciones:'Gira el modelo tridimensional e identifica su geometría.',tipo:'molecula',minutos:10,intentos:2,quimi:true,pista:'Observa la disposición de los enlaces en el espacio.',pesoTeoria:30,preguntas:[{texto:'¿Qué representa una esfera en el modelo de bolas y varillas?',opciones:['Un átomo','Un recipiente','Una unidad de masa'],correcta:0}],objetivo:0,atomo:'C',molecula:'agua'},
  {titulo:'Evaluación de conocimientos',unidad:'u2',tema:'Estados de la materia',instrucciones:'Selecciona una alternativa por pregunta.',tipo:'teoria',minutos:15,intentos:2,quimi:false,pista:'',pesoTeoria:100,preguntas:[{texto:'¿En qué estado tiene la materia forma y volumen definidos?',opciones:['Gas','Sólido','Líquido'],correcta:1}],objetivo:0,atomo:'C',molecula:'agua'},
  {titulo:'Observa los estados de la materia en ARC',unidad:'u2',tema:'Estados de la materia',instrucciones:'Observa el estado inicial de la cámara de agua, cambia la temperatura virtual y registra la fase objetivo una vez estabilizada.',tipo:'camara',minutos:15,intentos:2,quimi:true,pista:'Observa cómo cambia el movimiento de las moléculas con la temperatura.',pesoTeoria:30,preguntas:[{texto:'¿Qué representa la temperatura en el modelo?',opciones:['Agitación térmica de las partículas','Número de átomos','Color del recipiente'],correcta:0}],objetivo:2,atomo:'C',molecula:'agua'},
];
export const MODALIDADES:Record<ModalidadAcademica,string>={teorica:'Solo teoría',practica:'Solo práctica',mixta:'Teoría + práctica'};
export function modalidad(d:Definicion):ModalidadAcademica{
  return d.tipo==='teoria'||d.pesoTeoria===100?'teorica':d.pesoTeoria===0?'practica':'mixta';
}
export function escenarioDensidad(d:Definicion):EscenarioDensidad {
  return d.escenarioDensidad??{masa:54,volumenInicial:50,volumenFinal:70};
}
export function objetivoPractico(d:Definicion):number{
  if(d.tipo!=='densidad')return d.objetivo;
  const c=escenarioDensidad(d);return c.masa/(c.volumenFinal-c.volumenInicial);
}
export function pasosEvaluables(d:Definicion):string[]{
  const disponibles=PASOS[d.tipo];
  return d.pasosEvaluados?disponibles.filter(p=>d.pasosEvaluados!.includes(p)):disponibles;
}
/** Modifica la modalidad sin perder los metadatos de la práctica. Las preguntas de 0% no se califican. */
export function cambiarModalidad(d:Definicion,m:ModalidadAcademica,simulador:Exclude<TipoPractica,'teoria'>='densidad'):Definicion{
  if(m==='teorica')return {...d,tipo:'teoria',pesoTeoria:100,preguntas:d.preguntas.length?d.preguntas:structuredClone(PLANTILLAS[4].preguntas),pasosGuia:undefined,pasosEvaluados:undefined,escenarioDensidad:undefined,tolerancia:undefined};
  const tipo=d.tipo==='teoria'?simulador:d.tipo;
  const plantilla=PLANTILLAS.find(p=>p.tipo===tipo)!;
  const base=d.tipo===tipo?d:{...d,tipo,objetivo:plantilla.objetivo,atomo:plantilla.atomo,molecula:plantilla.molecula,pasosGuia:undefined,pasosEvaluados:undefined,escenarioDensidad:undefined,tolerancia:undefined};
  if(m==='practica')return {...base,pesoTeoria:0,preguntas:[]};
  return {...base,pesoTeoria:d.pesoTeoria>0&&d.pesoTeoria<100?d.pesoTeoria:30,preguntas:d.preguntas.length?d.preguntas:structuredClone(plantilla.preguntas)};
}
export function validarDefinicion(d:Definicion):Definicion {
  if (!d || typeof d !== 'object' || !Object.hasOwn(TIPOS,d.tipo)) throw Error('Tipo de práctica inválido.');
  for(const v of [d.titulo,d.unidad,d.tema,d.instrucciones]) if(typeof v!=='string'||!v.trim()||v.length>2000) throw Error('Completa título, unidad, tema e instrucciones.');
  if(d.titulo.length>120||d.tema.length>140||typeof d.quimi!=='boolean'||typeof d.pista!=='string'||d.pista.length>2000) throw Error('Revisa la configuración.');
  if(!Number.isInteger(d.minutos)||d.minutos<1||d.minutos>180||!Number.isInteger(d.intentos)||d.intentos<1||d.intentos>10) throw Error('Tiempo: 1–180 minutos. Intentos: 1–10.');
  if(!Number.isInteger(d.pesoTeoria)||d.pesoTeoria<0||d.pesoTeoria>100||(d.tipo==='teoria'&&d.pesoTeoria!==100)) throw Error('Peso teórico inválido.');
  if(d.pesoProcedimiento!==undefined&&(!Number.isInteger(d.pesoProcedimiento)||d.pesoProcedimiento<0||d.pesoProcedimiento>100))throw Error('Peso de procedimiento inválido.');
  if(d.pasosEvaluados!==undefined&&(!Array.isArray(d.pasosEvaluados)||new Set(d.pasosEvaluados).size!==d.pasosEvaluados.length||d.pasosEvaluados.some(p=>!PASOS[d.tipo].includes(p))||(d.tipo!=='teoria'&&d.pasosEvaluados.length===0&&(d.pesoProcedimiento??40)>0)))throw Error('Selecciona al menos un paso verificable o asigna 0% al procedimiento.');
  if(d.tipo==='densidad'){
    const c=escenarioDensidad(d);
    if(!c||!Number.isFinite(c.masa)||c.masa<1||c.masa>500||!Number.isInteger(c.volumenInicial)||!Number.isInteger(c.volumenFinal)||c.volumenInicial<5||c.volumenFinal>100||c.volumenFinal-c.volumenInicial<1)throw Error('Densidad: masa de 1 a 500 g y volumen inicial menor al final (5–100 mL).');
  }
  if(d.tolerancia!==undefined&&(!Number.isInteger(d.tolerancia)||d.tolerancia<1||d.tolerancia>20))throw Error('Tolerancia: entre 1% y 20%.');
  if(d.pasosGuia!==undefined&&(!Array.isArray(d.pasosGuia)||d.pasosGuia.length!==PASOS[d.tipo].length||d.pasosGuia.some(p=>typeof p!=='string'||!p.trim()||p.length>200)))throw Error('Completa las instrucciones de cada paso.');
  if(!Array.isArray(d.preguntas)||d.preguntas.length>25||(!d.preguntas.length&&d.pesoTeoria>0)) throw Error('Añade preguntas para la parte teórica.');
  for(const p of d.preguntas) if(!p||typeof p.texto!=='string'||!p.texto.trim()||p.texto.length>500||!Array.isArray(p.opciones)||p.opciones.length<2||p.opciones.length>5||p.opciones.some(o=>typeof o!=='string'||!o.trim()||o.length>300)||!Number.isInteger(p.correcta)||p.correcta<0||p.correcta>=p.opciones.length) throw Error('Completa el enunciado, las opciones y la respuesta correcta.');
  if(!Number.isFinite(d.objetivo)||(d.tipo==='medicion'&&(d.objetivo<5||d.objetivo>100||d.objetivo%5!==0))||(d.tipo==='camara'&&(!Number.isInteger(d.objetivo)||d.objetivo<1||d.objetivo>3))||!ATOMOS.some(a=>a.simbolo===d.atomo)||!MOLECULAS.some(m=>m.id===d.molecula)) throw Error('Objetivo de simulación inválido (volumen en múltiplos de 5).');
  const normalizado=d.pesoTeoria===0?{...d,preguntas:[]}:d;
  return structuredClone({...normalizado,objetivo:objetivoPractico(d),pasosEvaluados:d.pasosEvaluados?pasosEvaluables(d):undefined});
}
export function validarUnidades(u:Unidad[]):Unidad[] {
  if(!Array.isArray(u)||u.length<1||u.length>40||u.some(x=>!x||typeof x.id!=='string'||!x.id||x.id.length>80||typeof x.titulo!=='string'||!x.titulo.trim()||x.titulo.length>120||!Array.isArray(x.temas)||x.temas.length<1||x.temas.length>25||x.temas.some(t=>typeof t!=='string'||!t.trim()||t.length>140))||new Set(u.map(x=>x.id)).size!==u.length) throw Error('Revisa las unidades y sus temas.');
  return structuredClone(u);
}
export function conUnidad(d:Definicion,unidades:Unidad[]):Definicion {
  const i=unidades.findIndex(u=>u.id===d.unidad&&u.temas.includes(d.tema));
  if(i<0)throw Error('Selecciona una unidad y tema vigentes.');
  return {...d,unidadNombre:unidades[i].titulo,ordenUnidad:i+1};
}
export function publicacionEstudiante(a:Asignacion):Asignacion {
  return {...a,definicion:{...a.definicion,preguntas:a.definicion.preguntas.map(p=>({...p,correcta:-1}))}};
}
export function evaluar(d:Definicion,e:Evidencia,segundos:number):Resultado {
  if(!e||!Array.isArray(e.eventos)||e.eventos.length>2000||!Array.isArray(e.respuestas)||e.respuestas.length>d.preguntas.length||!e.datos||typeof e.datos!=='object'||Array.isArray(e.datos)) throw Error('Evidencia inválida.');
  const eventos=e.eventos;
  let anterior=0;
  for(const ev of eventos){
    if(!ev||!Object.hasOwn(ETIQUETAS_EVENTO,ev.tipo)||!Number.isFinite(ev.segundo)||ev.segundo<anterior||ev.segundo>segundos+10||(ev.valor!==undefined&&!(typeof ev.valor==='string'&&ev.valor.length<=80)&&!(typeof ev.valor==='number'&&Number.isFinite(ev.valor)))) throw Error('Secuencia de eventos inválida.');
    anterior=ev.segundo;
  }
  if(Object.keys(e.datos).length>32||Object.values(e.datos).some(v=>typeof v==='string'?v.length>100:typeof v!=='number'||!Number.isFinite(v)))throw Error('Datos experimentales inválidos.');
  if(!d.quimi&&eventos.some(x=>x.tipo==='pista')) throw Error('Las pistas no están habilitadas para esta evaluación.');
  if(e.respuestas.some((r,i)=>!Number.isInteger(r)||r< -1||r>=d.preguntas[i].opciones.length)) throw Error('Respuesta inválida.');
  const round=(n:number)=>Math.round(n*100)/100;
  const pasos=pasosEvaluables(d);let indice=0;
  for(const ev of eventos) if(ev.tipo===pasos[indice]) indice++;
  const fraccion=pasos.length?indice/pasos.length:d.tipo==='teoria'?1:0;
  let exactitud=0; let mensaje='Completa las acciones y registra un resultado.';
  const n=(k:string)=>typeof e.datos[k]==='number'&&Number.isFinite(e.datos[k])?e.datos[k] as number:NaN;
  if(d.tipo==='densidad'||d.tipo==='medicion'){
    const valor=n('resultado'), objetivo=objetivoPractico(d);
    const tipoRegistro=d.tipo==='densidad'?'calcular':'registrar';
    const ultimo=eventos.filter(x=>x.tipo===tipoRegistro).at(-1);
    const error=Number.isFinite(valor)&&valor>=0&&ultimo?.valor===valor?Math.abs(valor-objetivo)/objetivo:Infinity;
    const tolerancia=(d.tolerancia??5)/100;
    exactitud=error<=tolerancia?1:error<=tolerancia*2?.8:error<=tolerancia*4?.4:0;
    mensaje=Number.isFinite(error)?'Error relativo: '+round(error*100)+'%. Resultado: '+valor+'.':'No hay una medición final registrada.';
  }else if(d.tipo==='atomo'){
    const a=ATOMOS.find(x=>x.simbolo===d.atomo)!;const cierre=eventos.findLastIndex(x=>x.tipo==='comprobar');
    const ult=(tipo:string)=>eventos.slice(0,cierre+1).filter(x=>x.tipo===tipo).at(-1)?.valor;
    const correctos=[ult('protones')===a.z,ult('neutrones')===a.n,ult('electrones')===a.z].filter(Boolean).length;
    exactitud=cierre>=0&&e.datos.comprobado===1?correctos/3:0;mensaje=correctos+' de 3 cantidades subatómicas correctas.';
  }else if(d.tipo==='camara'){
    const registro=eventos.filter(x=>x.tipo==='camara_registrar').at(-1);
    const fase=FASES[d.objetivo-1];
    exactitud=registro?.valor===fase&&e.datos.fase===fase?1:0;mensaje=registro?'Fase virtual registrada: '+registro.valor+'.':'No se registró una fase final.';
  }else if(d.tipo==='molecula'){
    exactitud=eventos.some(x=>x.tipo==='geometria'&&x.valor===e.datos.geometria)&&e.datos.geometria===MOLECULAS.find(x=>x.id===d.molecula)?.geometria?1:0;
    mensaje=exactitud?'Geometría identificada correctamente.':'Revisa la disposición espacial del modelo.';
  }
  const aciertos=d.preguntas.filter((p,i)=>e.respuestas[i]===p.correcta).length;
  const teoria=d.preguntas.length?round(20*aciertos/d.preguntas.length):null;
  const peso=d.tipo==='teoria'?1:d.pesoTeoria/100;
  const maxPractico=20*(1-peso), maxTeoria=20*peso;
  const pesoProc=(d.pesoProcedimiento??40)/100;
  const practica=d.tipo==='teoria'?null:round(20*(pesoProc*fraccion+(1-pesoProc)*exactitud));
  const criterios:Criterio[]=[];
  if(maxPractico>0) criterios.push({nombre:'Procedimiento y secuencia',puntos:round(maxPractico*pesoProc*fraccion),maximo:round(maxPractico*pesoProc),retroalimentacion:indice+' de '+pasos.length+' pasos en orden.'},{nombre:'Exactitud / resultado',puntos:round(maxPractico*(1-pesoProc)*exactitud),maximo:round(maxPractico*(1-pesoProc)),retroalimentacion:mensaje});
  if(maxTeoria>0) criterios.push({nombre:'Conocimiento teórico',puntos:round(maxTeoria*aciertos/d.preguntas.length),maximo:round(maxTeoria),retroalimentacion:aciertos+' de '+d.preguntas.length+' respuestas correctas.'});
  const nota=round(Math.min(20,criterios.reduce((s,c)=>s+c.puntos,0)));
  return {nota,literal:nota>=18?'AD':nota>=14?'A':nota>=11?'B':'C',practica,teoria,criterios,aciertos,totalPreguntas:d.preguntas.length,pistas:eventos.filter(x=>x.tipo==='pista').length,acciones:eventos.length,segundos:Math.max(0,Math.round(segundos)),errores:(d.preguntas.length-aciertos)+(d.tipo==='teoria'?0:exactitud===1?0:1),pasos:indice,totalPasos:pasos.length};
}
export function validarInicio(a:Asignacion,previos:Intento[],ahora=Date.now()) {
  if(a.vence&&Date.parse(a.vence)<ahora) throw Error('El plazo de entrega terminó.');
  if(previos.length>=a.definicion.intentos) throw Error('Agotaste los intentos permitidos.');
}
export function segundosIntento(i:Intento, a:Asignacion, ahora=Date.now()) {
  const seg=Math.max(0,Math.floor((ahora-Date.parse(i.iniciado))/1000));
  if(a.vence&&Date.parse(a.vence)<ahora) throw Error('El plazo de entrega terminó.');
  if(seg>a.definicion.minutos*60+5) throw Error('El tiempo del intento terminó.');
  return seg;
}

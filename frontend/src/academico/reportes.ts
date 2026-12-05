import type { DetalleAcademico, Fila, Intento } from '../../../backend/src/academico/modelo';
export const ultimo=(f:Fila):Intento|undefined=>[...f.intentos].reverse().find(i=>i.finalizado&&i.resultado);
export function tabla(d:DetalleAcademico){
  return [['Estudiante','Estado','Nota / 20','Logro','Práctica / 20','Teoría / 20','Intentos','Tiempo (min)','Pistas','Errores','Pasos'],
    ...d.filas.map(f=>{const r=ultimo(f)?.resultado;return [f.nombre,r?'Entregado':f.intentos.length?'En curso / sin entrega':'Pendiente',r?.nota??'',r?.literal??'',r?.practica??'',r?.teoria??'',f.intentos.length,r?Math.round(r.segundos/6)/10:'',r?.pistas??'',r?.errores??'',r&&r.totalPasos?r.pasos+'/'+r.totalPasos:''];})];
}
const safe=(v:string|number)=>typeof v==='string'&&/^[\s\uFEFF]*[=+\-@]/.test(v)?"'"+v:String(v);
function descarga(bytes:BlobPart,mime:string,nombre:string){const u=URL.createObjectURL(new Blob([bytes],{type:mime}));const a=document.createElement('a');a.href=u;a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
const nombre=(d:DetalleAcademico)=>'acta-'+d.asignacion.definicion.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').slice(0,70);
export function exportarCSV(d:DetalleAcademico){descarga('\uFEFF'+tabla(d).map(row=>row.map(v=>'"'+safe(v).replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8',nombre(d)+'.csv');}
const xml=(x:unknown)=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
const enc=new TextEncoder();
function zip(files:Record<string,string>){
  const parts:Uint8Array[]=[];const central:Uint8Array[]=[];let offset=0;
  const crc=(bytes:Uint8Array)=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  const header=(len:number)=>{const a=new Uint8Array(len);return {a,v:new DataView(a.buffer)};};
  for(const [path,value] of Object.entries(files)){
    const name=enc.encode(path),data=enc.encode(value),c=crc(data),h=header(30);
    h.v.setUint32(0,0x04034b50,true);h.v.setUint16(4,20,true);h.v.setUint32(14,c,true);h.v.setUint32(18,data.length,true);h.v.setUint32(22,data.length,true);h.v.setUint16(26,name.length,true);parts.push(h.a,name,data);
    const ch=header(46);ch.v.setUint32(0,0x02014b50,true);ch.v.setUint16(4,20,true);ch.v.setUint16(6,20,true);ch.v.setUint32(16,c,true);ch.v.setUint32(20,data.length,true);ch.v.setUint32(24,data.length,true);ch.v.setUint16(28,name.length,true);ch.v.setUint32(42,offset,true);central.push(ch.a,name);offset+=30+name.length+data.length;
  }
  const end=header(22);end.v.setUint32(0,0x06054b50,true);end.v.setUint16(8,central.length/2,true);end.v.setUint16(10,central.length/2,true);end.v.setUint32(12,central.reduce((n,a)=>n+a.length,0),true);end.v.setUint32(16,offset,true);
  const all=[...parts,...central,end.a],out=new Uint8Array(all.reduce((n,a)=>n+a.length,0));let at=0;for(const a of all){out.set(a,at);at+=a.length;}return out.buffer;
}
export function exportarExcel(d:DetalleAcademico){
  const rows=[['AtomReactChamber · Acta de calificaciones'],[d.asignacion.definicion.titulo,d.asignacion.aulaNombre],['Versión',d.asignacion.version],...tabla(d)];
  const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>';}).join('')+'</row>').join('');
  const files={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Calificaciones" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="24" customWidth="1"/><col min="3" max="11" width="17" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>'
  };
  descarga(zip(files),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',nombre(d)+'.xlsx');
}
// PDF de acta autocontenido, fuente Helvetica, paginación y codificación WinAnsi.
export function exportarPDF(d:DetalleAcademico,docente:string){
  const rows=tabla(d).slice(1),pages=Math.max(1,Math.ceil(rows.length/24));const objects:string[]=['','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const pdfstr=(s:unknown)=>String(s).replace(/[–—]/g,'-').replace(/[^\x20-\xff]/g,'?').replace(/[\\()]/g,c=>'\\'+c);
  const txt=(x:number,y:number,s:unknown,size=10,bold=false)=>'BT /F'+(bold?'2':'1')+' '+size+' Tf '+x+' '+y+' Td ('+pdfstr(s)+') Tj ET\n';
  const ids:number[]=[];
  const notas=rows.map(r=>r[2]).filter((x):x is number=>typeof x==='number');
  for(let pg=0;pg<pages;pg++){
    let stream='0.04 0.45 0.40 rg 32 540 778 42 re f\n1 1 1 rg\n'+txt(45,555,'AtomReactChamber | Acta de calificaciones',18,true)+'0.08 0.14 0.23 rg\n';
    stream+=txt(40,518,d.asignacion.definicion.titulo.slice(0,105),13,true)+txt(40,501,'Aula: '+d.asignacion.aulaNombre+'  |  Docente: '+docente)+txt(40,485,'Versión '+d.asignacion.version+' | Generado: '+new Date().toLocaleDateString('es-PE')+' | Entregados: '+notas.length+'/'+rows.length+' | Promedio: '+(notas.length?(notas.reduce((s,n)=>s+n,0)/notas.length).toFixed(2):'Sin notas'));
    const xs=[42,230,362,410,453,505,555,606,667,720,765];
    const heads=['Estudiante','Estado','Nota','Logro','Práctica','Teoría','Intentos','Min.','Pistas','Errores','Pasos'];
    stream+='0.88 0.92 0.95 rg 32 452 778 22 re f\n0.08 0.14 0.23 rg\n';
    heads.forEach((h,j)=>{stream+=txt(xs[j],460,h,9,true);});
    rows.slice(pg*24,(pg+1)*24).forEach((row,k)=>{const y=440-k*16;if(k%2===0)stream+='0.96 0.97 0.98 rg 32 '+(y-4)+' 778 16 re f\n0.08 0.14 0.23 rg\n';row.forEach((v,j)=>{const value=j===0?String(v).slice(0,32):j===1?String(v).slice(0,22):String(v);stream+=txt(xs[j],y,value,9);});});
    stream+=txt(40,35,'Firma del docente: _________________________',10)+txt(700,35,'Página '+(pg+1)+' de '+pages,10);
    const pageId=objects.length+1,streamId=pageId+1;ids.push(pageId);
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamId+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  }
  objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]='<< /Type /Pages /Count '+pages+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>';
  let out='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=out.length;
  out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  descarga(Uint8Array.from(out,c=>c.charCodeAt(0)&255).buffer,'application/pdf',nombre(d)+'.pdf');
}

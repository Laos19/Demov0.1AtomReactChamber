import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';

/** Diálogo nativo: top layer, navegación por teclado, Escape y devolución del foco. */
export function Dialogo({titulo,subtitulo,cerrar,children}:{titulo:string;subtitulo?:string;cerrar:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const originalOverflow=document.body.style.overflow;
    if(!el.open)el.showModal();
    document.body.style.overflow='hidden';
    return()=>{if(el.open)el.close();document.body.style.overflow=originalOverflow;};
  },[]);
  return <dialog ref={ref} aria-label={titulo} onCancel={e=>{e.preventDefault();cerrar();}} onClick={e=>{if(e.target===e.currentTarget)cerrar();}} className="rounded-ficha border-2 border-tinta bg-superficie text-tinta p-0 shadow-xl backdrop:bg-black/50 overflow-auto" style={{width:'min(94vw,56rem)',maxHeight:'88dvh',margin:'auto'}}>
    <section>
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 p-4 sm:p-5 bg-superficie border-b-2 border-linea">
        <div><h2 className="text-xl font-bold">{titulo}</h2>{subtitulo&&<p className="text-sm text-tinta-suave mt-1">{subtitulo}</p>}</div>
        <button autoFocus type="button" className="btn btn-secundario shrink-0 text-sm" onClick={cerrar}><X size={18}/> Cerrar</button>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  </dialog>;
}

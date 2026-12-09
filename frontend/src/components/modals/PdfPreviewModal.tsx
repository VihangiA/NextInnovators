import React, {useEffect,useState} from 'react';
import type {Booking} from '../../types';
import {attachment} from '../../api';
interface Props {isOpen:boolean;onClose:()=>void;booking:Booking|null}
export const PdfPreviewModal:React.FC<Props>=({isOpen,onClose,booking})=>{
 const [url,setUrl]=useState<string|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{
  setUrl(null);setError('');if(!isOpen||!booking)return;
  let active=true;let objectUrl:string|undefined;setLoading(true);
  (async()=>{
   try {
    const blob=await attachment(booking.id);
    if(active&&blob){objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);}
   } catch(e) {if(active)setError((e as Error).message);}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[isOpen,booking?.id]);
 if(!isOpen||!booking)return null;
 return <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="PDF attachment">
  <div className="bg-white rounded-xl w-full max-w-4xl p-5 space-y-4">
   <div className="flex justify-between gap-4"><h2 className="font-bold">{booking.pdfLetterName||'PDF attachment'}</h2><button onClick={onClose} className="border rounded px-3 py-1">Close</button></div>

   {loading?<p role="status">Loading attachment…</p>:url?<><object data={url+'#toolbar=0'} type="application/pdf" className="w-full h-[60vh]"><p>Preview unavailable. Download the original PDF below.</p></object><a href={url} download={booking.pdfLetterName||'attachment.pdf'} className="inline-block bg-indigo-700 text-white px-4 py-2 rounded">Download PDF</a></>:<p className="bg-amber-50 p-5 rounded">{error||'No attachment is stored for this request.'}</p>}
  </div>
 </div>;
};

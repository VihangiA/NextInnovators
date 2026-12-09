import React,{useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
export function PasswordField({label,value,onChange,required=true,minLength=12,id='password-input'}:{label:string;value:string;onChange:(value:string)=>void;required?:boolean;minLength?:number;id?:string}){
 const [visible,setVisible]=useState(false);
 return <label className="block text-sm font-medium">{label}<div className="relative mt-1"><input id={id} type={visible?'text':'password'} value={value} onChange={e=>onChange(e.target.value)} required={required} minLength={minLength} maxLength={256} autoComplete={label.toLowerCase().includes('current')?'current-password':'new-password'} className="w-full rounded-lg border border-slate-300 pl-3 pr-12 py-2"/><button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} aria-controls={id} className="absolute right-3 top-2.5 text-slate-500">{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>;
}

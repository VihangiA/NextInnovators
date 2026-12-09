let csrfToken='';
export function setCsrf(value:string){csrfToken=value;}
export class ApiError extends Error {constructor(message:string,public status:number){super(message);}}
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const headers=new Headers(options.headers);
 if(options.body && !(options.body instanceof FormData))headers.set('Content-Type','application/json');
 if(options.method && !['GET','HEAD'].includes(options.method.toUpperCase()))headers.set('X-CSRF-Token',csrfToken);
 let response:Response;
 try{response=await fetch('/api'+path,{...options,headers,credentials:'same-origin',cache:'no-store'});}catch{throw new ApiError('Cannot reach the server. Check your connection and try again.',0);}
 if(!response.ok){const body=await response.json().catch(()=>null);throw new ApiError(typeof body?.detail==='string'?body.detail:'The request could not be completed.',response.status);}
 if(response.status===204)return undefined as T;
 return await response.json();
}
export async function attachment(id:string):Promise<Blob>{
 const response=await fetch('/api/bookings/'+encodeURIComponent(id)+'/document',{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw new Error('Unable to load the attachment. Check your access and try again.');
 return response.blob();
}

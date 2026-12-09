import React,{createContext,useContext,useEffect,useState,useRef,useCallback,ReactNode} from 'react';
import type {User,UserRole,Facility,TimetableSession,Booking,Notification,AuditLog,DayOfWeek} from '../types';
import {api,ApiError,setCsrf} from '../api';
import {peakSeats} from '../utils/rules';
type Result={success:boolean;message:string;bookingId?:string};
type Occupancy={facilityId:string;date:string;startTime:string;endTime:string;seatsRequested:number};
type State={currentUser:User|null;allUsers:User[];facilities:Facility[];timetableSessions:TimetableSession[];bookings:Booking[];notifications:Notification[];auditLogs:AuditLog[];occupancy:Occupancy[];serverTime:string;revision:number};
const empty:State={currentUser:null,allUsers:[],facilities:[],timetableSessions:[],bookings:[],notifications:[],auditLogs:[],occupancy:[],serverTime:'',revision:0};
export function getDayOfWeekFromDate(date:string):DayOfWeek{return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(date+'T12:00:00+05:30').getUTCDay()] as DayOfWeek;}
export function isTimeOverlapping(a:string,b:string,c:string,d:string){return a<d && c<b;}
export function sessionApplies(s:TimetableSession,date:string){return s.specificDate?s.specificDate===date:s.dayOfWeek===getDayOfWeekFromDate(date)&&(!s.validFrom||date>=s.validFrom)&&(!s.validUntil||date<=s.validUntil);}
const Context=createContext<ReturnType<typeof useProvider>|undefined>(undefined);
function useProvider(){
 const [state,setState]=useState<State>(empty);const [loading,setLoading]=useState(true);const [connectionError,setConnectionError]=useState('');
 const [bookingToView,openBooking]=useState<string|null>(null);const [serverTimeOffset,setServerTimeOffset]=useState(0);
 const generation=useRef(0);
 const refresh=useCallback(async()=>{
  const gen=generation.current;const started=Date.now();const data=await api<State>('/state');
  if(gen!==generation.current)return;
  setState(previous=>data.revision>=previous.revision?data:previous);
  setServerTimeOffset(new Date(data.serverTime).getTime()-(started+Date.now())/2);setConnectionError('');
 },[]);
 useEffect(()=>{let active=true;(async()=>{
  try{const session=await api('/auth/me');if(!active)return;setCsrf(session.csrfToken);setState(s=>({...s,currentUser:session.user}));if(!session.user.mustChangePassword)await refresh();}
  catch(e){if(active && (!(e instanceof ApiError)||e.status!==401))setConnectionError((e as Error).message);}
  finally{if(active)setLoading(false);}
 })();return()=>{active=false;generation.current++;};},[refresh]);
 const currentUser=state.currentUser;
 useEffect(()=>{
  if(!currentUser||currentUser.mustChangePassword)return;
  const source=new EventSource('/api/events');
  const update=()=>{void refresh().catch(e=>{if(e instanceof ApiError&&e.status===401){generation.current++;setState(empty);setCsrf('');}else setConnectionError(e.message);});};
  source.addEventListener('update',update);
  source.addEventListener('expired',()=>{generation.current++;setState(empty);setCsrf('');source.close();});
  source.onopen=()=>setConnectionError('');source.onerror=()=>setConnectionError('Reconnecting to live updates…');
  const timer=window.setInterval(update,15000); // Recovery after sleep or interrupted event streams.
  window.addEventListener('focus',update);
  return()=>{source.close();window.clearInterval(timer);window.removeEventListener('focus',update);};
 },[currentUser?.id,currentUser?.mustChangePassword,refresh]);
 async function action(path:string,body?:unknown,method='POST'):Promise<Result>{
  try{const result=await api<Result>(path,{method,...(body!==undefined?{body:body instanceof FormData?body:JSON.stringify(body)}:{})});try{await refresh();}catch(e){setConnectionError((e as Error).message);}return result;}
  catch(e){if(e instanceof ApiError&&e.status===401){generation.current++;setState(empty);setCsrf('');}return {success:false,message:(e as Error).message};}
 }
 async function login(role:UserRole,username:string,password:string):Promise<Result>{
  try{generation.current++;const session=await api('/auth/login',{method:'POST',body:JSON.stringify({role,username,password})});setCsrf(session.csrfToken);setState({...empty,currentUser:session.user});openBooking(null);if(!session.user.mustChangePassword)await refresh();return {success:true,message:'Signed in.'};}
  catch(e){return {success:false,message:(e as Error).message};}
 }
 async function logout(){
  try{await api('/auth/logout',{method:'POST'});}catch(e){if(!(e instanceof ApiError)||e.status!==401){setConnectionError((e as Error).message);return;}}
  generation.current++;setState(empty);setCsrf('');openBooking(null);
 }
 async function changePassword(currentPassword:string,newPassword:string):Promise<Result>{
  try{const result=await api('/auth/password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})});setCsrf(result.csrfToken);await refresh();return result;}catch(e){return {success:false,message:(e as Error).message};}
 }
 function checkHallAvailability(code:string,date:string,start:string,end:string,exclude?:string){
  const f=state.facilities.find(f=>f.code===code);
  if(!f||!f.isActive)return {available:false,conflictReason:'Facility unavailable.'};
  if(start<f.openTime!||end>f.closeTime!)return {available:false,conflictReason:'Outside facility opening hours.'};
  const session=state.timetableSessions.find(s=>s.facilityId===f.id&&sessionApplies(s,date)&&isTimeOverlapping(start,end,s.startTime,s.endTime));
  if(session)return {available:false,conflictReason:`${session.moduleCode} ${session.moduleName} (${session.startTime}–${session.endTime})`};
  if(state.occupancy.some(b=>b.facilityId===f.id&&b.date===date&&isTimeOverlapping(start,end,b.startTime,b.endTime))){
   const own=state.bookings.find(b=>b.id===exclude);
   if(!own||own.status!=='APPROVED')return {available:false,conflictReason:'An approved reservation occupies this period.'};
  }
  return {available:true};
 }
 function getLabSlotOccupancy(code:string,date:string,start:string,end:string){
  const f=state.facilities.find(f=>f.code===code);
  const cap=f?.capacity||0;
  const session=state.timetableSessions.find(s=>s.facilityId===f?.id&&sessionApplies(s,date)&&isTimeOverlapping(start,end,s.startTime,s.endTime));
  if(session||!f?.isActive||start<(f?.openTime||'08:00')||end>(f?.closeTime||'18:00'))return {isBlockedByClass:true,blockType:session?.sessionType==='Closure'?'CLOSURE':session?.isRescheduled?'RESCHEDULED':'ACADEMIC',blockedReason:session?`${session.moduleCode} ${session.moduleName}`:'Facility closed',approvedSeats:0,maxCapacity:cap,availableSeats:0,isFull:true};
  const rows=state.occupancy.filter(b=>b.facilityId===f.id&&b.date===date).map(b=>({...b,bookingType:'LAB',facilityCode:code,status:'APPROVED'})) as Booking[];
  const count=peakSeats(rows,code,date,start,end);const full=f.bookingMode==='ROOM'?count>0:count>=cap;
  return {isBlockedByClass:false,blockType:undefined,blockedReason:undefined,approvedSeats:count,maxCapacity:cap,availableSeats:full?0:cap-count,isFull:full};
 }
 async function submitHallBooking(data:{hallId:string;date:string;startTime:string;endTime:string;attendees:number;purpose:string;contactNumber?:string;pdfLetter?:{name:string;size:string;dataUrl:string}}){
  const {hallId,pdfLetter,...rest}=data;const form=new FormData();form.set('payload',JSON.stringify({...rest,facilityId:hallId}));
  if(pdfLetter){const bytes=Uint8Array.from(atob(pdfLetter.dataUrl.split(',')[1]),c=>c.charCodeAt(0));form.set('letter',new Blob([bytes],{type:'application/pdf'}),pdfLetter.name);}
  return action('/bookings/halls',form);
 }
 async function submitLabBooking(data:{labId:string;date:string;startTime:string;endTime:string;purpose:string}){const {labId,...rest}=data;return action('/bookings/labs',{...rest,facilityId:labId});}
 const review=(data:{bookingId:string;action:'approve'|'decline';reason?:string;reassignHallId?:string})=>{const {bookingId,...rest}=data;return action('/bookings/'+encodeURIComponent(bookingId)+'/decision',rest);};
 const cancelBooking=(data:{bookingId:string;reason:string})=>action('/bookings/'+encodeURIComponent(data.bookingId)+'/cancel',{reason:data.reason});
 const addRescheduledSession=(data:{facilityCode:string;date:string;startTime:string;endTime:string;moduleCode:string;moduleName:string;sessionType:'Lecture'|'Practical';instructorInitials:string;batch?:string})=>{const {facilityCode,date,...rest}=data;const f=state.facilities.find(f=>f.code===facilityCode);return action('/timetable',{...rest,facilityId:f?.id,specificDate:date,isRescheduled:true});};
 const markNotificationAsRead=async(id:string)=>{const r=await action('/notifications/'+id+'/read');if(!r.success)setConnectionError(r.message);};
 const markAllNotificationsAsRead=async()=>{const r=await action('/notifications/read-all');if(!r.success)setConnectionError(r.message);};
 return {...state,loading,connectionError,serverTimeOffset,bookingToView,openBooking,refresh,action,login,logout,changePassword,
  switchRole:()=>logout(),unreadNotificationCount:state.notifications.filter(n=>!n.isRead).length,
  checkHallAvailability,getLabSlotOccupancy,submitHallBooking,submitLabBooking,reviewHallBooking:review,reviewLabBooking:review,cancelBooking,addRescheduledSession,
  markNotificationAsRead,markAllNotificationsAsRead,
  addFacility:(data:Omit<Facility,'id'>)=>action('/facilities',data),
  updateFacilityCapacity:(id:string,capacity:number)=>{const f=state.facilities.find(f=>f.id===id);if(!f)return Promise.resolve({success:false,message:'Facility not found.'});const {id:_,assignedInstructor,...data}=f;return action('/facilities/'+id,{...data,capacity},'PUT');},
  toggleFacilityActive:(id:string)=>{const f=state.facilities.find(f=>f.id===id);if(!f)return Promise.resolve({success:false,message:'Facility not found.'});const {id:_,assignedInstructor,...data}=f;return action('/facilities/'+id,{...data,isActive:!f.isActive},'PUT');},
  addUserAccount:(data:Omit<User,'id'>)=>action('/users',data)};
}
export function AppProvider({children}:{children:ReactNode}){const value=useProvider();return <Context.Provider value={value}>{children}</Context.Provider>;}
export function useApp(){const context=useContext(Context);if(!context)throw new Error('AppProvider is required.');return context;}

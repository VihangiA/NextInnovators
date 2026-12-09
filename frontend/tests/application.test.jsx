import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {create,act} from 'react-test-renderer';
import App from '../src/App';
const nativeFetch=globalThis.fetch;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const target=new EventTarget();
globalThis.window=Object.assign(target,{setInterval,clearInterval});
globalThis.EventSource=class{addEventListener(){}close(){}};
globalThis.confirm=()=>true;
function content(node){if(typeof node==='string')return node;return (node?.children||[]).map(content).join(' ');}
async function click(root,label){const b=root.root.findAllByType('button').find(b=>content(b).trim().startsWith(label));assert.ok(b,'Missing control: '+label);await act(async()=>{await b.props.onClick();});}
const roles=[
 ['STUDENT',['Reserve Lab Slot','Reserve Lecture Hall','My Bookings','Resource Catalogue']],
 ['INSTRUCTOR',['Lab Timetable Snapshot','Add Rescheduled Session','Approved Reservations']],
 ['HALL_ADMIN',['Hall Master Calendar','All Hall Bookings']],
 ['DEV_TEAM',['Users','Timetable','Bookings','Audit logs']]
];
for(const [role,tabs] of roles){
 test('authenticated '+role+' screens tolerate a newly initialized database',async()=>{
  const user={id:'00000000-0000-0000-0000-000000000001',role,name:'Account Holder',email:'holder@faculty.local',department:'Computer Engineering',username:'holder',isActive:true,mustChangePassword:false};
  const state={currentUser:user,allUsers:role==='DEV_TEAM'?[user]:[],facilities:[],timetableSessions:[],bookings:[],notifications:[],auditLogs:[],occupancy:[],serverTime:new Date().toISOString(),revision:0};
  globalThis.fetch=async url=>({ok:true,status:200,json:async()=>String(url).endsWith('/auth/me')?{user,csrfToken:'csrf'}:state});
  let root;try{
   await act(async()=>{root=create(<App/>);});await act(async()=>{});
   assert.match(JSON.stringify(root.toJSON()),/Faculty Resource Portal/);
   assert.doesNotMatch(JSON.stringify(root.toJSON()),/Frontend demo|Not connected to a backend|Format: 24/);
   for(const tab of tabs)await click(root,tab);
  }finally{if(root)await act(async()=>root.unmount());globalThis.fetch=nativeFetch;}
 });
}
test('login has a password visibility control without redundant index format or account warnings',async()=>{
 globalThis.fetch=async()=>({ok:false,status:401,json:async()=>({detail:'Sign in'})});let root;
 try{await act(async()=>{root=create(<App/>);});await act(async()=>{});let view=JSON.stringify(root.toJSON());assert.match(view,/Account Role/);assert.doesNotMatch(view,/Demo|demo|Format:|frontend source/);const input=root.root.findByProps({id:'password'});assert.equal(input.props.type,'password');const eye=root.root.findByProps({'aria-controls':'password'});await act(async()=>eye.props.onClick());assert.equal(root.root.findByProps({id:'password'}).props.type,'text');}
 finally{if(root)await act(async()=>root.unmount());globalThis.fetch=nativeFetch;}
});
test('notification click opens the associated server request and approval calls the API',async()=>{
 const user={id:'00000000-0000-0000-0000-000000000001',role:'INSTRUCTOR',name:'Account Holder',email:'holder@faculty.local',department:'Computer Engineering',username:'holder',isActive:true,mustChangePassword:false};
 const facility={id:'00000000-0000-0000-0000-000000000002',name:'Laboratory One',code:'L1',type:'LAB',capacity:2,building:'Engineering',equipment:[],isActive:true,description:'',assignedInstructorId:user.id,assignedInstructor:user.name,openTime:'08:00',closeTime:'18:00',allowedDepartments:['Computer Engineering'],bookingMode:'SEAT'};
 const booking={id:'LAB-20261102-0001',facilityId:facility.id,facilityCode:facility.code,facilityName:facility.name,bookingType:'LAB',studentId:'s1',studentName:'Student One',studentIndex:'24/ENG/001',date:'2099-01-01',startTime:'10:00',endTime:'11:00',seatsRequested:1,purpose:'Coursework',status:'PENDING',createdAt:'2026-11-02T10:30:00Z'};
 const notice={id:'00000000-0000-0000-0000-000000000003',recipientRole:'INSTRUCTOR',recipientUserId:user.id,title:'New reservation request',message:'Review the request',type:'INFO',isRead:false,createdAt:booking.createdAt,relatedBookingId:booking.id};
 let revision=1;const calls=[];
 globalThis.fetch=async(url,options={})=>{
  const path=String(url);calls.push({path,options});let body;
  if(path.endsWith('/auth/me'))body={user,csrfToken:'csrf-secret'};
  else if(path.includes('/decision')){assert.equal(new Headers(options.headers).get('X-CSRF-Token'),'csrf-secret');assert.equal(JSON.parse(options.body).action,'approve');booking.status='APPROVED';revision++;body={success:true,message:'Request approved.'};}
  else if(path.endsWith('/read')){notice.isRead=true;revision++;body={success:true,message:'Read.'};}
  else body={currentUser:user,allUsers:[],facilities:[facility],timetableSessions:[],bookings:[{...booking}],notifications:[{...notice}],auditLogs:[],occupancy:[],serverTime:new Date().toISOString(),revision};
  return {ok:true,status:200,json:async()=>body};
 };
 let root;try{
  await act(async()=>{root=create(<App/>);});await act(async()=>{});
  const bell=root.root.findAllByType('button').find(b=>b.props.title==='Notifications');await act(async()=>bell.props.onClick());
  await click(root,'New reservation request');await act(async()=>{});
  assert.match(JSON.stringify(root.toJSON()),/Request details/);assert.match(JSON.stringify(root.toJSON()),/LAB-20261102-0001/);
  const approve=root.root.findAllByType('button').find(b=>content(b).trim()==='Approve');assert.ok(approve);await act(async()=>{approve.props.onClick();});await act(async()=>{});
  assert.ok(calls.some(c=>c.path.endsWith('/decision')));assert.match(JSON.stringify(root.toJSON()),/Request approved/);
 }finally{if(root)await act(async()=>root.unmount());globalThis.fetch=nativeFetch;}
});

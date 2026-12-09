import React,{useState,useEffect} from 'react';
import {useApp} from '../../context/AppContext';
import {formatTimestamp} from '../../utils/time';
import {PdfPreviewModal} from './PdfPreviewModal';
export function BookingDetailsModal(){
 const {bookingToView,openBooking,bookings,currentUser,action,facilities,checkHallAvailability}=useApp();
 const [pdfOpen,setPdfOpen]=useState(false);const [reason,setReason]=useState('');const [message,setMessage]=useState('');const [target,setTarget]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{setPdfOpen(false);setReason('');setMessage('');setTarget('');},[bookingToView]);
 if(!bookingToView)return null;
 const b=bookings.find(b=>b.id===bookingToView);const staff=currentUser?.role==='INSTRUCTOR'||currentUser?.role==='HALL_ADMIN';
 const close=()=>openBooking(null);
 async function decide(decision:'approve'|'decline'|'cancel'){
  if((decision==='decline'||decision==='cancel')&&!reason.trim()){setMessage('Enter a reason before continuing.');return;}
  setBusy(true);const r=await action('/bookings/'+encodeURIComponent(bookingToView!)+(decision==='cancel'?'/cancel':'/decision'),decision==='cancel'?{reason}:{action:decision,reason,...(target?{reassignHallId:target}:{})});setMessage(r.message);setBusy(false);
 }
 return <>
 <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="booking-heading"><section className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"><header className="flex justify-between gap-4"><h2 id="booking-heading" className="font-bold text-lg">Request details</h2><button onClick={close} disabled={busy} className="border rounded px-3 py-1">Close</button></header>
 {!b?<p>This request is unavailable or you do not have access.</p>:<>
 <p className="font-mono text-sm">{b.id}</p><dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm"><dt>Status</dt><dd className="font-semibold">{b.status}</dd><dt>Facility</dt><dd>{b.facilityName}</dd><dt>Applicant</dt><dd>{b.studentName} ({b.studentIndex})</dd><dt>Booking date</dt><dd>{b.date}</dd><dt>Booking time</dt><dd>{b.startTime}–{b.endTime} (Sri Lanka)</dd><dt>{b.bookingType==='LAB'?'Seats':'Attendees'}</dt><dd>{b.seatsRequested}</dd>{b.contactNumber&&<><dt>Contact</dt><dd>{b.contactNumber}</dd></>}</dl>
 <div><h3 className="font-semibold text-sm">Purpose</h3><p className="text-sm whitespace-pre-wrap">{b.purpose}</p></div>
 <section className="border rounded-lg p-3 space-y-2 text-sm"><h3 className="font-semibold">Request activity</h3><p>Submitted: {formatTimestamp(b.createdAt)}</p>{b.reviewedAt&&<p>{b.status==='DECLINED'?'Declined':'Reviewed'} by {b.reviewedBy}: {formatTimestamp(b.reviewedAt)}</p>}{b.reviewDecisionReason&&<p>Decision reason: {b.reviewDecisionReason}</p>}{b.cancelledAt&&<p>Cancelled by {b.cancelledBy}: {formatTimestamp(b.cancelledAt)}</p>}{b.cancellationReason&&<p>Cancellation reason: {b.cancellationReason}</p>}</section>
 {b.pdfLetterName&&<button onClick={()=>setPdfOpen(true)} className="bg-indigo-700 text-white rounded px-4 py-2">View uploaded PDF</button>}
 {b.status==='PENDING'&&currentUser?.role==='HALL_ADMIN'&&<label className="block text-sm">Allocate hall<select value={target} onChange={e=>setTarget(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1"><option value="">Keep requested hall</option>{facilities.filter(f=>f.type==='HALL'&&f.isActive&&f.capacity>=b.seatsRequested&&checkHallAvailability(f.code,b.date,b.startTime,b.endTime).available).map(f=><option key={f.id} value={f.id}>{f.name} ({f.capacity} seats)</option>)}</select></label>}
 {((staff&&['PENDING','APPROVED'].includes(b.status))||(currentUser?.role==='DEV_TEAM'&&['PENDING','APPROVED'].includes(b.status))||(currentUser?.role==='STUDENT'&&b.status==='PENDING'))&&<div className="border-t pt-4 space-y-3"><label className="block text-sm">Reason / remarks<textarea className="w-full border rounded-lg p-2 mt-1" value={reason} onChange={e=>setReason(e.target.value)} maxLength={1500}/></label><div className="flex flex-wrap gap-2">{staff&&b.status==='PENDING'&&<><button disabled={busy} onClick={()=>void decide('approve')} className="bg-emerald-700 text-white px-4 py-2 rounded-lg">Approve</button><button disabled={busy} onClick={()=>void decide('decline')} className="bg-rose-700 text-white px-4 py-2 rounded-lg">Decline</button></>}{(b.status==='APPROVED'||currentUser?.role==='STUDENT'||currentUser?.role==='DEV_TEAM')&&<button disabled={busy} onClick={()=>{if(confirm('Cancel this reservation and notify the applicant?'))void decide('cancel');}} className="border border-rose-500 text-rose-800 px-4 py-2 rounded-lg">{currentUser?.role==='STUDENT'?'Withdraw request':'Cancel reservation'}</button>}</div></div>}
 {message&&<p role="status" className="p-3 bg-indigo-50 text-sm rounded">{message}</p>}
 <p className="text-xs text-slate-500">Use this reference when contacting staff about the request.</p><button onClick={close} className="border rounded px-4 py-2">Return to requests</button>
 </>}
 </section></div>{b&&<PdfPreviewModal isOpen={pdfOpen} onClose={()=>setPdfOpen(false)} booking={b}/>}
 </>;
}

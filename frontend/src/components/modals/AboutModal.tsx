import React from 'react';
interface Props {isOpen:boolean;onClose:()=>void}
export const AboutModal:React.FC<Props>=({isOpen,onClose})=>{
 if(!isOpen)return null;
 return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60" role="dialog" aria-modal="true" aria-labelledby="about-heading">
 <section className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
  <header className="bg-slate-900 text-white p-6 flex justify-between gap-4"><h2 id="about-heading" className="font-bold">About Faculty Resource Portal</h2><button onClick={onClose} aria-label="Close about">Close</button></header>
  <div className="p-6 space-y-5 text-sm text-slate-700">
   <p>Find lecture halls and computer laboratories, check their schedules, and manage reservation requests in one place.</p>
   <div><h3 className="font-bold text-slate-900">Students</h3><p>Explore facilities, request available halls or lab seats, attach permission letters where needed, and track decisions. Requests remain pending until authorized staff approve them.</p></div>
   <div><h3 className="font-bold text-slate-900">Laboratory instructors</h3><p>Review assigned laboratory requests, check seat availability, and manage rescheduled practical sessions.</p></div>
   <div><h3 className="font-bold text-slate-900">Hall administrators</h3><p>Review hall requests and original attachments, allocate suitable halls, and manage approved reservations.</p></div>
   <div><h3 className="font-bold text-slate-900">System administrators</h3><p>Manage facilities, user accounts, capacities, and activity records.</p></div>
   <p>Academic sessions block student reservations. Timetable colors identify regular practicals, rescheduled practicals, available periods, and full slots. Click a booking notification to open its request details.</p>
   <p>All booking times are shown in Sri Lanka time. Keep your booking reference when asking staff about a request.</p>
  </div>
 </section></div>;
};

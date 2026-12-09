import {hourlySlots} from '../../utils/slots';
import {ScheduleMaintenance} from '../devteam/ManagementDashboard';
import {campusDate} from '../../utils/time';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp, getDayOfWeekFromDate } from '../../context/AppContext';
import { Booking, TimetableSession, Facility } from '../../types';
import {
  Monitor,
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Users,
  AlertTriangle,
  PlusCircle,
  CalendarPlus,
  Layers,
  ArrowUpRight,
  Filter,
  Check,
  X,
  Search,
  Sparkles,
  Info,
} from 'lucide-react';

export const InstructorDashboard: React.FC = () => {
  const {
    currentUser,
    bookingToView,
    openBooking,
    action,
    facilities,
    bookings,
    timetableSessions,
    reviewLabBooking,
    cancelBooking,
    addRescheduledSession,
    getLabSlotOccupancy,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'PENDING_REQUESTS' | 'TIMETABLE_SNAPSHOT' | 'ADD_SESSION' | 'APPROVED_LIST'>('PENDING_REQUESTS');
  useEffect(()=>{if(bookingToView){setActiveTab(bookings.find(b=>b.id===bookingToView)?.status==='PENDING'?'PENDING_REQUESTS':'APPROVED_LIST');}},[bookingToView]);

  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!currentUser) return null;

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Decline Modal State
  const [declineBookingId, setDeclineBookingId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Cancel Approved Reservation Modal State
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('');

  // --- Rescheduled Session Form State ---
  const [reschedFacilityCode, setReschedFacilityCode] = useState('');
  const [reschedDate, setReschedDate] = useState(campusDate);
  const [reschedStartTime, setReschedStartTime] = useState('13:00');
  const [reschedEndTime, setReschedEndTime] = useState('15:00');
  const [reschedModuleCode, setReschedModuleCode] = useState('');
  const [reschedModuleName, setReschedModuleName] = useState('');
  const [reschedBatch, setReschedBatch] = useState('');

  // Timetable Snapshot Explorer State
  const [snapshotLabCode, setSnapshotLabCode] = useState('');
  const [snapshotDate, setSnapshotDate] = useState(campusDate);

  // Pending lab requests
  const pendingLabRequests = bookings.filter((b) => b.bookingType === 'LAB' && b.status === 'PENDING');
  const approvedLabBookings = bookings.filter((b) => b.bookingType === 'LAB' && b.status === 'APPROVED');

  const labs = facilities.filter((f) => f.type === 'LAB' && f.isActive && f.assignedInstructorId === currentUser.id);

  useEffect(()=>{const first=labs[0]?.code;if(first){if(!snapshotLabCode)setSnapshotLabCode(first);if(!reschedFacilityCode)setReschedFacilityCode(first);}},[facilities,snapshotLabCode,reschedFacilityCode]);

  // Handle Accept Lab Request
  const handleAccept = async (bookingId: string) => {
    const res = await reviewLabBooking({
      bookingId,
      action: 'approve',
    });

    if (res.success) {
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Decline Lab Request
  const handleConfirmDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineBookingId) return;

    const res = await reviewLabBooking({
      bookingId: declineBookingId,
      action: 'decline',
      reason: declineReason.trim() || 'Schedule conflict or capacity limit reached',
    });

    if (res.success) {
      showToast(res.message, 'success');
      setDeclineBookingId(null);
      setDeclineReason('');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Cancel Approved Booking
  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelBookingId) return;

    if (!cancelReasonText.trim()) {
      showToast('Mandatory cancellation reason required.', 'error');
      return;
    }

    const res = await cancelBooking({
      bookingId: cancelBookingId,
      reason: cancelReasonText.trim(),
    });

    if (res.success) {
      showToast(res.message, 'success');
      setCancelBookingId(null);
      setCancelReasonText('');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Add Rescheduled Session
  const handleAddRescheduled = async (e: React.FormEvent) => {
    e.preventDefault();

    const res = await addRescheduledSession({
      facilityCode: reschedFacilityCode,
      date: reschedDate,
      startTime: reschedStartTime,
      endTime: reschedEndTime,
      moduleCode: reschedModuleCode.trim(),
      moduleName: reschedModuleName.trim(),
      sessionType: 'Practical',
      instructorInitials: currentUser.name.split(' ').map(x=>x[0]).join(''),
      batch: reschedBatch,
    });

    if (res.success) {
      showToast(res.message, 'success');
      setActiveTab('TIMETABLE_SNAPSHOT');
      setSnapshotLabCode(reschedFacilityCode);
      setSnapshotDate(reschedDate);
    } else {
      showToast(res.message, 'error');
    }
  };

  const currentSnapshotLab = labs.find((l) => l.code === snapshotLabCode) || labs[0];

  // Standard evaluation hours for snapshot
  const snapshotTimeHours = [
    { start: '08:00', end: '09:00' },
    { start: '09:00', end: '10:00' },
    { start: '10:00', end: '11:00' },
    { start: '11:00', end: '12:00' },
    { start: '12:00', end: '13:00' },
    { start: '13:00', end: '14:00' },
    { start: '14:00', end: '15:00' },
    { start: '15:00', end: '16:00' },
    { start: '16:00', end: '17:00' },
    { start: '17:00', end: '18:00' },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-medium border animate-in slide-in-from-bottom duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-900 text-emerald-100 border-emerald-700'
              : 'bg-rose-900 text-rose-100 border-rose-700'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Instructor Hero Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-emerald-900/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 mb-2">
              <span>Department of Computer Engineering</span>
              <span>•</span>
              <span>Supervisor Portal</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Instructor Dashboard: {currentUser.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              Review student requests, check laboratory availability, and manage rescheduled practicals.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActiveTab('ADD_SESSION')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm transition shadow-md flex items-center gap-2 cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Add Rescheduled Session</span>
            </button>
            <button
              onClick={() => setActiveTab('TIMETABLE_SNAPSHOT')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>Lab Snapshot</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs sm:text-sm font-medium">
        <button
          onClick={() => setActiveTab('PENDING_REQUESTS')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'PENDING_REQUESTS'
              ? 'bg-emerald-50 text-emerald-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Pending Lab Requests</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 text-amber-900 font-bold">
            {pendingLabRequests.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('TIMETABLE_SNAPSHOT')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'TIMETABLE_SNAPSHOT'
              ? 'bg-emerald-50 text-emerald-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Lab Timetable Snapshot</span>
        </button>

        <button
          onClick={() => setActiveTab('ADD_SESSION')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'ADD_SESSION'
              ? 'bg-emerald-50 text-emerald-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarPlus className="w-4 h-4" />
          <span>Add Rescheduled Session</span>
        </button>

        <button
          onClick={() => setActiveTab('APPROVED_LIST')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'APPROVED_LIST'
              ? 'bg-emerald-50 text-emerald-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Approved Reservations</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700 font-semibold">
            {approvedLabBookings.length}
          </span>
        </button>
      </div>

      {/* TAB 1: PENDING LAB REQUESTS REVIEW */}
      {activeTab === 'PENDING_REQUESTS' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Pending Lab Seat Requests</h2>
              <p className="text-xs text-slate-500">
                Capacity and timetable conflicts are checked again when a request is approved.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {pendingLabRequests.length} Requests Awaiting Action
            </span>
          </div>

          {pendingLabRequests.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-800">All Lab Requests Reviewed</h4>
              <p className="text-xs text-slate-500 mt-1">
                There are no pending student workstation requests at this time.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-semibold text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Student & Index</th>
                      <th className="px-4 py-3">Laboratory</th>
                      <th className="px-4 py-3">Date & Slot</th>
                      <th className="px-4 py-3">Task / Purpose</th>
                      <th className="px-4 py-3">Slot Capacity Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingLabRequests.map((req) => {
                      const occ = getLabSlotOccupancy(req.facilityCode, req.date, req.startTime, req.endTime);
                      const isCapacityFull = occ.isFull;

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900">{req.studentName}</p>
                            <p className="font-mono text-emerald-700 text-[11px] font-semibold">
                              {req.studentIndex}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="font-semibold text-slate-800 block">{req.facilityName}</span>
                            <span className="text-[10px] text-slate-400 font-mono">Code: {req.facilityCode}</span>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-semibold text-slate-800 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {req.date}
                            </p>
                            <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {req.startTime} – {req.endTime}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 max-w-xs">
                            <p className="text-slate-800 italic line-clamp-2">"{req.purpose}"</p>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {isCapacityFull ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                                FULL ({occ.approvedSeats}/{occ.maxCapacity} Seats)
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  {occ.availableSeats} of {occ.maxCapacity} seats available
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  {occ.approvedSeats} already confirmed
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button onClick={()=>openBooking(req.id)} className="px-3 py-1.5 border rounded text-xs">View details</button>
                              {isCapacityFull ? (
                                <button
                                  disabled
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-400 font-medium text-xs cursor-not-allowed"
                                  title="Cannot accept: Lab capacity limit reached"
                                >
                                  Limit Reached
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleAccept(req.id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-xs cursor-pointer flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Accept</span>
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setDeclineBookingId(req.id);
                                  setDeclineReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition cursor-pointer flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LAB TIMETABLE SNAPSHOT */}
      {activeTab === 'TIMETABLE_SNAPSHOT' && (
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Lab Timetable Snapshot</h2>
              <p className="text-xs text-slate-500">
                Visualizing academic practicals, rescheduled sessions, free intervals, and reserved seats.
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={snapshotLabCode}
                onChange={(e) => setSnapshotLabCode(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              >
                {labs.map((l) => (
                  <option key={l.id} value={l.code}>
                    {l.name} ({l.capacity} Workstations)
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={snapshotDate}
                onChange={(e) => setSnapshotDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Color Legend */}
          <div className="flex items-center gap-4 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 flex-wrap">
            <span className="font-semibold text-slate-700">Status Legend:</span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-500 inline-block"></span>
              <span>Usual Academic Practical</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block"></span>
              <span>Rescheduled Practical (Blocked)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block"></span>
              <span>Free / Reservable Slot</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-500 inline-block"></span>
              <span>Full Capacity</span>
            </span>
          </div>

          {/* Hourly Timeline Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {hourlySlots(currentSnapshotLab?.openTime,currentSnapshotLab?.closeTime).filter(()=>!!currentSnapshotLab).map((hour, idx) => {
              const occ = getLabSlotOccupancy(currentSnapshotLab.code, snapshotDate, hour.start, hour.end);
              const bookedStudents = bookings.filter(
                (b) =>
                  b.bookingType === 'LAB' &&
                  b.facilityCode === currentSnapshotLab.code &&
                  b.date === snapshotDate &&
                  b.status === 'APPROVED' &&
                  b.startTime === hour.start
              );

              return (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border transition ${
                    occ.isBlockedByClass
                      ? occ.blockType === 'RESCHEDULED' ? 'bg-amber-50 border-amber-400 border-l-4' : 'bg-blue-50 border-blue-400 border-l-4'
                      : occ.isFull
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-emerald-50 border-emerald-400 border-l-4 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-bold text-xs text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {hour.start} – {hour.end}
                    </span>

                    {occ.isBlockedByClass ? (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${occ.blockType === 'RESCHEDULED' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-800'}`}>
                        {occ.blockType === 'CLOSURE' ? 'Facility closed' : occ.blockType === 'RESCHEDULED' ? 'Rescheduled Practical' : 'Academic Practical'}
                      </span>
                    ) : occ.isFull ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                        Workstations Full ({occ.approvedSeats}/{occ.maxCapacity})
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {occ.availableSeats} of {occ.maxCapacity} Seats Available
                      </span>
                    )}
                  </div>

                  {occ.isBlockedByClass ? (
                    <div className="mt-2 text-xs">
                      <p className={`font-semibold ${occ.blockType === 'RESCHEDULED' ? 'text-amber-900' : 'text-blue-900'}`}>{occ.blockedReason}</p>
                      <p className="text-[11px] text-blue-700 mt-0.5">Students blocked from self-reserving.</p>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>Workstations Reserved: <strong className="text-slate-900">{occ.approvedSeats}</strong></span>
                        <span>Available: <strong className="text-emerald-700">{occ.availableSeats}</strong> / {occ.maxCapacity}</span>
                      </div>

                      {/* Progress bar */}
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${occ.isFull ? 'bg-rose-500' : 'bg-emerald-500'}`}
                          style={{ width: `${(occ.approvedSeats / occ.maxCapacity) * 100}%` }}
                        />
                      </div>

                      {/* Booked Students preview */}
                      {bookedStudents.length > 0 && (
                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase">Confirmed Students:</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {bookedStudents.map((st) => (
                              <span
                                key={st.id}
                                className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono"
                              >
                                {st.studentName} ({st.studentIndex})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'ADD_SESSION'&&<ScheduleMaintenance instructor/>}

      {/* TAB 4: APPROVED RESERVATIONS LIST */}

      {activeTab === 'APPROVED_LIST' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Approved Student Lab Reservations</h2>
              <p className="text-xs text-slate-500">
                Staff may cancel reservations with a mandatory audit reason if emergency scheduling conflicts arise.
              </p>
            </div>
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
              {approvedLabBookings.length} Active Workstation Seats
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Index No</th>
                    <th className="px-4 py-3">Laboratory</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Approved By</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedLabBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3.5 font-bold text-slate-900">{b.studentName}</td>
                      <td className="px-4 py-3.5 font-mono text-emerald-700 font-semibold">{b.studentIndex}</td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">{b.facilityName}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-semibold">{b.date}</span> ({b.startTime} - {b.endTime})
                      </td>
                      <td className="px-4 py-3.5 text-slate-500">{b.reviewedBy || '—'}</td>
                      <td className="px-4 py-3.5"><input type="checkbox" aria-label={'Attendance for '+b.studentName} checked={!!b.attended} disabled={new Date(b.date+'T'+b.startTime+':00+05:30').getTime()>Date.now()} onChange={async e=>{const result=await action('/bookings/'+b.id+'/attendance',{attended:e.target.checked},'PUT');showToast(result.message,result.success?'success':'error');}}/></td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setCancelBookingId(b.id);
                            setCancelReasonText('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
                        >
                          Cancel Booking
                        </button>
                      </td>
                    </tr>
                  ))}
                  {approvedLabBookings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400">
                        No approved lab reservations found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- DECLINE MODAL --- */}
      {declineBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Decline Lab Request</h3>
              <button onClick={() => setDeclineBookingId(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmDecline} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Declining (Optional - sent in student notification)
                </label>
                <textarea
                  rows={3}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="e.g. Lab workstation maintenance, scheduled exam preparation, or capacity constraints..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeclineBookingId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Confirm Decline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CANCEL APPROVED RESERVATION MODAL --- */}
      {cancelBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-rose-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Cancel Approved Reservation</h3>
              <button onClick={() => setCancelBookingId(null)} className="p-1 text-rose-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Cancelling an already approved student reservation requires a mandatory reason for audit integrity and student notification.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mandatory Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  placeholder="e.g. Urgent hardware maintenance, power shutdown, or rescheduled academic practical..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                  required
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCancelBookingId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

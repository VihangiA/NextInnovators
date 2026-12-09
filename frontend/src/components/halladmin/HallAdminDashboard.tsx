import {campusDate} from '../../utils/time';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp, getDayOfWeekFromDate, sessionApplies } from '../../context/AppContext';
import { Booking, Facility } from '../../types';
import {
  Building2,
  CheckCircle2,
  XCircle,
  FileText,
  Calendar,
  Clock,
  Users,
  Eye,
  Check,
  X,
  Shuffle,
  AlertCircle,
  Search,
  Filter,
} from 'lucide-react';
import { PdfPreviewModal } from '../modals/PdfPreviewModal';

export const HallAdminDashboard: React.FC = () => {
  const {
    currentUser,
    bookingToView,
    openBooking,
    facilities,
    bookings,
    timetableSessions,
    reviewHallBooking,
    cancelBooking,
    checkHallAvailability,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'PENDING_REQUESTS' | 'HALL_CALENDAR' | 'ALL_HALL_BOOKINGS'>('PENDING_REQUESTS');
  useEffect(()=>{if(bookingToView){setActiveTab('ALL_HALL_BOOKINGS');}},[bookingToView]);

  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!currentUser) return null;

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Decline Modal State
  const [declineBookingId, setDeclineBookingId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Reassign Alternate Hall Modal State
  const [reassignBooking, setReassignBooking] = useState<Booking | null>(null);
  const [targetReassignHallId, setTargetReassignHallId] = useState('');

  // PDF Preview State
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(null);

  // Cancellation Modal State
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('');

  // Calendar Explorer date filter
  const [calendarDate, setCalendarDate] = useState(campusDate);

  const halls = facilities.filter((f) => f.type === 'HALL' && f.isActive);
  const pendingHallRequests = bookings.filter((b) => b.bookingType === 'HALL' && b.status === 'PENDING');
  const allHallBookings = bookings.filter((b) => b.bookingType === 'HALL');

  // Accept Handler
  const handleAccept = async (bookingId: string) => {
    const res = await reviewHallBooking({
      bookingId,
      action: 'approve',
    });

    if (res.success) {
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Decline Handler
  const handleConfirmDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineBookingId) return;

    const res = await reviewHallBooking({
      bookingId: declineBookingId,
      action: 'decline',
      reason: declineReason.trim() || 'Declined by Hall Administrator',
    });

    if (res.success) {
      showToast(res.message, 'success');
      setDeclineBookingId(null);
      setDeclineReason('');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Reassign Alternate Hall Handler
  const handleConfirmReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignBooking || !targetReassignHallId) return;

    const res = await reviewHallBooking({
      bookingId: reassignBooking.id,
      action: 'approve',
      reassignHallId: targetReassignHallId,
      reason: 'Approved with alternative hall reassignment.',
    });

    if (res.success) {
      showToast(res.message, 'success');
      setReassignBooking(null);
      setTargetReassignHallId('');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Cancel Approved Booking Handler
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

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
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
            <AlertCircle className="w-5 h-5 text-rose-400" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-amber-950 via-slate-900 to-orange-950 text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-amber-900/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
              <span>Faculty General Administration</span>
              <span>•</span>
              <span>Hall Custodian Portal</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Hall Administrator: {currentUser.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              Inspect student hall booking submissions, review optional authorization letters, approve/decline requests, or reassign alternate venues.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs font-bold">
              {pendingHallRequests.length} Pending Approvals
            </span>
            <button
              onClick={() => setActiveTab('HALL_CALENDAR')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              <span>Hall Calendar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs sm:text-sm font-medium">
        <button
          onClick={() => setActiveTab('PENDING_REQUESTS')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'PENDING_REQUESTS'
              ? 'bg-amber-50 text-amber-800 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Pending Hall Requests</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 text-amber-900 font-bold">
            {pendingHallRequests.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('HALL_CALENDAR')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'HALL_CALENDAR'
              ? 'bg-amber-50 text-amber-800 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Hall Master Calendar</span>
        </button>

        <button
          onClick={() => setActiveTab('ALL_HALL_BOOKINGS')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'ALL_HALL_BOOKINGS'
              ? 'bg-amber-50 text-amber-800 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>All Hall Bookings History</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700">
            {allHallBookings.length}
          </span>
        </button>
      </div>

      {/* TAB 1: PENDING HALL REQUESTS TABLE */}
      {activeTab === 'PENDING_REQUESTS' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Pending Hall Requests Review</h2>
              <p className="text-xs text-slate-500">
                Review purpose, expected attendees, and verify attached PDF permission letters.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {pendingHallRequests.length} Requests
            </span>
          </div>

          {pendingHallRequests.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-800">All Hall Requests Reviewed</h4>
              <p className="text-xs text-slate-500 mt-1">
                There are no pending student hall reservations at this time.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-semibold text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Applicant & Index</th>
                      <th className="px-4 py-3">Proposed Hall</th>
                      <th className="px-4 py-3">Date & Time</th>
                      <th className="px-4 py-3">Attendees</th>
                      <th className="px-4 py-3">Purpose & Supporting PDF</th>
                      <th className="px-4 py-3 text-right">Review Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingHallRequests.map((req) => {
                      const availability = checkHallAvailability(req.facilityCode, req.date, req.startTime, req.endTime, req.id);

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900">{req.studentName}</p>
                            <p className="font-mono text-blue-700 text-[11px] font-semibold">{req.studentIndex}</p>
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="font-semibold text-slate-800 block">{req.facilityName}</span>
                            <span className="text-[10px] text-slate-400 font-mono">Code: {req.facilityCode}</span>
                            {!availability.available && (
                              <span className="text-[10px] text-rose-600 block font-medium mt-0.5">
                                Conflict detected: {availability.conflictReason}
                              </span>
                            )}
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

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {req.seatsRequested} attendees
                            </span>
                          </td>

                          <td className="px-4 py-3.5 max-w-xs">
                            <p className="text-slate-800 italic line-clamp-2">"{req.purpose}"</p>
                            {req.pdfLetterName ? (
                              <button
                                onClick={() => setPreviewBooking(req)}
                                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                              >
                                <FileText className="w-3 h-3" />
                                <span>View PDF Letter ({req.pdfLetterSize || 'PDF'})</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic block mt-1">
                                No optional PDF attached
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button onClick={()=>openBooking(req.id)} className="px-3 py-1.5 border rounded text-xs">View details</button>
                              <button
                                onClick={() => handleAccept(req.id)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-xs cursor-pointer flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Accept</span>
                              </button>

                              <button
                                onClick={() => {
                                  setReassignBooking(req);
                                  setTargetReassignHallId(req.facilityId);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-medium transition cursor-pointer flex items-center gap-1"
                                title="Reassign to another hall"
                              >
                                <Shuffle className="w-3.5 h-3.5 text-slate-500" />
                                <span>Reassign</span>
                              </button>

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

      {/* TAB 2: HALL MASTER CALENDAR */}
      {activeTab === 'HALL_CALENDAR' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Hall Availability & Class Schedule</h2>
              <p className="text-xs text-slate-500">
                Real-time snapshot across all 7 faculty lecture halls for the selected date.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Select Date:</span>
              <input
                type="date"
                value={calendarDate}
                onChange={(e) => setCalendarDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {halls.map((hall) => {
              // Get academic timetable lectures for this hall on this day
              const day = new Date(calendarDate + 'T00:00:00').getDay();
              const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
              const dayName = getDayOfWeekFromDate(calendarDate);

              const scheduledLectures = timetableSessions.filter(
                (s) => s.facilityCode === hall.code && sessionApplies(s,calendarDate)
              );

              const approvedEvents = bookings.filter(
                (b) => b.facilityCode === hall.code && b.date === calendarDate && b.status === 'APPROVED'
              );

              return (
                <div key={hall.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{hall.name}</h4>
                      <p className="text-[11px] text-slate-500">{hall.building}</p>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {hall.capacity} Seats
                    </span>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Scheduled Academic Lectures ({dayName}):
                    </p>
                    {scheduledLectures.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No regular lectures scheduled today</p>
                    ) : (
                      <div className="space-y-1.5">
                        {scheduledLectures.map((lec) => (
                          <div key={lec.id} className="p-2 rounded-lg bg-blue-50 text-blue-900 text-xs border border-blue-100">
                            <div className="flex justify-between font-bold">
                              <span>{lec.moduleCode} ({lec.instructorInitials})</span>
                              <span>{lec.startTime} - {lec.endTime}</span>
                            </div>
                            <div className="text-[11px] text-blue-700 truncate">{lec.moduleName}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {approvedEvents.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-[10px] font-bold uppercase text-emerald-600 mb-1">
                        Approved Hall Bookings Today:
                      </p>
                      <div className="space-y-1">
                        {approvedEvents.map((ev) => (
                          <div key={ev.id} className="p-2 rounded-lg bg-emerald-50 text-emerald-900 text-xs border border-emerald-100">
                            <div className="flex justify-between font-bold">
                              <span>{ev.startTime} - {ev.endTime}</span>
                              <span>{ev.seatsRequested} attendees</span>
                            </div>
                            <div className="text-[11px] truncate italic">"{ev.purpose}"</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ALL HALL BOOKINGS HISTORY */}
      {activeTab === 'ALL_HALL_BOOKINGS' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">All Hall Bookings History</h2>
              <p className="text-xs text-slate-500">
                Audit trail of all pending, confirmed, declined, and cancelled hall reservations.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {allHallBookings.length} Records
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Hall</th>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Attendees</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Decision Note</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allHallBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">{b.studentName}</p>
                        <p className="font-mono text-slate-500 text-[11px]">{b.studentIndex}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">{b.facilityName}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-semibold">{b.date}</span> ({b.startTime} - {b.endTime})
                      </td>
                      <td className="px-4 py-3.5">{b.seatsRequested}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                            b.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : b.status === 'DECLINED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs text-slate-500 truncate">
                        {b.reviewDecisionReason || b.cancellationReason || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {b.pdfLetterName && (
                            <button
                              onClick={() => setPreviewBooking(b)}
                              className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                            >
                              PDF Letter
                            </button>
                          )}
                          {b.status === 'APPROVED' && (
                            <button
                              onClick={() => {
                                setCancelBookingId(b.id);
                                setCancelReasonText('');
                              }}
                              className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                            >
                              Cancel Booking
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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
              <h3 className="text-base font-bold">Decline Hall Request</h3>
              <button onClick={() => setDeclineBookingId(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmDecline} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Declining
                </label>
                <textarea
                  rows={3}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="e.g. Prior dean's event scheduled, hall maintenance, or missing endorsement letter..."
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

      {/* --- REASSIGN ALTERNATE HALL MODAL --- */}
      {reassignBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Assign Alternative Lecture Hall</h3>
              <button onClick={() => setReassignBooking(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmReassign} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Original request was for <strong>{reassignBooking.facilityName}</strong> on {reassignBooking.date} ({reassignBooking.startTime} - {reassignBooking.endTime}) for {reassignBooking.seatsRequested} attendees.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Alternate Hall
                </label>
                <select
                  value={targetReassignHallId}
                  onChange={(e) => setTargetReassignHallId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                >
                  {halls.map((h) => {
                    const check = checkHallAvailability(h.code, reassignBooking.date, reassignBooking.startTime, reassignBooking.endTime, reassignBooking.id);
                    return (
                      <option key={h.id} value={h.id} disabled={!check.available}>
                        {h.name} (Capacity: {h.capacity}) {check.available ? '— Available' : `— [${check.conflictReason}]`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReassignBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Approve with Reassigned Hall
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
              <h3 className="text-base font-bold">Cancel Approved Hall Booking</h3>
              <button onClick={() => setCancelBookingId(null)} className="p-1 text-rose-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mandatory Cancellation Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  placeholder="e.g. Faculty Senate meeting emergency, electrical maintenance, or official university function..."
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

      {/* PDF Document Preview Modal */}
      <PdfPreviewModal
        isOpen={Boolean(previewBooking)}
        onClose={() => setPreviewBooking(null)}
        booking={previewBooking}
      />
    </div>
  );
};

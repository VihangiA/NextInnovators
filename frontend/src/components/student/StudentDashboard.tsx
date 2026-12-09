import {hourlySlots} from '../../utils/slots';
import {campusDate} from '../../utils/time';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Facility, Booking } from '../../types';
import {
  Building2,
  Monitor,
  Search,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Clock3,
  XCircle,
  FileText,
  Upload,
  AlertCircle,
  Eye,
  Check,
  ChevronRight,
  Filter,
  Sparkles,
  Info,
} from 'lucide-react';
import { PdfPreviewModal } from '../modals/PdfPreviewModal';

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    bookingToView,
    openBooking,
    facilities,
    bookings,
    submitHallBooking,
    submitLabBooking,
    cancelBooking,
    checkHallAvailability,
    getLabSlotOccupancy,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'HALL_RESERVE' | 'LAB_RESERVE' | 'MY_BOOKINGS' | 'CATALOGUE'>('OVERVIEW');
  const [bookingFilter, setBookingFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'HISTORY'>('ALL');

  // Notification / Toast Feedback
  useEffect(()=>{if(bookingToView){setActiveTab('MY_BOOKINGS');setBookingFilter('ALL');}},[bookingToView]);

  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  // --- Hall Reservation Search State ---
  const [hallDate, setHallDate] = useState(campusDate);
  const [hallStartTime, setHallStartTime] = useState('10:00');
  const [hallEndTime, setHallEndTime] = useState('12:00');
  const [hallAttendees, setHallAttendees] = useState(1);
  const [hasSearchedHalls, setHasSearchedHalls] = useState(false);

  // Hall Request Modal State
  const [selectedHallForBooking, setSelectedHallForBooking] = useState<Facility | null>(null);
  const [resourceSearch,setResourceSearch]=useState('');
  const [resourceType,setResourceType]=useState('ALL');
  const [resourceDepartment,setResourceDepartment]=useState('');
  const [resourceLocation,setResourceLocation]=useState('');
  const [resourceEquipment,setResourceEquipment]=useState('');
  const [resourceCapacity,setResourceCapacity]=useState(0);
  const [hallContact,setHallContact]=useState('');
  const [hallPurpose, setHallPurpose] = useState('');
  const [pdfFile, setPdfFile] = useState<{ name: string; size: string; dataUrl: string } | null>(null);
  const [isSubmittingHall, setIsSubmittingHall] = useState(false);

  // --- Lab Reservation Search State ---
  const [selectedLabCode, setSelectedLabCode] = useState('');
  const [labDate, setLabDate] = useState(campusDate);
  const [hasSearchedLabs, setHasSearchedLabs] = useState(true);

  // Lab Request Modal State
  const [selectedLabSlotForBooking, setSelectedLabSlotForBooking] = useState<{
    lab: Facility;
    startTime: string;
    endTime: string;
  } | null>(null);
  const [labPurpose, setLabPurpose] = useState('');
  const [isSubmittingLab, setIsSubmittingLab] = useState(false);

  // PDF Preview State
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(null);

  if (!currentUser) return null;

  // Filter student's own bookings
  useEffect(()=>{if(!selectedLabCode){setSelectedLabCode(facilities.find(f=>f.type==='LAB'&&f.isActive)?.code||'');}},[facilities,selectedLabCode]);

  const myBookings = bookings.filter((b) => b.studentId === currentUser.id);

  const pendingCount = myBookings.filter((b) => b.status === 'PENDING').length;
  const approvedCount = myBookings.filter((b) => b.status === 'APPROVED').length;
  const historyCount = myBookings.filter((b) => b.status === 'DECLINED' || b.status === 'CANCELLED').length;

  const halls = facilities.filter((f) => f.type === 'HALL' && f.isActive);
  const labs = facilities.filter((f) => f.type === 'LAB' && f.isActive && (f.allowedDepartments||[]).includes(currentUser.department));

  // Handle PDF file selection (Optional)
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      showToast('Only PDF documents (.pdf) are supported.', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('File size exceeds the 5 MB limit.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => showToast('Could not read the PDF. Please select it again.', 'error');
    reader.onload = () => {
      if (typeof reader.result !== 'string' || !reader.result.startsWith('data:application/pdf;base64,JVBER')) {showToast('This file does not have a PDF header.', 'error'); return;}

      setPdfFile({
        name: file.name,
        size: (file.size / (1024 * 1024)).toFixed(1) + ' MB',
        dataUrl: reader.result as string,
      });
      showToast(`Attached "${file.name}" `);
    };
    reader.readAsDataURL(file);
  };

  // Submit Hall Request Handler
  const handleConfirmHallRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHallForBooking) return;

    if (!hallPurpose.trim()) {
      showToast('Please provide the purpose of your hall booking.', 'error');
      return;
    }

    if(selectedHallForBooking.letterRequired&&!pdfFile){showToast('Please attach the required authorization letter.','error');return;}
    setIsSubmittingHall(true);
    const res = await submitHallBooking({
      hallId: selectedHallForBooking.id,
      date: hallDate,
      startTime: hallStartTime,
      endTime: hallEndTime,
      attendees: hallAttendees,
      purpose: hallPurpose.trim(),
      contactNumber:hallContact.trim(),
      pdfLetter: pdfFile || undefined,
    });

    if (res.success) {
      setSelectedHallForBooking(null);
      setHallPurpose('');
      setPdfFile(null);
      showToast(res.message, 'success');
      setActiveTab('MY_BOOKINGS');
    } else {
      showToast(res.message, 'error');
    }
    setIsSubmittingHall(false);
  };

  // Submit Lab Request Handler
  const handleConfirmLabRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLabSlotForBooking) return;

    if (!labPurpose.trim()) {
      showToast('Please describe your task/purpose in the lab.', 'error');
      return;
    }

    setIsSubmittingLab(true);
    const res = await submitLabBooking({
      labId: selectedLabSlotForBooking.lab.id,
      date: labDate,
      startTime: selectedLabSlotForBooking.startTime,
      endTime: selectedLabSlotForBooking.endTime,
      purpose: labPurpose.trim(),
    });

    setIsSubmittingLab(false);
    if (res.success) {
      setSelectedLabSlotForBooking(null);
      setLabPurpose('');
      showToast(res.message, 'success');
      setActiveTab('MY_BOOKINGS');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Time slots for laboratory hourly booking
  const standardHourlySlots = [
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
            <AlertCircle className="w-5 h-5 text-rose-400" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-blue-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 mb-2">
              <span>Student Portal</span>
              <span>•</span>
              <span className="font-mono">{currentUser.indexNumber}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Welcome, {currentUser.name}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              Check real-time lecture hall availability, reserve computer lab workstations, and manage your campus bookings in one place.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('HALL_RESERVE')}
              className="px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-semibold text-xs sm:text-sm transition shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>Reserve Hall</span>
            </button>
            <button
              onClick={() => setActiveTab('LAB_RESERVE')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer"
            >
              <Monitor className="w-4 h-4" />
              <span>Reserve Lab Slot</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs sm:text-sm font-medium">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer ${
            activeTab === 'OVERVIEW'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Dashboard Overview
        </button>
        <button
          onClick={() => setActiveTab('HALL_RESERVE')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'HALL_RESERVE'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Reserve Lecture Hall</span>
        </button>
        <button
          onClick={() => setActiveTab('LAB_RESERVE')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'LAB_RESERVE'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Monitor className="w-4 h-4" />
          <span>Reserve Lab Slot</span>
        </button>
        <button
          onClick={() => setActiveTab('MY_BOOKINGS')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'MY_BOOKINGS'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>My Bookings</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700">
            {myBookings.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('CATALOGUE')}
          className={`px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer ${
            activeTab === 'CATALOGUE'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Resource Catalogue
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Approval</p>
                <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Awaiting staff review</p>
              </div>
              <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                <Clock3 className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Confirmed Bookings</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{approvedCount}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Approved reservations</p>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Requests</p>
                <p className="text-2xl font-bold text-indigo-600 mt-1">{myBookings.length}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Lifetime activity</p>
              </div>
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                <Calendar className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Two Prominent Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Action Card 1: Hall Reservation */}
            <div
              onClick={() => setActiveTab('HALL_RESERVE')}
              className="group bg-white hover:bg-blue-50/40 p-6 rounded-2xl border border-slate-200 hover:border-blue-300 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center group-hover:scale-105 transition">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                    Whole-Facility Booking
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition">
                  Reserve a Lecture Hall
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                  Search faculty lecture halls (5301, 5302A, 5302B, 5302C, L221A) filtered by attendee capacity (80 – 180 seats), date, and time. Upload optional authorization letter.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-600">
                <span>Check Hall Availability</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>

            {/* Action Card 2: Lab Slot Reservation */}
            <div
              onClick={() => setActiveTab('LAB_RESERVE')}
              className="group bg-white hover:bg-emerald-50/40 p-6 rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition">
                    <Monitor className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    Workstation Seat Booking
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition">
                  Reserve a Computer Lab Slot
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                  Check free periods and remaining capacity for laboratories available to your department.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600">
                <span>Check Lab Slots</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
          </div>

          {/* Recent Bookings Snapshot */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Your Recent Bookings</h3>
              <button
                onClick={() => setActiveTab('MY_BOOKINGS')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                View all ({myBookings.length})
              </button>
            </div>

            {myBookings.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No bookings submitted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myBookings.slice(0, 3).map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${b.bookingType === 'HALL' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        {b.bookingType === 'HALL' ? <Building2 className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{b.facilityName}</p>
                        <p className="text-slate-500">
                          {b.date} • {b.startTime} - {b.endTime} • {b.bookingType === 'HALL' ? `${b.seatsRequested} attendees` : '1 workstation'}
                        </p>
                      </div>
                    </div>
                    <div>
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
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LECTURE HALL RESERVATION WORKFLOW */}
      {activeTab === 'HALL_RESERVE' && (
        <div className="space-y-6">
          {/* Search Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                Search Available Lecture Halls
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Reservation Date
                </label>
                <input
                  type="date"
                  value={hallDate}
                  onChange={(e) => setHallDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={hallStartTime}
                  onChange={(e) => setHallStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={hallEndTime}
                  onChange={(e) => setHallEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Required Seating Capacity
                </label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={hallAttendees}
                  onChange={(e) => setHallAttendees(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  placeholder="e.g. 100"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Automatic interval overlap checking against faculty weekly timetables & approved bookings.
              </p>
              <button
                onClick={() => setHasSearchedHalls(true)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Search Available Halls</span>
              </button>
            </div>
          </div>

          {/* Results List */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between">
              <span>Matching Halls for {hallAttendees} attendees ({hallDate}, {hallStartTime} - {hallEndTime})</span>
              <span className="text-xs text-slate-500 font-normal">
                {halls.filter((h) => h.capacity >= hallAttendees).length} eligible venues
              </span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {halls
                .filter((h) => h.capacity >= hallAttendees)
                .map((hall) => {
                  const check = checkHallAvailability(hall.code, hallDate, hallStartTime, hallEndTime);

                  return (
                    <div
                      key={hall.id}
                      className={`p-5 rounded-2xl border transition duration-150 flex flex-col justify-between ${
                        check.available
                          ? 'bg-white border-slate-200 shadow-xs hover:border-blue-400'
                          : 'bg-slate-50 border-slate-200 opacity-80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <span className="inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 mb-1">
                              VENUE CODE: {hall.code}
                            </span>
                            <h4 className="text-base font-bold text-slate-900">{hall.name}</h4>
                            <p className="text-xs text-slate-500">{hall.building} • {hall.floor}</p>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                              <Users className="w-3.5 h-3.5 text-slate-500" />
                              {hall.capacity} Seats
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2 my-2">{hall.description}</p>

                        <div className="flex flex-wrap gap-1 mt-2">
                          {hall.equipment.map((item, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                        {check.available ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <CheckCircle2 className="w-4 h-4" />
                              Available for this slot
                            </span>
                            <button
                              onClick={() => {
                                setSelectedHallForBooking(hall);
                                setPdfFile(null);
                                setHallPurpose('');
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs cursor-pointer"
                            >
                              Request Hall
                            </button>
                          </>
                        ) : (
                          <div className="w-full">
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                              <XCircle className="w-4 h-4 shrink-0" />
                              <span className="truncate">{check.conflictReason}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {halls.filter((h) => h.capacity >= hallAttendees).length === 0 && (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
                <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">No halls match your requested capacity</p>
                <p className="text-xs text-slate-500 mt-1">
                  Largest lecture hall capacity is 180 (Hall 5301). Try reducing the expected attendee count.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: COMPUTER LAB WORKSTATION RESERVATION WORKFLOW */}
      {activeTab === 'LAB_RESERVE' && (
        <div className="space-y-6">
          {/* Lab Search Controls */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Monitor className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Check Computer Lab Hourly Slots
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Select Computer Engineering Laboratory
                </label>
                <select
                  value={selectedLabCode}
                  onChange={(e) => setSelectedLabCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                >
                  {labs.map((lab) => (
                    <option key={lab.id} value={lab.code}>
                      {lab.name} (Capacity: {lab.capacity} Workstations)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={labDate}
                  onChange={(e) => setLabDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <p>
                Check each laboratory’s opening hours and reservation policy below.
              </p>
            </div>
          </div>

          {/* Slots Availability Grid */}
          <div className="space-y-4">
            {(() => {
              const currentLab = labs.find((l) => l.code === selectedLabCode) || labs[0];

              if(!currentLab)return <p className="bg-white p-6 rounded-xl border text-sm">No laboratories are currently available for your department.</p>;
              return (
                <div>
                  <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-sm font-bold">{currentLab.name}</h4>
                      <p className="text-xs text-slate-300">
                        {currentLab.building} • Capacity: {currentLab.capacity} • {currentLab.openTime}–{currentLab.closeTime} • {currentLab.bookingMode==='ROOM'?'Whole-laboratory reservation':'Individual workstation reservation'} • {currentLab.assignedInstructor}
                      </p>
                    </div>
                    <span className="text-xs bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-500/30 font-medium">
                      Date: {labDate}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3.5">
                    {hourlySlots(currentLab.openTime,currentLab.closeTime).map((slot, idx) => {
                      const occ = getLabSlotOccupancy(currentLab.code, labDate, slot.start, slot.end);
                      const percentTaken = Math.min(100, Math.round((occ.approvedSeats / occ.maxCapacity) * 100));

                      return (
                        <div
                          key={idx}
                          className={`p-4 rounded-xl border transition ${
                            occ.isBlockedByClass
                              ? occ.blockType === 'RESCHEDULED' ? 'bg-amber-50 border-amber-400 border-l-4' : 'bg-blue-50 border-blue-400 border-l-4'
                              : occ.isFull
                              ? 'bg-rose-50/50 border-rose-200'
                              : 'bg-emerald-50 border-emerald-400 border-l-4 shadow-xs hover:border-emerald-600'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-mono font-bold text-xs text-slate-900 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-slate-500" />
                              {slot.start} – {slot.end}
                            </span>

                            {occ.isBlockedByClass ? (
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${occ.blockType === 'RESCHEDULED' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-800'}`}>
                                {occ.blockType === 'CLOSURE' ? 'Facility closed' : occ.blockType === 'RESCHEDULED' ? 'Rescheduled Practical' : 'Academic Practical'}
                              </span>
                            ) : occ.isFull ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-700">
                                Full ({occ.approvedSeats}/{occ.maxCapacity})
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                {occ.availableSeats} Seats Available
                              </span>
                            )}
                          </div>

                          {occ.isBlockedByClass ? (
                            <p className="text-xs text-slate-600 line-clamp-2 my-2">
                              {occ.blockedReason}
                            </p>
                          ) : (
                            <div className="my-2 space-y-1">
                              <div className="flex justify-between text-[11px] text-slate-500">
                                <span>Occupancy: {occ.approvedSeats}/{occ.maxCapacity} Seats</span>
                                <span>{100 - percentTaken}% Free</span>
                              </div>
                              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all ${percentTaken > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${percentTaken}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-end">
                            {!occ.isBlockedByClass && !occ.isFull && new Date(labDate+'T'+slot.start+':00+05:30').getTime()>Date.now() ? (
                              <button
                                onClick={() => {
                                  setSelectedLabSlotForBooking({
                                    lab: currentLab,
                                    startTime: slot.start,
                                    endTime: slot.end,
                                  });
                                  setLabPurpose('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer"
                              >
                                Request Seat
                              </button>
                            ) : (
                              <button
                                disabled
                                className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-400 font-medium text-xs cursor-not-allowed"
                              >
                                Unavailable
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 4: MY BOOKINGS */}
      {activeTab === 'MY_BOOKINGS' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Your Facility Reservations</h2>
              <p className="text-xs text-slate-500">
                Track status, view instructor approvals, and manage submitted requests
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
              <button
                onClick={() => setBookingFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  bookingFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                All ({myBookings.length})
              </button>
              <button
                onClick={() => setBookingFilter('PENDING')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  bookingFilter === 'PENDING' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Pending ({pendingCount})
              </button>
              <button
                onClick={() => setBookingFilter('APPROVED')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  bookingFilter === 'APPROVED' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Approved ({approvedCount})
              </button>
              <button
                onClick={() => setBookingFilter('HISTORY')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                  bookingFilter === 'HISTORY' ? 'bg-white text-slate-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                History ({historyCount})
              </button>
            </div>
          </div>

          {/* Bookings Cards */}
          <div className="space-y-3">
            {myBookings
              .filter((b) => {
                if (bookingFilter === 'PENDING') return b.status === 'PENDING';
                if (bookingFilter === 'APPROVED') return b.status === 'APPROVED';
                if (bookingFilter === 'HISTORY') return b.status === 'DECLINED' || b.status === 'CANCELLED';
                return true;
              })
              .map((booking) => (
                <div
                  key={booking.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-3 rounded-xl shrink-0 ${
                        booking.bookingType === 'HALL'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {booking.bookingType === 'HALL' ? (
                        <Building2 className="w-6 h-6" />
                      ) : (
                        <Monitor className="w-6 h-6" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900">{booking.facilityName}</h4>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                            booking.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : booking.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : booking.status === 'DECLINED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">#{booking.id}</span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-600 mt-1 flex-wrap">
                        <span className="flex items-center gap-1 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {booking.date}
                        </span>
                        <span className="flex items-center gap-1 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {booking.startTime} – {booking.endTime}
                        </span>
                        <span className="text-slate-500">
                          {booking.bookingType === 'HALL' ? `${booking.seatsRequested} attendees` : `${booking.seatsRequested} workstation seat(s)`}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 italic mt-2 bg-slate-50 p-2 rounded border border-slate-100">
                        Purpose: "{booking.purpose}"
                      </p>

                      {booking.reviewDecisionReason && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Reviewer note: <span className="font-semibold text-slate-700">{booking.reviewDecisionReason}</span> by {booking.reviewedBy}
                        </p>
                      )}

                      {booking.cancellationReason && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          Cancelled reason: {booking.cancellationReason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 md:flex-col md:items-end">
                    <button onClick={()=>openBooking(booking.id)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold">View details</button>
                    {/* View PDF if attached */}
                    {booking.pdfLetterName && (
                      <button
                        onClick={() => setPreviewBooking(booking)}
                        className="px-3 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                        <span>View Attached Letter</span>
                      </button>
                    )}

                    {/* Student can cancel PENDING requests */}
                    {booking.status === 'PENDING' && (
                      <button
                        onClick={async () => {
                          if (confirm('Are you sure you want to withdraw this request?')) {
                            const result=await cancelBooking({ bookingId: booking.id, reason: 'Withdrawn by student' });
                            showToast(result.message,result.success?'success':'error');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-300 text-xs font-medium transition cursor-pointer"
                      >
                        Withdraw Request
                      </button>
                    )}
                  </div>
                </div>
              ))}

            {myBookings.length === 0 && (
              <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center">
                <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="text-sm font-semibold text-slate-800">No bookings found</h4>
                <p className="text-xs text-slate-500 mt-1">
                  You haven't made any hall or lab seat reservations yet.
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    onClick={() => setActiveTab('HALL_RESERVE')}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Reserve a Hall
                  </button>
                  <button
                    onClick={() => setActiveTab('LAB_RESERVE')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Reserve a Lab Slot
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: RESOURCE CATALOGUE */}
      {activeTab === 'CATALOGUE' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Faculty Resource Catalogue</h2>
            <p className="text-xs text-slate-500 mt-1">
              Explore available faculty facilities, equipment, access rules, and capacities.
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border grid sm:grid-cols-3 gap-3 text-sm">
           <input aria-label="Search resources" placeholder="Search resources" value={resourceSearch} onChange={e=>setResourceSearch(e.target.value)} className="border rounded-lg p-2"/>
           <select aria-label="Facility type" value={resourceType} onChange={e=>setResourceType(e.target.value)} className="border rounded-lg p-2"><option value="ALL">All facility types</option><option value="HALL">Lecture halls</option><option value="LAB">Laboratories</option></select>
           <input aria-label="Department filter" placeholder="Department" value={resourceDepartment} onChange={e=>setResourceDepartment(e.target.value)} className="border rounded-lg p-2"/>
           <input aria-label="Location filter" placeholder="Building or floor" value={resourceLocation} onChange={e=>setResourceLocation(e.target.value)} className="border rounded-lg p-2"/>
           <input aria-label="Equipment filter" placeholder="Equipment" value={resourceEquipment} onChange={e=>setResourceEquipment(e.target.value)} className="border rounded-lg p-2"/>
           <label className="flex gap-2 items-center">Minimum capacity<input type="number" min={0} max={10000} value={resourceCapacity} onChange={e=>setResourceCapacity(Number(e.target.value))} className="border rounded-lg p-2 w-24"/></label>
           <button onClick={()=>{setResourceSearch('');setResourceType('ALL');setResourceDepartment('');setResourceLocation('');setResourceEquipment('');setResourceCapacity(0);}} className="border rounded-lg p-2">Clear filters</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {facilities.filter(f=>f.isActive&&(resourceType==='ALL'||f.type===resourceType)&&f.name.toLowerCase().includes(resourceSearch.toLowerCase())&&(f.department||'').toLowerCase().includes(resourceDepartment.toLowerCase())&&(f.building+' '+f.floor).toLowerCase().includes(resourceLocation.toLowerCase())&&f.equipment.join(' ').toLowerCase().includes(resourceEquipment.toLowerCase())&&f.capacity>=resourceCapacity).map((fac) => (
              <div
                key={fac.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        fac.type === 'HALL' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {fac.type === 'HALL' ? 'Lecture Hall' : 'Computer Lab'}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {fac.capacity} {fac.type === 'HALL' ? 'Seats' : 'Workstations'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{fac.name}</h3>
                  <p className="text-xs text-slate-500 mb-2">{fac.building} • {fac.floor}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{fac.description}</p>
                  <p className="text-xs text-slate-600 mt-2">{fac.openTime}–{fac.closeTime} · {fac.type==='LAB'?'Access: '+(fac.allowedDepartments||[]).join(', '):(fac.letterRequired?'PDF authorization letter required':'Staff approval required')}</p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {fac.equipment.map((eq, i) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                        {eq}
                      </span>
                    ))}
                    {fac.equipment.length > 3 && (
                      <span className="text-[10px] px-1.5 py-0.5 text-slate-400">
                        +{fac.equipment.length - 3} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400">Code: {fac.code}</span>
                  <button
                    onClick={() => {
                      if (fac.type === 'HALL') {
                        setActiveTab('HALL_RESERVE');
                      } else {
                        setSelectedLabCode(fac.code);
                        setActiveTab('LAB_RESERVE');
                      }
                    }}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Check Availability →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- MODAL 1: REQUEST LECTURE HALL FORM WITH OPTIONAL PDF UPLOAD --- */}
      {selectedHallForBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Request Lecture Hall</h3>
                <p className="text-xs text-slate-400">
                  {selectedHallForBooking.name} (Capacity: {selectedHallForBooking.capacity})
                </p>
              </div>
              <button
                onClick={() => setSelectedHallForBooking(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmHallRequest} className="p-6 space-y-4 overflow-y-auto">
              {/* Prefilled Verified Identity */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Applicant Name:</span>
                  <strong className="text-slate-900">{currentUser.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Verified Index No:</span>
                  <strong className="text-blue-700 font-mono">{currentUser.indexNumber}</strong>
                </div>
                <div className="col-span-2 pt-1 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-slate-500">Date & Time:</span>
                  <span className="font-semibold text-slate-800">
                    {hallDate} ({hallStartTime} - {hallEndTime})
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Attendees
                </label>
                <input
                  type="number"
                  min={1}
                  max={selectedHallForBooking.capacity}
                  value={hallAttendees}
                  onChange={(e) => setHallAttendees(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Purpose / Program Details <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={hallPurpose}
                  onChange={(e) => setHallPurpose(e.target.value)}
                  placeholder="e.g. Senior Tech Talk, IEEE Workshop, or batch exam briefing..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  required
                />
              </div>

              {/* Optional PDF Permission Letter Dropzone */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Official Permission Letter <span className="text-slate-400 font-normal">{selectedHallForBooking.letterRequired?'(Required PDF)':'(Optional PDF)'}</span>
                  </label>
                  <span className="text-[10px] text-slate-400">Max 5 MB</span>
                </div>

                  <label className="block text-xs font-semibold mb-2">Contact number<input value={hallContact} onChange={e=>setHallContact(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" type="tel" maxLength={40}/></label>
                  {selectedHallForBooking.letterRequired&&<p className="text-xs font-semibold text-indigo-800">An authorization letter is required for this hall.</p>}
                {pdfFile ? (
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-emerald-600" />
                      <div>
                        <p className="text-xs font-bold text-slate-800 truncate max-w-xs">{pdfFile.name}</p>
                        <p className="text-[10px] text-slate-500">{pdfFile.size} • Attached</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPdfFile(null)}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-50 hover:bg-blue-50/20 transition">
                    <Upload className="w-6 h-6 text-slate-400 mb-1" />
                    <span className="text-xs font-medium text-slate-700">Click to upload requesting letter (PDF)</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Attach Dean / HOD approval letter if applicable</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedHallForBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingHall}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <span>Submit Hall Request</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: REQUEST LAB SEAT FORM --- */}
      {selectedLabSlotForBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Request Lab Workstation</h3>
                <p className="text-xs text-slate-400">{selectedLabSlotForBooking.lab.name}</p>
              </div>
              <button
                onClick={() => setSelectedLabSlotForBooking(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmLabRequest} className="p-6 space-y-4">
              <div className="bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-100 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student:</span>
                  <span className="font-semibold text-slate-900">{currentUser.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Index No:</span>
                  <span className="font-mono font-bold text-emerald-800">{currentUser.indexNumber}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-emerald-200">
                  <span className="text-slate-500">Slot:</span>
                  <span className="font-semibold text-slate-900">
                    {labDate} ({selectedLabSlotForBooking.startTime} – {selectedLabSlotForBooking.endTime})
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Task / Project Purpose <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={labPurpose}
                  onChange={(e) => setLabPurpose(e.target.value)}
                  placeholder="e.g. Model benchmark testing, parallel computing assignment, or FYP hardware debugging..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  required
                />
              </div>

              <p className="text-[11px] text-slate-500">
                Notice: Submitting a request creates a pending reservation. Your seat will be confirmed once reviewed by the assigned instructor.
              </p>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedLabSlotForBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLab}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                >
                  Confirm Request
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

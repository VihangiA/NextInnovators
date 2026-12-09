/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'STUDENT' | 'INSTRUCTOR' | 'HALL_ADMIN' | 'DEV_TEAM';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  username: string; // e.g. '24/ENG/143' for students, 'dr.daminda' for instructor
  password?: string;
  email: string;
  indexNumber?: string;
  department: string;
  title?: string;
  avatar?: string;
  isActive?: boolean;
  mustChangePassword?: boolean;
}

export type FacilityType = 'HALL' | 'LAB';

export interface Facility {
  id: string;
  name: string;
  code: string;
  type: FacilityType;
  capacity: number;
  building: string;
  floor?: string;
  equipment: string[];
  assignedInstructor?: string;
  isActive: boolean;
  description: string;
  department?: string;
  assignedInstructorId?: string | null;
  letterRequired?: boolean;
  bookingMode?: 'SEAT' | 'ROOM';
  openTime?: string;
  closeTime?: string;
  allowedDepartments?: string[];
}

export type BookingStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'CANCELLED';

export interface Booking {
  id: string;
  bookingType: 'HALL' | 'LAB';
  facilityId: string;
  facilityName: string;
  facilityCode: string;
  studentId: string;
  studentName: string;
  studentIndex: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  seatsRequested: number; // 1 for individual lab seat, expectedAttendees for hall
  purpose: string;
  contactNumber?: string;
  attended?: boolean;
  cancelledAt?: string;
  pdfLetterName?: string;
  pdfLetterSize?: string;
  pdfLetterDataUrl?: string; // base64 or blob URL for viewing optional PDF
  status: BookingStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewDecisionReason?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  reassignedFromHallId?: string;
}

export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

export interface TimetableSession {
  id: string;
  batch: string; // 'Batch 9 (Sem 4)' | 'Batch 8 (Sem 6)' | 'Batch 7 (Sem 7)'
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  moduleCode: string;
  moduleName: string;
  sessionType: 'Lecture' | 'Practical' | 'Discussion' | 'Seminar' | 'Closure';
  facilityCode: string; // e.g. '5301', 'Computer Laboratory', 'Hardware Laboratory'
  instructorInitials: string;
  isRescheduled?: boolean;
  facilityId?: string;
  validFrom?: string;
  validUntil?: string;
  specificDate?: string; // Set when an instructor adds a one-off/rescheduled session
}

export interface Notification {
  id: string;
  recipientRole: UserRole | 'ALL';
  recipientUserId?: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  createdAt: string;
  relatedBookingId?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  actorName: string;
  actorRole: UserRole;
  details: string;
  timestamp: string;
}

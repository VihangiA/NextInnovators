import type {User, Notification, Booking, Facility} from '../types';
export function canSeeNotification(n: Notification, user: User | null): boolean {
  return !!user && (n.recipientUserId ? n.recipientUserId === user.id : n.recipientRole === user.role || n.recipientRole === 'ALL');
}
export function peakSeats(bookings: Booking[], code: string, date: string, start: string, end: string): number {
 const events: [string, number][] = [];
 for (const b of bookings) {
  if (b.bookingType !== 'LAB' || b.facilityCode !== code || b.date !== date || b.status !== 'APPROVED' || b.startTime >= end || start >= b.endTime) continue;
  events.push([b.startTime < start ? start : b.startTime, b.seatsRequested || 1], [b.endTime > end ? end : b.endTime, -(b.seatsRequested || 1)]);
 }
 events.sort((a,b)=> a[0].localeCompare(b[0]) || a[1]-b[1]);
 let count=0, peak=0; for(const [,delta] of events){count+=delta; peak=Math.max(peak,count);} return peak;
}

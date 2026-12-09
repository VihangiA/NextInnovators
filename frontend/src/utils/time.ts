// Persist instants with timezone; format campus time explicitly at the UI boundary.
export const CAMPUS_TIMEZONE = 'Asia/Colombo';
export function campusDate(now = new Date()): string {
 const parts = new Intl.DateTimeFormat('en-CA', {timeZone:CAMPUS_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=(type:string)=>parts.find(p=>p.type===type)?.value;
 return `${get('year')}-${get('month')}-${get('day')}`;
}
export function parseTimestamp(value:string): Date {
 return new Date(value);
}
export function formatTimestamp(value:string): string {
 const date=parseTimestamp(value);
 return Number.isNaN(date.getTime()) ? 'Time unavailable' : new Intl.DateTimeFormat('en-GB',{timeZone:CAMPUS_TIMEZONE,dateStyle:'medium',timeStyle:'medium',hour12:true}).format(date)+' (Sri Lanka)';
}

"""Pure scheduling rules shared by API routes and regression tests."""
from datetime import date,datetime,time,timedelta,timezone
from zoneinfo import ZoneInfo
CAMPUS=ZoneInfo('Asia/Colombo')
DAYS=('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')

def overlaps(start_a,end_a,start_b,end_b):
 return start_a<end_b and start_b<end_a

def interval(day:date,start:time,end:time,future=True):
 if start>=end:raise ValueError('Start time must precede end time.')
 if start.second or end.second or start.microsecond or end.microsecond:raise ValueError('Select times to the nearest minute.')
 if future and datetime.combine(day,start,CAMPUS)<=datetime.now(CAMPUS):raise ValueError('The start time must be in the future.')

def applies(session,day):
 if session.get('specific_date'):return session['specific_date']==day
 return session.get('day_of_week')==DAYS[day.weekday()] and session['valid_from']<=day<=session['valid_until']

def sessions_overlap(a,b):
 if not overlaps(a['start_time'],a['end_time'],b['start_time'],b['end_time']):return False
 if a.get('specific_date'):return applies(b,a['specific_date'])
 if b.get('specific_date'):return applies(a,b['specific_date'])
 if a['day_of_week']!=b['day_of_week']:return False
 first=max(a['valid_from'],b['valid_from']);last=min(a['valid_until'],b['valid_until'])
 first+=timedelta(days=(DAYS.index(a['day_of_week'])-first.weekday())%7)
 return first<=last

def peak_seats(bookings,start,end):
 events=[]
 for booking in bookings:
  if overlaps(booking['start_time'],booking['end_time'],start,end):
   seats=booking['seats_requested']
   events.extend(((max(start,booking['start_time']),seats),(min(end,booking['end_time']),-seats)))
 count=peak=0
 for _,delta in sorted(events):
  count+=delta;peak=max(peak,count)
 return peak

import hashlib,io,json
from datetime import date,datetime,time,timezone,timedelta
from uuid import uuid4
from fastapi import HTTPException
from psycopg.types.json import Jsonb
from pypdf import PdfReader
from .domain import CAMPUS,DAYS,applies,overlaps,interval,sessions_overlap,peak_seats
from .db import changed
from .security import authorize,hash_password


def uid():return str(uuid4())
def iso(value):return value.isoformat() if value else None
def clock(value):return value.strftime('%H:%M') if value else None

def user_json(u):
 return dict(id=str(u['id']),role=u['role'],name=u['name'],username=u['username'],email=u['email'],indexNumber=u['index_number'],department=u['department'],title=u['title'],isActive=u['is_active'],mustChangePassword=u['must_change_password'])

def facility_json(f):
 return dict(id=str(f['id']),name=f['name'],code=f['code'],type=f['type'],capacity=f['capacity'],building=f['building'],floor=f['floor'],department=f['department'],equipment=f['equipment'],assignedInstructorId=str(f['assigned_instructor_id']) if f['assigned_instructor_id'] else None,assignedInstructor=f.get('instructor_name'),isActive=f['is_active'],description=f['description'],letterRequired=f['letter_required'],bookingMode=f['booking_mode'],openTime=clock(f['open_time']),closeTime=clock(f['close_time']),allowedDepartments=f['allowed_departments'])

def session_json(s):
 return dict(id=str(s['id']),facilityId=str(s['facility_id']),facilityCode=s['facility_code'],batch=s['batch'],dayOfWeek=s['day_of_week'],startTime=clock(s['start_time']),endTime=clock(s['end_time']),moduleCode=s['module_code'],moduleName=s['module_name'],sessionType=s['session_type'],instructorInitials=s['instructor_initials'],isRescheduled=s['is_rescheduled'],specificDate=iso(s['specific_date']),validFrom=iso(s['valid_from']),validUntil=iso(s['valid_until']))

def audit(conn,user,action,details):
 conn.execute('INSERT INTO audit_logs(actor_id,actor_name,actor_role,action,details) VALUES(%s,%s,%s,%s,%s)',(user['id'],user['name'],user['role'],action,details))
 changed(conn)

def notify(conn,recipient,title,message,booking_id=None,kind='INFO'):
 conn.execute('INSERT INTO notifications(id,recipient_user_id,title,message,type,related_booking_id) SELECT %s,id,%s,%s,%s,%s FROM users WHERE id=%s AND is_active',(uid(),title,message,kind,booking_id,recipient))

def notify_staff(conn,facility,title,message,booking_id):
 if facility['type']=='LAB':
  if facility['assigned_instructor_id']:notify(conn,facility['assigned_instructor_id'],title,message,booking_id)
 else:
  for u in conn.execute("SELECT id FROM users WHERE role='HALL_ADMIN' AND is_active").fetchall():notify(conn,u['id'],title,message,booking_id)

def get_facility(conn,id):
 f=conn.execute('SELECT * FROM facilities WHERE id=%s',(id,)).fetchone()
 if not f:raise HTTPException(404,'Facility not found.')
 return f

def assigned(user,f):return user['role']=='INSTRUCTOR' and f['assigned_instructor_id']==user['id']

def booking_access(conn,user,id,staff_only=False):
 b=conn.execute('SELECT * FROM bookings WHERE id=%s',(id,)).fetchone()
 if not b:raise HTTPException(404,'Request not found.')
 f=get_facility(conn,b['facility_id'])
 allowed=user['role']=='DEV_TEAM' or (b['booking_type']=='HALL' and user['role']=='HALL_ADMIN') or assigned(user,f)
 if not staff_only:allowed=allowed or (user['role']=='STUDENT' and b['student_id']==user['id'])
 if not allowed:raise HTTPException(403,'You cannot access this request.')
 return b,f

def availability(conn,f,day,start,end,exclude=None):
 if not f['is_active']:return dict(available=False,isBlockedByClass=True,blockType='CLOSURE',blockedReason='Facility inactive',approvedSeats=0,maxCapacity=f['capacity'],availableSeats=0,isFull=True)
 sessions=conn.execute('SELECT * FROM timetable_sessions WHERE facility_id=%s',(f['id'],)).fetchall()
 for s in sessions:
  if applies(s,day) and overlaps(start,end,s['start_time'],s['end_time']):
   return dict(available=False,isBlockedByClass=True,blockType='CLOSURE' if s['session_type']=='Closure' else 'RESCHEDULED' if s['is_rescheduled'] else 'ACADEMIC',blockedReason=f"{s['module_code']} {s['module_name']} ({clock(s['start_time'])}–{clock(s['end_time'])})",approvedSeats=0,maxCapacity=f['capacity'],availableSeats=0,isFull=True)
 approved=conn.execute("SELECT * FROM bookings WHERE facility_id=%s AND date=%s AND status='APPROVED' AND (%s::text IS NULL OR id<>%s) AND start_time<%s AND end_time>%s",(f['id'],day,exclude,exclude,end,start)).fetchall()
 count=peak_seats(approved,start,end)
 full=bool(approved) if f['type']=='HALL' or f['booking_mode']=='ROOM' else count>=f['capacity']
 remaining=0 if full else f['capacity']-count
 return dict(available=not full,isBlockedByClass=False,approvedSeats=count,maxCapacity=f['capacity'],availableSeats=remaining,isFull=full)

def validate_facility_interval(f,day,start,end,future=True):
 try:interval(day,start,end,future)
 except ValueError as e:raise HTTPException(422,str(e))
 if not f['is_active']:raise HTTPException(409,'This facility is inactive.')
 if start<f['open_time'] or end>f['close_time']:raise HTTPException(422,f"Select a time within opening hours: {clock(f['open_time'])}–{clock(f['close_time'])}.")

def validate_student(user,f):
 if f['type']=='LAB':
  if user['department'] not in f['allowed_departments']:raise HTTPException(403,'Your department is not authorized to reserve this laboratory.')
  if not f['assigned_instructor_id']:raise HTTPException(409,'This laboratory needs an assigned instructor before it can accept requests.')

def validate_pdf(name,data):
 if not name.lower().endswith('.pdf') or not data.startswith(b'%PDF-'):raise HTTPException(422,'Upload a valid PDF document.')
 if len(data)>5*1024*1024:raise HTTPException(413,'The PDF must not exceed 5 MB.')
 try:
  reader=PdfReader(io.BytesIO(data),strict=True)
  if reader.is_encrypted or not reader.pages:raise ValueError()
 except Exception:raise HTTPException(422,'The PDF cannot be read or is password-protected. Upload an unencrypted PDF.')
 # Store a basename only. No user-supplied filesystem paths or header control characters.
 filename=name.replace('\\','/').rsplit('/',1)[-1]
 return ''.join(c for c in filename if c.isprintable() and c not in '\r\n')[:180] or 'permission-letter.pdf'

def submit_booking(conn,user,payload,kind,pdf=None):
 authorize(user,'STUDENT')
 f=get_facility(conn,payload.facilityId)
 if f['type']!=kind:raise HTTPException(422,'Incorrect facility type.')
 validate_student(user,f)
 validate_facility_interval(f,payload.date,payload.startTime,payload.endTime)
 if kind=='HALL' and payload.attendees>f['capacity']:raise HTTPException(409,'The number of attendees exceeds hall capacity.')
 if kind=='HALL' and f['letter_required'] and not pdf:raise HTTPException(422,'This hall requires a PDF authorization letter.')
 if pdf:filename=validate_pdf(*pdf)
 conflict=availability(conn,f,payload.date,payload.startTime,payload.endTime)
 if not conflict['available']:raise HTTPException(409,conflict.get('blockedReason','This period is fully reserved.'))
 if conn.execute("SELECT id FROM bookings WHERE student_id=%s AND date=%s AND status IN ('PENDING','APPROVED') AND start_time<%s AND end_time>%s",(user['id'],payload.date,payload.endTime,payload.startTime)).fetchone():raise HTTPException(409,'You already have an active request during this time.')
 prefix=f"{kind}-{datetime.now(CAMPUS):%Y%m%d}"
 number=conn.execute('INSERT INTO booking_counters(prefix,last_value) VALUES(%s,1) ON CONFLICT(prefix) DO UPDATE SET last_value=booking_counters.last_value+1 RETURNING last_value',(prefix,)).fetchone()['last_value']
 reference=f'{prefix}-{number:04d}'
 seats=payload.attendees if kind=='HALL' else (f['capacity'] if f['booking_mode']=='ROOM' else 1)
 conn.execute('INSERT INTO bookings(id,facility_id,student_id,booking_type,date,start_time,end_time,seats_requested,purpose,contact_number) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',(reference,f['id'],user['id'],kind,payload.date,payload.startTime,payload.endTime,seats,payload.purpose,payload.contactNumber))
 if pdf:conn.execute('INSERT INTO booking_documents(booking_id,filename,contents,sha256) VALUES(%s,%s,%s,%s)',(reference,filename,pdf[1],hashlib.sha256(pdf[1]).hexdigest()))
 notify_staff(conn,f,'New reservation request',f"{user['name']} requested {f['name']} on {payload.date} ({clock(payload.startTime)}–{clock(payload.endTime)}).",reference)
 notify(conn,user['id'],'Request submitted',f'{reference} is awaiting approval.',reference)
 audit(conn,user,'REQUEST_SUBMITTED',reference)
 return dict(success=True,message='Request submitted. Awaiting staff approval.',bookingId=reference)

def decision(conn,user,id,payload):
 b,old=booking_access(conn,user,id,staff_only=True)
 authorize(user,'HALL_ADMIN' if b['booking_type']=='HALL' else 'INSTRUCTOR')
 if b['status']!='PENDING':raise HTTPException(409,'This request has already been reviewed.')
 f=get_facility(conn,payload.reassignHallId) if payload.reassignHallId else old
 if b['booking_type']=='LAB' and payload.reassignHallId:raise HTTPException(422,'Only hall requests can be reassigned.')
 if f['type']!=b['booking_type']:raise HTTPException(422,'Select a lecture hall.')
 if payload.action=='approve':
  validate_facility_interval(f,b['date'],b['start_time'],b['end_time'])
  student=conn.execute('SELECT * FROM users WHERE id=%s',(b['student_id'],)).fetchone()
  if not student['is_active']:raise HTTPException(409,'The applicant account is inactive.')
  validate_student(student,f)
  if b['seats_requested']>f['capacity']:raise HTTPException(409,'Facility capacity is too small for this request.')
  if f['letter_required'] and b['booking_type']=='HALL' and not conn.execute('SELECT booking_id FROM booking_documents WHERE booking_id=%s',(id,)).fetchone():raise HTTPException(409,'The selected hall requires a permission letter.')
  occ=availability(conn,f,b['date'],b['start_time'],b['end_time'],id)
  if not occ['available'] or (b['booking_type']=='LAB' and occ['approvedSeats']+b['seats_requested']>f['capacity']):raise HTTPException(409,occ.get('blockedReason','Capacity has been reached or another booking now occupies this period.'))
  other=conn.execute("SELECT id FROM bookings WHERE student_id=%s AND id<>%s AND date=%s AND status='APPROVED' AND start_time<%s AND end_time>%s",(b['student_id'],id,b['date'],b['end_time'],b['start_time'])).fetchone()
  if other:raise HTTPException(409,'The student already has another approved booking during this period.')
 elif not payload.reason:raise HTTPException(422,'Enter a reason for declining the request.')
 status='APPROVED' if payload.action=='approve' else 'DECLINED'
 conn.execute('UPDATE bookings SET status=%s,facility_id=%s,reviewed_by=%s,reviewed_at=now(),review_decision_reason=%s,reassigned_from_hall_id=%s WHERE id=%s',(status,f['id'],user['id'],payload.reason,old['id'] if old['id']!=f['id'] else None,id))
 notify(conn,b['student_id'],f'Request {status.lower()}',f"{id}: {f['name']} on {b['date']} ({clock(b['start_time'])}–{clock(b['end_time'])}). {payload.reason}",id,'SUCCESS' if status=='APPROVED' else 'WARNING')
 audit(conn,user,status,id)
 return dict(success=True,message=f'Request {status.lower()}.')

def cancel(conn,user,id,reason):
 b,f=booking_access(conn,user,id)
 if user['role']=='STUDENT':
  if b['student_id']!=user['id'] or b['status']!='PENDING':raise HTTPException(403,'You can withdraw only your own pending requests.')
 elif user['role']!='DEV_TEAM' and not (user['role']=='HALL_ADMIN' and b['booking_type']=='HALL') and not assigned(user,f):raise HTTPException(403,'You cannot cancel this reservation.')
 if b['status'] not in ('PENDING','APPROVED'):raise HTTPException(409,'This request is already closed.')
 conn.execute("UPDATE bookings SET status='CANCELLED',cancelled_by=%s,cancelled_at=now(),cancellation_reason=%s WHERE id=%s",(user['id'],reason,id))
 notify(conn,b['student_id'],'Reservation cancelled',f'{id}: {reason}',id,'WARNING')
 notify_staff(conn,f,'Reservation cancelled',f'{id}: {reason}',id)
 audit(conn,user,'CANCELLED',f'{id}: {reason}')
 return dict(success=True,message='Reservation cancelled and notifications sent.')

def save_facility(conn,user,data,id=None):
 authorize(user,'DEV_TEAM')
 if data.openTime>=data.closeTime:raise HTTPException(422,'Opening time must precede closing time.')
 if data.assignedInstructorId:
  if not conn.execute("SELECT id FROM users WHERE id=%s AND role='INSTRUCTOR' AND is_active",(data.assignedInstructorId,)).fetchone():raise HTTPException(422,'Select an active laboratory instructor.')
 if data.type=='LAB' and data.isActive and not data.assignedInstructorId:raise HTTPException(422,'Assign an instructor before activating a laboratory.')
 if id:
  existing=get_facility(conn,id)
  if existing['type']!=data.type and conn.execute('SELECT id FROM bookings WHERE facility_id=%s LIMIT 1',(id,)).fetchone():raise HTTPException(409,'A facility with booking history cannot change type.')
  active=conn.execute("SELECT * FROM bookings WHERE facility_id=%s AND status='APPROVED' AND (date+end_time) AT TIME ZONE 'Asia/Colombo'>now()",(id,)).fetchall()
  if active and (not data.isActive or existing['booking_mode']!=data.bookingMode or existing['assigned_instructor_id']!=data.assignedInstructorId or existing['type']!=data.type):raise HTTPException(409,'Resolve approved reservations before deactivation, reassignment, or booking-policy changes.')
  if any(b['start_time']<data.openTime or b['end_time']>data.closeTime or b['seats_requested']>data.capacity for b in active):raise HTTPException(409,'These settings would invalidate an approved reservation.')
  for day in {b['date'] for b in active}:
   if peak_seats([b for b in active if b['date']==day],time.min,time.max)>data.capacity:raise HTTPException(409,'Capacity cannot be lower than approved occupancy.')
 else:id=uid()
 values=(data.name,data.code,data.type,data.capacity,data.building,data.floor,data.department,Jsonb(data.equipment),data.assignedInstructorId,data.isActive,data.description,data.letterRequired,'ROOM' if data.type=='HALL' else data.bookingMode,data.openTime,data.closeTime,Jsonb(data.allowedDepartments),id)
 if conn.execute('SELECT id FROM facilities WHERE id=%s',(id,)).fetchone():
  conn.execute('UPDATE facilities SET name=%s,code=%s,type=%s,capacity=%s,building=%s,floor=%s,department=%s,equipment=%s,assigned_instructor_id=%s,is_active=%s,description=%s,letter_required=%s,booking_mode=%s,open_time=%s,close_time=%s,allowed_departments=%s WHERE id=%s',values)
 else:conn.execute('INSERT INTO facilities(name,code,type,capacity,building,floor,department,equipment,assigned_instructor_id,is_active,description,letter_required,booking_mode,open_time,close_time,allowed_departments,id) VALUES('+','.join(['%s']*17)+')',values)
 audit(conn,user,'FACILITY_SAVED',str(id))
 return dict(success=True,message='Facility saved.')

def save_user(conn,user,data,id=None):
 authorize(user,'DEV_TEAM')
 old=conn.execute('SELECT * FROM users WHERE id=%s',(id,)).fetchone() if id else None
 if id and not old:raise HTTPException(404,'User not found.')
 if not old and not data.password:raise HTTPException(422,'Set an initial password of at least 12 characters.')
 if data.role=='STUDENT' and (not data.indexNumber or data.username.lower()!=data.indexNumber.lower()):raise HTTPException(422,'A student username must match the index number.')
 if old and old['id']==user['id'] and data.password:raise HTTPException(422,'Use My account to change your own password.')
 if old and old['id']==user['id'] and (data.role!='DEV_TEAM' or not data.isActive):raise HTTPException(409,'You cannot deactivate or demote your own administrator account.')
 if old and old['role']=='INSTRUCTOR' and (data.role!='INSTRUCTOR' or not data.isActive):
  if conn.execute('SELECT id FROM facilities WHERE assigned_instructor_id=%s AND is_active LIMIT 1',(id,)).fetchone():raise HTTPException(409,'Reassign this instructor’s active laboratories first.')
 if old and (not data.isActive or data.role!=old['role'] or data.department!=old['department']):
  if conn.execute("SELECT id FROM bookings WHERE student_id=%s AND status IN ('PENDING','APPROVED') AND date>=CURRENT_DATE LIMIT 1",(id,)).fetchone():raise HTTPException(409,'Resolve this student’s active requests before changing access.')
 id=id or uid()
 values=(data.name,data.username,data.email,data.role,data.department,data.indexNumber if data.role=='STUDENT' else None,data.title,data.isActive)
 if old:
  conn.execute('UPDATE users SET name=%s,username=%s,email=%s,role=%s,department=%s,index_number=%s,title=%s,is_active=%s WHERE id=%s',(*values,id))
  if data.password:conn.execute('UPDATE users SET password_hash=%s,must_change_password=true WHERE id=%s',(hash_password(data.password),id))
  if data.role!=old['role'] or data.department!=old['department'] or not data.isActive or data.password:conn.execute('DELETE FROM auth_sessions WHERE user_id=%s',(id,))
 else:conn.execute('INSERT INTO users(name,username,email,role,department,index_number,title,is_active,id,password_hash) VALUES('+','.join(['%s']*10)+')',(*values,id,hash_password(data.password)))
 audit(conn,user,'USER_SAVED',str(id))
 return dict(success=True,message='User saved.')

def session_data(payload):
 return dict(facility_id=payload.facilityId,batch=payload.batch,day_of_week=payload.dayOfWeek,start_time=payload.startTime,end_time=payload.endTime,module_code=payload.moduleCode,module_name=payload.moduleName,session_type=payload.sessionType,instructor_initials=payload.instructorInitials,is_rescheduled=payload.isRescheduled,specific_date=payload.specificDate,valid_from=payload.validFrom,valid_until=payload.validUntil)

def save_session(conn,user,payload,id=None):
 f=get_facility(conn,payload.facilityId)
 if not f['is_active']:raise HTTPException(409,'Activate the facility before adding sessions.')
 if user['role']!='DEV_TEAM':
  if not assigned(user,f):raise HTTPException(403,'You can manage only your assigned laboratory schedule.')
  if not payload.specificDate or not payload.isRescheduled or payload.sessionType!='Practical':raise HTTPException(403,'Instructors can add one-off rescheduled practicals. Ask an administrator to change the weekly timetable.')
 if id:
  old=conn.execute('SELECT * FROM timetable_sessions WHERE id=%s',(id,)).fetchone()
  if not old:raise HTTPException(404,'Session not found.')
  if user['role']!='DEV_TEAM' and (old['facility_id']!=payload.facilityId or not old['is_rescheduled']):raise HTTPException(403,'You cannot change this session.')
 if payload.isRescheduled and not payload.specificDate:raise HTTPException(422,'A rescheduled practical needs a specific date.')
 s=session_data(payload)
 try:
  if payload.specificDate:interval(payload.specificDate,payload.startTime,payload.endTime)
  else:
   if not payload.dayOfWeek or not payload.validFrom or not payload.validUntil:raise ValueError('A weekly session needs a weekday and semester start and end dates.')
   if payload.validFrom>payload.validUntil or payload.validUntil<datetime.now(CAMPUS).date():raise ValueError('Select a valid semester date range.')
   interval(payload.validFrom,payload.startTime,payload.endTime,future=False)
 except ValueError as e:raise HTTPException(422,str(e))
 if payload.startTime<f['open_time'] or payload.endTime>f['close_time']:raise HTTPException(422,'Session times must be within facility opening hours.')
 existing=conn.execute('SELECT * FROM timetable_sessions WHERE facility_id=%s AND (%s::uuid IS NULL OR id<>%s)',(f['id'],id,id)).fetchall()
 if any(sessions_overlap(s,x) for x in existing):raise HTTPException(409,'This session overlaps an existing academic session or closure.')
 affected=conn.execute("SELECT * FROM bookings WHERE facility_id=%s AND status='APPROVED' AND date>=CURRENT_DATE",(f['id'],)).fetchall()
 conflicts=[b['id'] for b in affected if applies(s,b['date']) and overlaps(s['start_time'],s['end_time'],b['start_time'],b['end_time'])]
 if conflicts:raise HTTPException(409,'Resolve or cancel these approved reservations first: '+', '.join(conflicts))
 values=tuple(s.values())
 if id:conn.execute('UPDATE timetable_sessions SET facility_id=%s,batch=%s,day_of_week=%s,start_time=%s,end_time=%s,module_code=%s,module_name=%s,session_type=%s,instructor_initials=%s,is_rescheduled=%s,specific_date=%s,valid_from=%s,valid_until=%s WHERE id=%s',(*values,id))
 else:
  id=uid();conn.execute('INSERT INTO timetable_sessions(facility_id,batch,day_of_week,start_time,end_time,module_code,module_name,session_type,instructor_initials,is_rescheduled,specific_date,valid_from,valid_until,id,created_by) VALUES('+','.join(['%s']*15)+')',(*values,id,user['id']))
 audit(conn,user,'TIMETABLE_SAVED',str(id))
 return dict(success=True,message='Schedule saved. Availability has been updated.')

BOOKINGS_QUERY='''SELECT b.*,f.name AS facility_name,f.code AS facility_code,u.name AS student_name,u.index_number AS student_index,r.name AS reviewer_name,c.name AS canceller_name,d.filename,octet_length(d.contents) AS document_size
 FROM bookings b JOIN facilities f ON f.id=b.facility_id JOIN users u ON u.id=b.student_id LEFT JOIN users r ON r.id=b.reviewed_by LEFT JOIN users c ON c.id=b.cancelled_by LEFT JOIN booking_documents d ON d.booking_id=b.id'''

def booking_json(b):
 return dict(id=b['id'],facilityId=str(b['facility_id']),facilityName=b['facility_name'],facilityCode=b['facility_code'],bookingType=b['booking_type'],studentId=str(b['student_id']),studentName=b['student_name'],studentIndex=b['student_index'],date=iso(b['date']),startTime=clock(b['start_time']),endTime=clock(b['end_time']),seatsRequested=b['seats_requested'],purpose=b['purpose'],contactNumber=b['contact_number'],status=b['status'],createdAt=iso(b['created_at']),reviewedBy=b['reviewer_name'],reviewedAt=iso(b['reviewed_at']),reviewDecisionReason=b['review_decision_reason'],cancelledBy=b['canceller_name'],cancelledAt=iso(b['cancelled_at']),cancellationReason=b['cancellation_reason'],pdfLetterName=b['filename'],pdfLetterSize=f"{(b['document_size'] or 0)/1048576:.2f} MB" if b['filename'] else None,reassignedFromHallId=str(b['reassigned_from_hall_id']) if b['reassigned_from_hall_id'] else None,attended=b['attended'])

def snapshot(conn,user):
 # Role filters happen in SQL, before any records leave the server.
 condition,params={'STUDENT':('b.student_id=%s',(user['id'],)),'INSTRUCTOR':('b.booking_type=\'LAB\' AND f.assigned_instructor_id=%s',(user['id'],)),'HALL_ADMIN':("b.booking_type='HALL'",()),'DEV_TEAM':('true',())}[user['role']]
 bookings=conn.execute(BOOKINGS_QUERY+' WHERE '+condition+' ORDER BY b.created_at DESC',params).fetchall()
 facilities=conn.execute('SELECT f.*,u.name AS instructor_name FROM facilities f LEFT JOIN users u ON u.id=f.assigned_instructor_id ORDER BY f.name').fetchall()
 sessions=conn.execute('SELECT s.*,f.code AS facility_code FROM timetable_sessions s JOIN facilities f ON f.id=s.facility_id ORDER BY s.start_time').fetchall()
 notices=conn.execute('SELECT * FROM notifications WHERE recipient_user_id=%s ORDER BY created_at DESC LIMIT 200',(user['id'],)).fetchall()
 occupancy=conn.execute("SELECT facility_id,date,start_time,end_time,seats_requested FROM bookings WHERE status='APPROVED' AND date>=CURRENT_DATE").fetchall()
 logs=conn.execute('SELECT * FROM audit_logs ORDER BY timestamp DESC,id DESC LIMIT 1000').fetchall() if user['role']=='DEV_TEAM' else []
 return dict(currentUser=user_json(user),facilities=[facility_json(f) for f in facilities],timetableSessions=[session_json(s) for s in sessions],bookings=[booking_json(b) for b in bookings],notifications=[dict(id=str(n['id']),recipientRole=user['role'],recipientUserId=str(user['id']),title=n['title'],message=n['message'],type=n['type'],isRead=n['is_read'],createdAt=iso(n['created_at']),relatedBookingId=n['related_booking_id']) for n in notices],allUsers=[user_json(u) for u in conn.execute('SELECT * FROM users ORDER BY name').fetchall()] if user['role']=='DEV_TEAM' else [],auditLogs=[dict(id=str(l['id']),actorName=l['actor_name'],actorRole=l['actor_role'],action=l['action'],details=l['details'],timestamp=iso(l['timestamp'])) for l in logs],occupancy=[dict(facilityId=str(o['facility_id']),date=iso(o['date']),startTime=clock(o['start_time']),endTime=clock(o['end_time']),seatsRequested=o['seats_requested']) for o in occupancy],serverTime=datetime.now(timezone.utc).isoformat(),revision=conn.execute('SELECT revision FROM app_revision WHERE id=1').fetchone()['revision'])

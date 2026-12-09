import asyncio,hashlib,hmac,json,logging,os,secrets
from contextlib import asynccontextmanager
from datetime import date,datetime,time,timedelta,timezone
from uuid import UUID
from fastapi import FastAPI,Depends,HTTPException,Request,Response,UploadFile,File,Form
from fastapi.responses import StreamingResponse,JSONResponse
from fastapi.exceptions import RequestValidationError
from psycopg.errors import UniqueViolation,ForeignKeyViolation,CheckViolation,LockNotAvailable
from .config import settings
from .db import connection,migrate,changed
from .models import Login,PasswordChange,UserInput,ResetPassword,FacilityInput,BookingInput,Decision,Cancel,SessionInput,Attendance
from .security import current_user,authorize,active_actor,hash_password,verify_password,issue_session,authenticate_token
from . import service as svc

log=logging.getLogger('portal')
COOKIE='portal_session'
DUMMY_HASH=hash_password('unused-account-password')

def bootstrap():
 with connection(write=True) as conn:
  if conn.execute('SELECT id FROM users LIMIT 1').fetchone():return
  password=os.getenv('ADMIN_PASSWORD','')
  if len(password)<12:raise RuntimeError('Set ADMIN_PASSWORD to at least 12 characters before the first startup.')
  admin=dict(id=svc.uid(),name=os.getenv('ADMIN_NAME','System Administrator'),role='DEV_TEAM')
  conn.execute("INSERT INTO users(id,name,username,email,role,password_hash,title) VALUES(%s,%s,%s,%s,'DEV_TEAM',%s,'Administrator')",(admin['id'],admin['name'],os.getenv('ADMIN_USERNAME','sysadmin'),os.getenv('ADMIN_EMAIL','admin@faculty.local'),hash_password(password)))
  svc.audit(conn,admin,'INITIAL_ADMIN_CREATED','Initial administrator account created.')

@asynccontextmanager
async def lifespan(app):
 settings();migrate();bootstrap()
 yield

app=FastAPI(title='Faculty Resource Portal API',version='1.0.0',lifespan=lifespan,docs_url='/api/docs',openapi_url='/api/openapi.json',redoc_url=None)

@app.middleware('http')
async def request_headers(request:Request,call_next):
 length=request.headers.get('content-length')
 if length and (not length.isdigit() or int(length)>6*1024*1024):return JSONResponse({'detail':'Request exceeds the 6 MB upload limit.'},status_code=413)
 response=await call_next(request)
 response.headers['X-Content-Type-Options']='nosniff'
 response.headers['Referrer-Policy']='same-origin'
 response.headers['Cache-Control']='no-store'
 response.headers['X-Frame-Options']='DENY'
 return response

@app.exception_handler(UniqueViolation)
async def duplicate(request,exc):return JSONResponse({'detail':'That username, index number, or facility code is already in use.'},status_code=409)
@app.exception_handler(ForeignKeyViolation)
async def referenced(request,exc):return JSONResponse({'detail':'This record is referenced by another record. Deactivate it to preserve its history.'},status_code=409)
@app.exception_handler(CheckViolation)
async def invalid(request,exc):return JSONResponse({'detail':'The supplied data violates a database constraint.'},status_code=422)
@app.exception_handler(LockNotAvailable)
async def busy(request,exc):return JSONResponse({'detail':'Another update is in progress. Please try again.'},status_code=409)
@app.exception_handler(RequestValidationError)
async def validation(request,exc):
 # Never reflect submitted passwords in validation errors.
 messages=['.'.join(str(x) for x in e['loc'][1:])+': '+e['msg'] for e in exc.errors()]
 return JSONResponse({'detail':'; '.join(messages)},status_code=422)

@app.get('/api/health',tags=['System'])
def health():
 with connection() as conn:conn.execute('SELECT 1')
 return {'status':'ok','serverTime':datetime.now(timezone.utc).isoformat()}

@app.post('/api/auth/login',tags=['Authentication'])
def login(payload:Login,request:Request,response:Response):
 origin=request.headers.get('origin')
 if origin and origin!=settings().origin:raise HTTPException(403,'Request origin is not permitted.')
 peer=request.client.host if request.client else 'unknown'
 key=hashlib.sha256((peer+'|'+payload.username.lower()).encode()).hexdigest()
 failed=False;limited=False
 with connection(write=True) as conn:
  conn.execute("DELETE FROM login_attempts WHERE window_start<now()-interval '1 hour'")
  entry=conn.execute("SELECT * FROM login_attempts WHERE key=%s AND window_start>now()-interval '15 minutes'",(key,)).fetchone()
  if entry and entry['failures']>=8:limited=True
  else:
   user=conn.execute('SELECT * FROM users WHERE lower(username)=lower(%s)',(payload.username,)).fetchone()
   valid=verify_password(payload.password,user['password_hash'] if user else DUMMY_HASH)
   if not user or not valid or not user['is_active'] or user['role']!=payload.role:
    failed=True
    conn.execute("INSERT INTO login_attempts(key,failures) VALUES(%s,1) ON CONFLICT(key) DO UPDATE SET failures=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN 1 ELSE login_attempts.failures+1 END,window_start=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN now() ELSE login_attempts.window_start END",(key,))
   else:
    conn.execute('DELETE FROM login_attempts WHERE key=%s',(key,))
    token,csrf=issue_session(conn,user['id'])
    svc.audit(conn,user,'SIGNED_IN','Authenticated session created.')
 if limited:raise HTTPException(429,'Too many unsuccessful attempts. Try again in 15 minutes.')
 if failed:raise HTTPException(401,'Invalid username or password.')
 response.set_cookie(COOKIE,token,max_age=settings().session_hours*3600,httponly=True,secure=settings().secure_cookie,samesite='strict',path='/')
 return {'user':svc.user_json(user),'csrfToken':csrf}

@app.get('/api/auth/me',tags=['Authentication'])
def me(user=Depends(current_user)):return {'user':svc.user_json(user),'csrfToken':user['csrf_token']}

@app.post('/api/auth/logout',tags=['Authentication'])
def logout(response:Response,user=Depends(current_user)):
 with connection(write=True) as conn:
  conn.execute('DELETE FROM auth_sessions WHERE id=%s',(user['session_id'],))
 response.delete_cookie(COOKIE,path='/',secure=settings().secure_cookie,httponly=True,samesite='strict')
 return {'success':True,'message':'Signed out.'}

@app.post('/api/auth/password',tags=['Authentication'])
def password(payload:PasswordChange,response:Response,user=Depends(current_user)):
 with connection(write=True) as conn:
  fresh=active_actor(conn,user)
  if not verify_password(payload.currentPassword,fresh['password_hash']):raise HTTPException(422,'Current password is incorrect.')
  if verify_password(payload.newPassword,fresh['password_hash']):raise HTTPException(422,'Choose a password different from your current one.')
  conn.execute('UPDATE users SET password_hash=%s,must_change_password=false WHERE id=%s',(hash_password(payload.newPassword),user['id']))
  conn.execute('DELETE FROM auth_sessions WHERE user_id=%s',(user['id'],))
  token,csrf=issue_session(conn,user['id'])
  svc.audit(conn,user,'PASSWORD_CHANGED','All previous sessions revoked.')
 response.set_cookie(COOKIE,token,max_age=settings().session_hours*3600,httponly=True,secure=settings().secure_cookie,samesite='strict',path='/')
 return {'success':True,'message':'Password changed.','csrfToken':csrf}

@app.get('/api/state',tags=['Application'])
def state(user=Depends(current_user)):
 with connection() as conn:
  conn.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
  return svc.snapshot(conn,user)

@app.get('/api/events',tags=['Notifications'])
async def events(request:Request,user=Depends(current_user)):
 token=request.cookies[COOKIE]
 async def stream():
  last=None
  while not await request.is_disconnected():
   try:
    await asyncio.to_thread(authenticate_token,token)
    def version():
     with connection() as conn:return conn.execute('SELECT revision FROM app_revision WHERE id=1').fetchone()['revision']
    revision=await asyncio.to_thread(version)
    if revision!=last:
     yield 'event: update\ndata: '+json.dumps({'revision':revision})+'\n\n';last=revision
    else:yield ': heartbeat\n\n'
   except HTTPException:
    yield 'event: expired\ndata: {}\n\n';return
   except Exception:
    log.exception('Notification stream interrupted');return
   await asyncio.sleep(2)
 return StreamingResponse(stream(),media_type='text/event-stream',headers={'X-Accel-Buffering':'no','Cache-Control':'no-cache'})

@app.get('/api/facilities',tags=['Facilities'])
def facilities(user=Depends(current_user)):
 with connection() as conn:return svc.snapshot(conn,user)['facilities']

@app.get('/api/facilities/{id}/availability',tags=['Facilities'])
def availability(id:UUID,date:date,start:time,end:time,user=Depends(current_user)):
 with connection() as conn:
  f=svc.get_facility(conn,id);svc.validate_facility_interval(f,date,start,end)
  return svc.availability(conn,f,date,start,end)

@app.post('/api/bookings/halls',tags=['Bookings'])
def hall_booking(payload:str=Form(...),letter:UploadFile|None=File(None),user=Depends(current_user)):
 try:data=BookingInput.model_validate_json(payload)
 except ValueError:raise HTTPException(422,'Check the hall request fields and try again.')
 pdf=None
 if letter:
  contents=letter.file.read(5*1024*1024+1)
  if len(contents)>5*1024*1024:raise HTTPException(413,'The PDF must not exceed 5 MB.')
  pdf=(letter.filename or 'letter.pdf',contents)
 with connection(write=True) as conn:return svc.submit_booking(conn,active_actor(conn,user),data,'HALL',pdf)

@app.post('/api/bookings/labs',tags=['Bookings'])
def lab_booking(payload:BookingInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.submit_booking(conn,active_actor(conn,user),payload,'LAB')

@app.get('/api/bookings/{id}',tags=['Bookings'])
def booking(id:str,user=Depends(current_user)):
 with connection() as conn:
  svc.booking_access(conn,user,id)
  return svc.booking_json(conn.execute(svc.BOOKINGS_QUERY+' WHERE b.id=%s',(id,)).fetchone())

@app.post('/api/bookings/{id}/decision',tags=['Bookings'])
def decision(id:str,payload:Decision,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.decision(conn,active_actor(conn,user),id,payload)

@app.post('/api/bookings/{id}/cancel',tags=['Bookings'])
def cancel(id:str,payload:Cancel,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.cancel(conn,active_actor(conn,user),id,payload.reason)

@app.put('/api/bookings/{id}/attendance',tags=['Bookings'])
def attendance(id:str,payload:Attendance,user=Depends(current_user)):
 with connection(write=True) as conn:
  actor=active_actor(conn,user);authorize(actor,'INSTRUCTOR');b,f=svc.booking_access(conn,actor,id,staff_only=True)
  if b['booking_type']!='LAB' or b['status']!='APPROVED':raise HTTPException(409,'Attendance applies to approved laboratory reservations.')
  if datetime.combine(b['date'],b['start_time'],svc.CAMPUS)>datetime.now(svc.CAMPUS):raise HTTPException(409,'Attendance can be recorded once the reservation starts.')
  conn.execute('UPDATE bookings SET attended=%s WHERE id=%s',(payload.attended,id));svc.audit(conn,actor,'ATTENDANCE_UPDATED',id)
 return {'success':True,'message':'Attendance updated.'}

@app.get('/api/bookings/{id}/document',tags=['Documents'])
def document(id:str,download:bool=False,user=Depends(current_user)):
 with connection() as conn:
  svc.booking_access(conn,user,id)
  pdf=conn.execute('SELECT * FROM booking_documents WHERE booking_id=%s',(id,)).fetchone()
  if not pdf:raise HTTPException(404,'No attachment is stored for this request.')
 from urllib.parse import quote
 disposition='attachment' if download else 'inline'
 return Response(bytes(pdf['contents']),media_type='application/pdf',headers={'Content-Disposition':disposition+"; filename*=UTF-8''"+quote(pdf['filename'],safe=''),'X-Content-Type-Options':'nosniff'})

@app.post('/api/notifications/{id}/read',tags=['Notifications'])
def read_notification(id:UUID,user=Depends(current_user)):
 with connection(write=True) as conn:
  active_actor(conn,user)
  result=conn.execute('UPDATE notifications SET is_read=true WHERE id=%s AND recipient_user_id=%s RETURNING id',(id,user['id'])).fetchone()
  if not result:raise HTTPException(404,'Notification not found.')
  changed(conn)
 return {'success':True,'message':'Notification read.'}

@app.post('/api/notifications/read-all',tags=['Notifications'])
def read_all(user=Depends(current_user)):
 with connection(write=True) as conn:
  active_actor(conn,user);conn.execute('UPDATE notifications SET is_read=true WHERE recipient_user_id=%s',(user['id'],));changed(conn)
 return {'success':True,'message':'All notifications read.'}

@app.post('/api/users',tags=['Administration'])
def add_user(payload:UserInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_user(conn,active_actor(conn,user),payload)
@app.put('/api/users/{id}',tags=['Administration'])
def edit_user(id:UUID,payload:UserInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_user(conn,active_actor(conn,user),payload,id)
@app.post('/api/users/{id}/reset-password',tags=['Administration'])
def reset_password(id:UUID,payload:ResetPassword,user=Depends(current_user)):
 with connection(write=True) as conn:
  actor=active_actor(conn,user);authorize(actor,'DEV_TEAM')
  if id==actor['id']:raise HTTPException(422,'Use Change password to update your own credentials.')
  if not conn.execute('SELECT id FROM users WHERE id=%s',(id,)).fetchone():raise HTTPException(404,'User not found.')
  conn.execute('UPDATE users SET password_hash=%s,must_change_password=true WHERE id=%s',(hash_password(payload.password),id))
  conn.execute('DELETE FROM auth_sessions WHERE user_id=%s',(id,));svc.audit(conn,actor,'PASSWORD_RESET',str(id))
 return {'success':True,'message':'Credentials reset. The user must change this password at next sign-in.'}

@app.post('/api/facilities',tags=['Administration'])
def add_facility(payload:FacilityInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_facility(conn,active_actor(conn,user),payload)
@app.put('/api/facilities/{id}',tags=['Administration'])
def edit_facility(id:UUID,payload:FacilityInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_facility(conn,active_actor(conn,user),payload,id)
@app.delete('/api/facilities/{id}',tags=['Administration'])
def delete_facility(id:UUID,user=Depends(current_user)):
 with connection(write=True) as conn:
  actor=active_actor(conn,user);authorize(actor,'DEV_TEAM');svc.get_facility(conn,id)
  conn.execute('DELETE FROM facilities WHERE id=%s',(id,));svc.audit(conn,actor,'FACILITY_DELETED',str(id))
 return {'success':True,'message':'Facility deleted.'}

@app.post('/api/timetable',tags=['Timetable'])
def add_session(payload:SessionInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_session(conn,active_actor(conn,user),payload)
@app.put('/api/timetable/{id}',tags=['Timetable'])
def edit_session(id:UUID,payload:SessionInput,user=Depends(current_user)):
 with connection(write=True) as conn:return svc.save_session(conn,active_actor(conn,user),payload,id)
@app.delete('/api/timetable/{id}',tags=['Timetable'])
def delete_session(id:UUID,user=Depends(current_user)):
 with connection(write=True) as conn:
  actor=active_actor(conn,user)
  s=conn.execute('SELECT * FROM timetable_sessions WHERE id=%s',(id,)).fetchone()
  if not s:raise HTTPException(404,'Session not found.')
  if actor['role']!='DEV_TEAM' and not (svc.assigned(actor,svc.get_facility(conn,s['facility_id'])) and s['is_rescheduled']):raise HTTPException(403,'You cannot remove this session.')
  conn.execute('DELETE FROM timetable_sessions WHERE id=%s',(id,));svc.audit(conn,actor,'TIMETABLE_DELETED',str(id))
 return {'success':True,'message':'Session removed.'}

@app.get('/api/notifications',tags=['Notifications'])
def notification_list(user=Depends(current_user)):
 with connection() as conn:return svc.snapshot(conn,user)['notifications']

@app.get('/api/bookings',tags=['Bookings'])
def booking_list(user=Depends(current_user)):
 with connection() as conn:return svc.snapshot(conn,user)['bookings']

@app.get('/api/facilities/labs/{id}/slots',tags=['Facilities'])
def lab_slots(id:UUID,date:date,user=Depends(current_user)):
 with connection() as conn:
  f=svc.get_facility(conn,id)
  if f['type']!='LAB':raise HTTPException(422,'Select a laboratory.')
  if user['role']=='STUDENT':svc.validate_student(user,f)
  slots=[];start=datetime.combine(date,f['open_time']);last=datetime.combine(date,f['close_time'])
  while start<last:
   end=min(start+timedelta(hours=1),last)
   slots.append(dict(startTime=svc.clock(start.time()),endTime=svc.clock(end.time()),**svc.availability(conn,f,date,start.time(),end.time())))
   start=end
  return {'facilityId':str(id),'date':date.isoformat(),'slots':slots}

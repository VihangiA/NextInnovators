"""Real HTTP handlers against a dedicated PostgreSQL database. Run with Docker's test profile."""
import io,os
from datetime import datetime,timedelta
from concurrent.futures import ThreadPoolExecutor
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from app.main import app
from app.db import connection
from app.domain import CAMPUS

INITIAL='Initial-Account-Password-2026!'
CHANGED='Changed-Account-Password-2026!'

def login(c,role,username,password=INITIAL):
 r=c.post('/api/auth/login',json=dict(role=role,username=username,password=password));assert r.status_code==200,r.text
 c.headers['X-CSRF-Token']=r.json()['csrfToken']
 if r.json()['user']['mustChangePassword']:
  r=c.post('/api/auth/password',json=dict(currentPassword=password,newPassword=CHANGED));assert r.status_code==200,r.text;c.headers['X-CSRF-Token']=r.json()['csrfToken']
 return c

def setup(c,capacity=1):
 login(c,'DEV_TEAM','sysadmin',os.environ['ADMIN_PASSWORD'])
 for role,username,index in [('INSTRUCTOR','instructor',None),('HALL_ADMIN','halladmin',None),('STUDENT','24/ENG/001','24/ENG/001'),('STUDENT','24/ENG/002','24/ENG/002')]:
  r=c.post('/api/users',json=dict(name=username,username=username,email=username.replace('/','')+'@faculty.local',role=role,department='Computer Engineering',indexNumber=index,password=INITIAL));assert r.status_code==200,r.text
 users=c.get('/api/state').json()['allUsers'];instructor=next(u['id'] for u in users if u['role']=='INSTRUCTOR')
 for typ,code,cap in [('LAB','L1',capacity),('HALL','H1',100)]:
  r=c.post('/api/facilities',json=dict(name=code,code=code,type=typ,capacity=cap,building='Engineering',assignedInstructorId=instructor if typ=='LAB' else None,letterRequired=typ=='HALL'));assert r.status_code==200,r.text
 resources=c.get('/api/state').json()['facilities'];lab=next(f for f in resources if f['type']=='LAB');hall=next(f for f in resources if f['type']=='HALL')
 day=(datetime.now(CAMPUS)+timedelta(days=10)).date().isoformat()
 return lab,hall,day

def browser():return TestClient(app)
def payload(id,day,start='10:00',end='11:00',**extra):return dict(facilityId=id,date=day,startTime=start,endTime=end,purpose='Independent coursework',**extra)
def pdf():
 writer=PdfWriter();writer.add_blank_page(width=400,height=600);buf=io.BytesIO();writer.write(buf);return buf.getvalue()

def test_cross_account_approval_capacity_and_document_access(client):
 lab,hall,day=setup(client)
 student=login(browser(),'STUDENT','24/ENG/001');second=login(browser(),'STUDENT','24/ENG/002');staff=login(browser(),'INSTRUCTOR','instructor');admin=login(browser(),'HALL_ADMIN','halladmin')
 a=student.post('/api/bookings/labs',json=payload(lab['id'],day));b=second.post('/api/bookings/labs',json=payload(lab['id'],day));assert a.status_code==b.status_code==200
 first,other=a.json()['bookingId'],b.json()['bookingId'];assert first!=other
 assert student.post('/api/bookings/'+first+'/decision',json={'action':'approve'}).status_code==403
 assert staff.post('/api/bookings/'+first+'/decision',json={'action':'approve'}).status_code==200
 assert staff.post('/api/bookings/'+other+'/decision',json={'action':'approve'}).status_code==409
 state=second.get('/api/state').json();assert len(state['bookings'])==1;assert state['occupancy'][0]['seatsRequested']==1;assert 'studentName' not in state['occupancy'][0]
 data=pdf();request=student.post('/api/bookings/halls',data={'payload':__import__('json').dumps(payload(hall['id'],day,'13:00','14:00',attendees=20))},files={'letter':('letter.pdf',data,'application/pdf')});assert request.status_code==200,request.text
 ref=request.json()['bookingId'];assert second.get('/api/bookings/'+ref+'/document').status_code==403
 assert admin.get('/api/bookings/'+ref+'/document?download=true').content==data
 assert admin.post('/api/bookings/'+ref+'/decision',json={'action':'approve'}).status_code==200
 assert student.get('/api/bookings/'+ref).json()['status']=='APPROVED'
 assert staff.post('/api/bookings/'+first+'/cancel',json={'reason':'Required academic practical'}).status_code==200
 notices=student.get('/api/state').json()['notifications'];assert any(n['relatedBookingId']==first and n['type']=='WARNING' for n in notices)
 private=next(n for n in notices if n['relatedBookingId']==first)
 assert second.post('/api/notifications/'+private['id']+'/read').status_code==404
 assert student.post('/api/notifications/'+private['id']+'/read').status_code==200
 for c in [student,second,staff,admin]:c.close()

def test_concurrent_approvals_cannot_oversubscribe(client):
 lab,_,day=setup(client,capacity=1)
 s1=login(browser(),'STUDENT','24/ENG/001');s2=login(browser(),'STUDENT','24/ENG/002');staff=login(browser(),'INSTRUCTOR','instructor')
 refs=[c.post('/api/bookings/labs',json=payload(lab['id'],day)).json()['bookingId'] for c in (s1,s2)]
 with ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda ref:staff.post('/api/bookings/'+ref+'/decision',json={'action':'approve'}).status_code,refs))
 assert sorted(results)==[200,409]
 with connection() as conn:assert conn.execute("SELECT count(*) AS n FROM bookings WHERE status='APPROVED'").fetchone()['n']==1
 for c in (s1,s2,staff):c.close()

def test_timetable_blocks_requests_and_rejects_existing_approved_conflicts(client):
 lab,_,day=setup(client)
 student=login(browser(),'STUDENT','24/ENG/001');staff=login(browser(),'INSTRUCTOR','instructor')
 request=student.post('/api/bookings/labs',json=payload(lab['id'],day)).json()['bookingId']
 assert staff.post('/api/bookings/'+request+'/decision',json={'action':'approve'}).status_code==200
 session=dict(facilityId=lab['id'],specificDate=day,startTime='10:00',endTime='11:00',moduleCode='CO',moduleName='Practical',sessionType='Practical',isRescheduled=True)
 assert staff.post('/api/timetable',json=session).status_code==409
 assert staff.post('/api/bookings/'+request+'/cancel',json={'reason':'Academic session'}).status_code==200
 assert staff.post('/api/timetable',json=session).status_code==200
 assert student.post('/api/bookings/labs',json=payload(lab['id'],day)).status_code==409
 student.close();staff.close()

def test_csrf_logout_and_password_revocation(client):
 setup(client)
 student=login(browser(),'STUDENT','24/ENG/001')
 token=student.headers.pop('X-CSRF-Token');assert student.post('/api/auth/logout').status_code==403
 student.headers['X-CSRF-Token']=token;assert student.post('/api/auth/logout').status_code==200;assert student.get('/api/state').status_code==401
 student.close()

def test_pdf_validation_and_mandatory_letter(client):
 _,hall,day=setup(client);student=login(browser(),'STUDENT','24/ENG/001');body=__import__('json').dumps(payload(hall['id'],day,attendees=20))
 assert student.post('/api/bookings/halls',data={'payload':body}).status_code==422
 assert student.post('/api/bookings/halls',data={'payload':body},files={'letter':('fake.pdf',b'%PDF-not-a-document','application/pdf')}).status_code==422
 student.close()

def test_persistence_and_notification_read_state_survive_new_clients(client):
 lab,_,day=setup(client);student=login(browser(),'STUDENT','24/ENG/001')
 reference=student.post('/api/bookings/labs',json=payload(lab['id'],day)).json()['bookingId'];student.close()
 other=login(browser(),'STUDENT','24/ENG/001',CHANGED)
 assert other.get('/api/bookings/'+reference).status_code==200
 notice=other.get('/api/state').json()['notifications'][0]
 assert other.post('/api/notifications/'+notice['id']+'/read').status_code==200
 assert other.get('/api/state').json()['notifications'][0]['isRead'] is True
 other.close()

def test_department_restriction_and_capacity_reduction_protection(client):
 lab,_,day=setup(client)
 instructor=next(u['id'] for u in client.get('/api/state').json()['allUsers'] if u['role']=='INSTRUCTOR')
 student=login(browser(),'STUDENT','24/ENG/001');staff=login(browser(),'INSTRUCTOR','instructor')
 ref=student.post('/api/bookings/labs',json=payload(lab['id'],day)).json()['bookingId']
 assert staff.post('/api/bookings/'+ref+'/decision',json={'action':'approve'}).status_code==200
 update={k:v for k,v in lab.items() if k not in ('id','assignedInstructor')};update['isActive']=False
 assert client.put('/api/facilities/'+lab['id'],json=update).status_code==409
 assert client.post('/api/users',json=dict(name='Outside department',username='outside',email='outside@faculty.local',role='STUDENT',department='Civil Engineering',indexNumber='outside',password=INITIAL)).status_code==200
 outsider=login(browser(),'STUDENT','outside')
 assert outsider.post('/api/bookings/labs',json=payload(lab['id'],day,'14:00','15:00')).status_code==403
 for c in (student,staff,outsider):c.close()

def test_credential_reset_revokes_active_session(client):
 setup(client);student=login(browser(),'STUDENT','24/ENG/001')
 user=next(u for u in client.get('/api/state').json()['allUsers'] if u['username']=='24/ENG/001')
 assert client.post('/api/users/'+user['id']+'/reset-password',json={'password':'Replacement-Password-2026!'}).status_code==200
 assert student.get('/api/state').status_code==401
 student.close()

def test_hall_overlaps_are_rechecked_at_approval(client):
 _,hall,day=setup(client)
 s1=login(browser(),'STUDENT','24/ENG/001');s2=login(browser(),'STUDENT','24/ENG/002');admin=login(browser(),'HALL_ADMIN','halladmin')
 import json
 refs=[]
 for c in (s1,s2):
  r=c.post('/api/bookings/halls',data={'payload':json.dumps(payload(hall['id'],day,attendees=20))},files={'letter':('letter.pdf',pdf(),'application/pdf')});assert r.status_code==200,r.text;refs.append(r.json()['bookingId'])
 assert admin.post('/api/bookings/'+refs[0]+'/decision',json={'action':'approve'}).status_code==200
 assert admin.post('/api/bookings/'+refs[1]+'/decision',json={'action':'approve'}).status_code==409
 for c in (s1,s2,admin):c.close()

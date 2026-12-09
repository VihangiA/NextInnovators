import base64,hashlib,hmac,secrets
from datetime import datetime,timedelta,timezone
from uuid import uuid4
import jwt
from fastapi import Depends,HTTPException,Request
from .config import settings
from .db import connection

from .passwords import hash_password,verify_password

def issue_session(conn,user_id):
 sid=str(uuid4());csrf=secrets.token_urlsafe(32);now=datetime.now(timezone.utc);expires=now+timedelta(hours=settings().session_hours)
 conn.execute('DELETE FROM auth_sessions WHERE expires_at<now()')
 conn.execute('INSERT INTO auth_sessions(id,user_id,csrf_token,expires_at) VALUES(%s,%s,%s,%s)',(sid,user_id,csrf,expires))
 token=jwt.encode({'sub':str(user_id),'jti':sid,'iat':now,'exp':expires,'iss':'faculty-resource-portal'},settings().secret_key,algorithm='HS256')
 return token,csrf

def authenticate_token(token):
 try:
  claims=jwt.decode(token,settings().secret_key,algorithms=['HS256'],issuer='faculty-resource-portal',options={'require':['sub','jti','exp','iat']})
  with connection() as conn:
   user=conn.execute('SELECT u.*,s.id AS session_id,s.csrf_token FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.id=%s AND u.id=%s AND s.expires_at>now() AND u.is_active',(claims['jti'],claims['sub'])).fetchone()
  if not user:raise ValueError()
  return user
 except (jwt.PyJWTError,ValueError):raise HTTPException(401,'Please sign in to continue.')

def current_user(request:Request):
 token=request.cookies.get('portal_session')
 if not token:raise HTTPException(401,'Please sign in to continue.')
 user=authenticate_token(token)
 if request.method not in ('GET','HEAD','OPTIONS'):
  origin=request.headers.get('origin')
  if origin and origin!=settings().origin:raise HTTPException(403,'Request origin is not permitted.')
  if not hmac.compare_digest(request.headers.get('x-csrf-token',''),user['csrf_token']):raise HTTPException(403,'Session validation failed. Refresh the page and try again.')
 if user['must_change_password'] and request.url.path not in ('/api/auth/me','/api/auth/password','/api/auth/logout'):
  raise HTTPException(403,'Please change your initial password before continuing.')
 return user

def authorize(user,*roles):
 if user['role'] not in roles:raise HTTPException(403,'You do not have permission for this action.')

def active_actor(conn,user):
 fresh=conn.execute('SELECT * FROM users WHERE id=%s AND is_active',(user['id'],)).fetchone()
 if not fresh or fresh['role']!=user['role']:raise HTTPException(401,'Your account has changed. Sign in again.')
 return fresh

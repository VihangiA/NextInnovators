from datetime import date,time
from typing import Literal
from uuid import UUID
from pydantic import BaseModel,Field,ConfigDict,field_validator

Role=Literal['STUDENT','INSTRUCTOR','HALL_ADMIN','DEV_TEAM']
class StrictModel(BaseModel):
 model_config=ConfigDict(extra='forbid')
 @field_validator('*',mode='before')
 @classmethod
 def trim_text(cls,value,info):
  return value.strip() if isinstance(value,str) and 'password' not in info.field_name.lower() else value
 @field_validator('*',mode='after')
 @classmethod
 def local_minute_times(cls,value):
  if isinstance(value,time) and (value.tzinfo is not None or value.second or value.microsecond):raise ValueError('Use Sri Lanka local time to the nearest minute, without a timezone suffix.')
  return value
class Login(StrictModel):
 username:str=Field(min_length=1,max_length=120)
 password:str=Field(min_length=1,max_length=256)
 role:Role
class PasswordChange(StrictModel):
 currentPassword:str=Field(min_length=1,max_length=256)
 newPassword:str=Field(min_length=12,max_length=256)
class UserInput(StrictModel):
 name:str=Field(min_length=1,max_length=120)
 username:str=Field(min_length=1,max_length=120)
 email:str=Field(min_length=3,max_length=200)
 role:Role
 department:str=Field(min_length=1,max_length=120)
 indexNumber:str|None=None
 title:str=Field(default='',max_length=120)
 password:str|None=Field(default=None,min_length=12,max_length=256)
 isActive:bool=True
 @field_validator('email')
 @classmethod
 def email_format(cls,v):
  if '@' not in v or '.' not in v.split('@')[-1]:raise ValueError('Enter a valid email address.')
  return v
class ResetPassword(StrictModel):
 password:str=Field(min_length=12,max_length=256)
class FacilityInput(StrictModel):
 name:str=Field(min_length=1,max_length=160)
 code:str=Field(min_length=1,max_length=100)
 type:Literal['HALL','LAB']
 capacity:int=Field(ge=1,le=10000)
 building:str=Field(min_length=1,max_length=160)
 floor:str=Field(default='',max_length=100)
 department:str=Field(default='Computer Engineering',max_length=120)
 equipment:list[str]=Field(default_factory=list,max_length=40)
 assignedInstructorId:UUID|None=None
 isActive:bool=True
 description:str=Field(default='',max_length=3000)
 letterRequired:bool=False
 bookingMode:Literal['SEAT','ROOM']='SEAT'
 openTime:time=time(8)
 closeTime:time=time(18)
 allowedDepartments:list[str]=Field(default_factory=lambda:['Computer Engineering'],max_length=30)
class BookingInput(StrictModel):
 facilityId:UUID
 date:date
 startTime:time
 endTime:time
 attendees:int=Field(default=1,ge=1,le=10000)
 purpose:str=Field(min_length=1,max_length=3000)
 contactNumber:str=Field(default='',max_length=40)
class Decision(StrictModel):
 action:Literal['approve','decline']
 reason:str=Field(default='',max_length=1500)
 reassignHallId:UUID|None=None
class Cancel(StrictModel):
 reason:str=Field(min_length=1,max_length=1500)
class Attendance(StrictModel):
 attended:bool
class SessionInput(StrictModel):
 facilityId:UUID
 batch:str=Field(default='',max_length=100)
 dayOfWeek:Literal['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']|None=None
 startTime:time
 endTime:time
 moduleCode:str=Field(default='',max_length=80)
 moduleName:str=Field(min_length=1,max_length=200)
 sessionType:Literal['Lecture','Practical','Discussion','Seminar','Closure']='Practical'
 instructorInitials:str=Field(default='',max_length=40)
 isRescheduled:bool=False
 specificDate:date|None=None
 validFrom:date|None=None
 validUntil:date|None=None

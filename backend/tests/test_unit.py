import unittest
from datetime import date,time
from uuid import uuid4
from pydantic import ValidationError
from app.domain import overlaps,applies,sessions_overlap,peak_seats,interval
from app.passwords import hash_password,verify_password
from app.models import BookingInput,Login,FacilityInput,SessionInput,UserInput

class SchedulingRules(unittest.TestCase):
 def test_adjacent_intervals_do_not_overlap(self):self.assertFalse(overlaps(time(8),time(9),time(9),time(10)))
 def test_overlapping_intervals(self):self.assertTrue(overlaps(time(8),time(10),time(9),time(11)))
 def test_peak_capacity_handles_adjacent_reservations(self):
  rows=[dict(start_time=time(8),end_time=time(9),seats_requested=1),dict(start_time=time(9),end_time=time(10),seats_requested=1)]
  self.assertEqual(peak_seats(rows,time(8),time(10)),1)
 def test_peak_capacity_sums_concurrent_seats(self):
  rows=[dict(start_time=time(8),end_time=time(10),seats_requested=2),dict(start_time=time(9),end_time=time(11),seats_requested=3)]
  self.assertEqual(peak_seats(rows,time(8),time(11)),5)
 def test_weekly_timetable_respects_semester_boundaries(self):
  s=dict(day_of_week='Monday',valid_from=date(2026,11,1),valid_until=date(2026,12,31))
  self.assertTrue(applies(s,date(2026,11,2)));self.assertFalse(applies(s,date(2027,1,4)));self.assertFalse(applies(s,date(2026,11,8)))
 def test_specific_session_does_not_repeat(self):
  s=dict(specific_date=date(2026,11,2));self.assertTrue(applies(s,date(2026,11,2)));self.assertFalse(applies(s,date(2026,11,9)))
 def test_disjoint_semesters_do_not_conflict(self):
  a=dict(day_of_week='Monday',valid_from=date(2026,1,1),valid_until=date(2026,6,1),start_time=time(8),end_time=time(10));b={**a,'valid_from':date(2026,7,1),'valid_until':date(2026,12,1)}
  self.assertFalse(sessions_overlap(a,b))
 def test_weekly_and_specific_session_conflict(self):
  a=dict(day_of_week='Monday',valid_from=date(2026,1,1),valid_until=date(2026,12,31),start_time=time(8),end_time=time(10));b=dict(specific_date=date(2026,11,2),start_time=time(9),end_time=time(11))
  self.assertTrue(sessions_overlap(a,b));b['specific_date']=date(2026,11,3);self.assertFalse(sessions_overlap(a,b))
 def test_reversed_times_fail(self):
  with self.assertRaises(ValueError):interval(date(2099,1,1),time(10),time(9))
 def test_past_booking_fails(self):
  with self.assertRaises(ValueError):interval(date(2020,1,1),time(9),time(10))

class PasswordRules(unittest.TestCase):
 def test_password_is_hashed_with_independent_salts(self):
  first=hash_password('Strong-Account-Password!');second=hash_password('Strong-Account-Password!')
  self.assertNotEqual(first,second);self.assertNotIn('Strong-Account-Password!',first);self.assertTrue(verify_password('Strong-Account-Password!',first));self.assertFalse(verify_password('wrong',first))
 def test_empty_and_malformed_hashes_fail(self):self.assertFalse(verify_password('','invalid'))
 def test_password_whitespace_is_preserved(self):
  p=Login(username='  student  ',password='  secret  ',role='STUDENT');self.assertEqual(p.username,'student');self.assertEqual(p.password,'  secret  ')

class InputValidation(unittest.TestCase):
 def test_invalid_date_rejected(self):
  with self.assertRaises(ValidationError):BookingInput(facilityId=uuid4(),date='2099-02-30',startTime='09:00',endTime='10:00',purpose='work')
 def test_client_cannot_supply_approval_status(self):
  with self.assertRaises(ValidationError):BookingInput(facilityId=uuid4(),date='2099-01-01',startTime='09:00',endTime='10:00',purpose='work',status='APPROVED')
 def test_capacity_has_bounds(self):
  with self.assertRaises(ValidationError):FacilityInput(name='Lab',code='L1',type='LAB',capacity=0,building='A')
 def test_blank_purpose_rejected(self):
  with self.assertRaises(ValidationError):BookingInput(facilityId=uuid4(),date='2099-01-01',startTime='09:00',endTime='10:00',purpose='   ')
 def test_timezone_suffixed_booking_time_rejected(self):
  with self.assertRaises(ValidationError):BookingInput(facilityId=uuid4(),date='2099-01-01',startTime='09:00+00:00',endTime='10:00',purpose='work')
 def test_invalid_roles_rejected(self):
  with self.assertRaises(ValidationError):Login(username='a',password='a',role='SUPERUSER')

if __name__=='__main__':unittest.main()

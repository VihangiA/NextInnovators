import base64,hashlib,hmac,secrets

ITERATIONS=600000

def hash_password(password):
 salt=secrets.token_bytes(16)
 digest=hashlib.pbkdf2_hmac('sha256',password.encode(),salt,ITERATIONS)
 return f'pbkdf2_sha256${ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}'

def verify_password(password,encoded):
 try:
  algorithm,iterations,salt,expected=encoded.split('$')
  if algorithm!='pbkdf2_sha256':return False
  digest=hashlib.pbkdf2_hmac('sha256',password.encode(),base64.b64decode(salt),int(iterations))
  return hmac.compare_digest(digest,base64.b64decode(expected))
 except (ValueError,TypeError):return False


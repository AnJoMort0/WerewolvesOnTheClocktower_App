"""Disposable LOCAL validation only. Requires the local wotct_phase7 Docker DB.
Run: python supabase/manual/gameplay-overhaul/test-production-acls.py
Creates a new database; never connects to a hosted project. No existing DB is dropped.
"""
from pathlib import Path
import subprocess
import uuid

root = Path(__file__).resolve().parents[3]
database = 'acl_fixture_' + uuid.uuid4().hex[:12]

def sql(db, body):
    result = subprocess.run(['docker', 'exec', '-i', 'supabase_db_wotct_phase7',
        'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', db],
        input=body, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stdout

sql('postgres', 'CREATE DATABASE ' + database + ';')
migrations = sorted((root / 'supabase/migrations').glob('*.sql'))
sql(database, 'CREATE PUBLICATION supabase_realtime;\n' + '\n'.join(p.read_text(encoding='utf-8') for p in migrations[:5]))
sql(database, '''
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.rooms, public.players FROM service_role;
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.rooms, public.players TO service_role;
GRANT SELECT, INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
  ON public.gm_checkpoints TO service_role;
REVOKE DELETE ON public.gm_checkpoints FROM service_role;
''')
snapshot = """SELECT jsonb_agg(jsonb_build_array(c.relname,c.relacl) ORDER BY c.relname)
FROM pg_class c WHERE c.oid IN ('public.rooms'::regclass,'public.players'::regclass,'public.gm_checkpoints'::regclass);"""
before = sql(database, snapshot)
pack = Path(__file__).parent
for attempt in range(2):
    sql(database, (pack / '02-upgrade.sql').read_text(encoding='utf-8'))
    verification = sql(database, (pack / '03-verify.sql').read_text(encoding='utf-8'))
    assert 'FAIL' not in verification, verification
    assert sql(database, snapshot) == before, 'Table ACLs changed'
for test in sorted((root / 'supabase/tests').glob('*.sql')):
    sql(database, test.read_text(encoding='utf-8'))
print('PASS: production ACL fixture, upgrade, rerun, verification, unchanged table ACLs and three anon RPC suites; database=' + database)

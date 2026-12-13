"""Simulate issuer outages without HTTP or writes to the published records."""
import datetime
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('periods', Path(__file__).with_name('refresh-sheet-periods.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
isin = 'TEST00000001'
stamp = datetime.date.today()
before = dict(asOf=str(stamp - datetime.timedelta(days=30)), currency='EUR', values=[1, 2, 3])
with tempfile.TemporaryDirectory() as tmp:
    mod.OUT = Path(tmp) / 'data.json'
    mod.OUT.write_text(json.dumps({isin:before}))
    sys.argv = ['test', '--apply', '--tracked']
    def fetch(args, **kwargs):
        if args[0]=='node':
            return json.dumps([[isin,'iShares','EUR','https://example.invalid/']]).encode()
        if status:
            raise subprocess.CalledProcessError(22, 'curl', stderr=str(status))
        return raw
    with patch.object(subprocess,'check_output',fetch):
        raw = b''
        for status in (403,429,503,0):
            try:
                mod.main()
                raise AssertionError('Expected incident')
            except SystemExit:
                assert json.loads(mod.OUT.read_text())[isin]==before
        raw = b'fixture'
        with patch.object(mod,'extract',return_value=(stamp,[0,3,-2])):
            mod.main()
            recovered=mod.OUT.read_bytes()
            assert json.loads(recovered)[isin]['values']==[0,3,-2]
            mod.main()
            assert mod.OUT.read_bytes()==recovered
        for observation,values in ((stamp,[0,3,7]),(stamp,[None,3,-2]),(stamp-datetime.timedelta(days=63),[1,2,3])):
            with patch.object(mod,'extract',return_value=(observation,values)):
                try:
                    mod.main()
                    raise AssertionError('Unexpected replacement')
                except SystemExit:
                    assert mod.OUT.read_bytes()==recovered
        mod.OUT.write_text(json.dumps({isin:before}))
        def concurrent(*args):
            mod.OUT.write_bytes(recovered)
            return stamp,[4,3,-2]
        with patch.object(mod,'extract',side_effect=concurrent):
            try:
                mod.main()
                raise AssertionError('Concurrent observation overwritten')
            except RuntimeError as error:
                assert 'concurrente' in str(error)
                assert mod.OUT.read_bytes()==recovered
print('403, 429, 503, empty, stale, conflict, recovery and replay OK')

# Missing French table flag, explicit statement and contradiction on the same share.
spec = importlib.util.spec_from_file_location('pea', Path(__file__).with_name('refresh-sheet-pea.py'))
pea = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pea)
statement = "Le fonds a l'intention de conserver en permanence son statut de fonds éligible au Plan d’Épargne en Actions (PEA)."
def blackrock(flag, objective=''):
    return ('<meta charset="utf-8"><div class="col-isin"><span class="data">'+isin+
            '</span></div><div class="col-peaFlag"><span class="data">'+flag+'</span></div>'+objective).encode()
assert pea.read(isin,'iShares',blackrock('-')) is None
assert pea.read(isin,'iShares',blackrock('-',statement))['eligible'] is True
assert pea.read(isin,'iShares',blackrock('Non',statement))['eligible'] is None
assert pea.read(isin,'iShares',blackrock('Non'))['eligible'] is False
try:
    pea.read('TEST00000002','iShares',blackrock('-',statement))
    raise AssertionError('Another share accepted')
except ValueError:
    pass

"""Read-only data comparison and negative generator probes using throwaway copies."""
import csv, json, pathlib, tempfile, subprocess, sys, copy, collections
root=pathlib.Path(sys.argv[1]).resolve(); d=root/'docs/story'
def rows(n):
    with (d/n).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
s=rows('HANKY-Cues.csv'); m=json.loads((d/'HANKY-Cue-Manifest.json').read_text()); rec=rows('HANKY-Opnamelijst.csv')
by={r['id']:r for r in s}
assert len(s)==len(by)
for label, rs, full in [('manifest',m['cues'],True),('recording list',rec,False)]:
    ids=[r['id'] for r in rs]
    assert len(set(ids))==len(ids) and all(i in by for i in ids)
    if full: assert set(ids)==set(by)
    assert all(r==by[r['id']] for r in rs)
    print(f'PASS {label}: {len(rs)} rows, unique, all fields match canonical CSV')
print('INFO',len(rec),'recording candidates, not required audio assets')
assert all(c['id'] in by for c in m['cues'])
before=(root/'game/cues.js').read_bytes()
with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
    p=pathlib.Path(tmp)
    def check(label,manifest=None,sheet=None,expected=0):
        mf=p/'manifest.json'; sf=p/'sheet.csv'
        mf.write_text(json.dumps(m if manifest is None else manifest))
        sf.write_text((d/'HANKY-Cues.csv').read_text(encoding='utf-8-sig') if sheet is None else sheet)
        r=subprocess.run(['node',str(root/'tools/cues.js'),'--check','--manifest='+str(mf),'--sheet='+str(sf)],capture_output=True,text=True)
        status='PASS' if (r.returncode==0)==(expected==0) else 'GAP'
        print(f'{status} {label}: exit={r.returncode}; expected {"accept" if expected==0 else "reject"}; {r.stdout.strip()}')
    check('unchanged copies')
    q=copy.deepcopy(m);q['revision']='invalid-test-version';check('changed manifest revision',q,expected=1)
    q=copy.deepcopy(m);q['cues'][0]['english']='deliberately wrong text';check('manifest-only altered English',q,expected=1)
    q=copy.deepcopy(m);q['cues'][0]['id']='bad id';check('manifest-only invalid ID',q,expected=1)
    orig=(d/'HANKY-Cues.csv').read_text(encoding='utf-8-sig');check('canonical invalid ID',sheet=orig.replace(',M00_H01,',',bad id,',1),expected=1)
    q=copy.deepcopy(m);q['sequences']['DJ']['order'].append('NOPE_H99');check('dangling sequence ID',q,expected=1)
assert (root/'game/cues.js').read_bytes()==before
print('PASS generated game/cues.js unchanged')

"""V64 compiled Worker on a disposable same origin, then this release.
Pass the path of a trusted V64 source tree including its original dist.
Optional second argument supplies a trusted V64 area file to import.
There are no live requests, claims or user files in the test fixture.
"""
import importlib,sys,json
from pathlib import Path
import browser as h

geo=importlib.import_module('geographic-browser')
old=importlib.import_module('upgrade-browser')
j,m=geo.journey,geo.mobile

def run(base):
    b=geo.launch()
    h.worker=old.worker_at(base)
    s=m.profile(b,True,True)
    def reopen():
        s.p.close()
        s.new_tab()
        s.p.set_default_timeout(120000)
        s.p.set_viewport_size(dict(width=390,height=594))
        s.main('/?qa=owner')
    try:
        s.main('/?qa=owner')
        s.click('#buildMode')
        s.at('#placeMarks button.map-label').first.wait_for()
        m.wait_map(s)
        s.at('#findAddress').fill(geo.road_pin)
        s.click(s.at('#findResults button').first)
        s.at('#kitButton:enabled').wait_for()
        s.click('#kitButton')
        s.at('#downloadAgain').wait_for()
        data=j.download(s,'#downloadAgain')
        raw,site=j.finish(data)
        assert not site['selection'].get('block','').startswith('ug1:')
        assert site['ring']==j.values(s)[0]['ring']
        h.log('PASS issued previous kit, exact original outline',len(data),j.digest(data))
        # Close and reopen before uploading the file. The previous Worker
        # validates it and saves a real playable draft in this origin.
        reopen()
        j.resume(s,'downloaded')
        assert j.download(s,'#downloadAgain')==data
        m.preview(s,raw,site)
        prior=j.values(s)
        s.p.close()
        h.worker.close()
        h.worker=h.Worker()
        s.new_tab()
        s.p.set_viewport_size(dict(width=390,height=594))
        s.main('/?qa=owner')
        j.resume(s,'return')
        after=j.values(s)
        assert sorted(prior,key=lambda r:r['id'])==sorted(after,key=lambda r:r['id'])
        s.shot('previous-release',False)
        s.click('#confirmPreview')
        j.play(s)
        s.click('#buildBadge')
        assert j.download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
        h.log('PASS candidate resumed same stored legacy package and exact bytes',j.digest(raw))
        m.excluded(s)
        if len(sys.argv)>2:
            raw=Path(sys.argv[2]).read_bytes()
            # Fresh independent import, no map selection or local ZIP.
            s.close()
            s=m.profile(b,False,True)
            s.main('/?qa=owner')
            j.open_build(s)
            s.file('#uploadBuild',raw,'old-area.br.json')
            s.at('#confirmPreview').wait_for()
            h.confirm(s)
            j.play(s)
            s.click('#buildBadge')
            assert j.download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
            m.excluded(s)
            h.log('PASS independent old file import, confirmed first playable frame and original bytes')
    except Exception:
        s.report()
        raise
    finally:
        s.close()
        b.close()
        h.worker.close()
if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        run(Path(sys.argv[1]).resolve())

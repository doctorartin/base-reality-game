// Capability material is added at export time only. The offline viewer,
// START, manifest, public source and cross-browser link contain no secret.
import {decode} from './delivery-protocol.js'

export function addSender(files,pass){
  if(!pass)return files
  if(!pass.navigation||pass.version!==2)throw Error('Missing private route.')
  // Keep the initial private key out of every text document. The optional
  // replacement file for an expired pass can be used without repacking.
  const {token,...meta}=pass
  files['delivery.json']=JSON.stringify(meta)
  files['return.key']=decode(token.slice(4))
  files['deliver.py']=sender
  return files
}

// Only the final checked file is eligible. Control redirects and use bounded
// HTTPS. No capability in argv, stdout, tracebacks, redirects or telemetry.
const sender=String.raw`"""Base Reality · optional, private, expiring delivery. Python 3 and the kit’s Node runtime."""
import base64, hashlib, json, os, re, sys, time, subprocess, urllib.request, urllib.error
from pathlib import Path

class StopRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def require(ok):
    if not ok:
        raise ValueError()

def read_file(path,cap):
    p=Path(path)
    require(p.parent==Path('.') and not p.is_symlink() and 0<p.stat().st_size<=cap)
    return p.read_bytes()

# Use the same Node runtime as the verifier. Only a public key and signature
# leave this process. No secret in the command, environment or network.
def sign(d,stage,scope,data):
    statement=['br-delivery-v1','POST',d['origin'],'/api/creator/receive',scope,stage,hashlib.sha256(data).hexdigest()]
    program="""
    const c=require('node:crypto'),fs=require('node:fs')
    const [der,statement]=JSON.parse(fs.readFileSync(0,'utf8'))
    const key=c.createPrivateKey({key:Buffer.from(der,'base64'),format:'der',type:'pkcs8'})
    const pk=c.createPublicKey(key).export({format:'jwk'})
    if(pk.kty!=='EC'||pk.crv!=='P-256')process.exit(1)
    const raw=Buffer.concat([Buffer.of(4),Buffer.from(pk.x,'base64url'),Buffer.from(pk.y,'base64url')])
    const proof=c.sign('sha256',Buffer.from(JSON.stringify(statement)),{key,dsaEncoding:'ieee-p1363'})
    process.stdout.write(JSON.stringify([raw.toString('base64'),proof.toString('base64')]))
    """
    result=subprocess.run(['node','--input-type=commonjs','-e',program],
                          input=json.dumps([d['token'][4:],statement]).encode(),capture_output=True,timeout=12,check=True)
    return json.loads(result.stdout)

def digest(value):
    return hashlib.sha256(value).hexdigest()

def compact(items):
    return json.dumps(items,ensure_ascii=False,separators=(',',':')).encode()

def clock():
    return int(time.time()*1000)

def send(recovery):
    require(len(sys.argv)>=2)
    stage=sys.argv[1]
    require(stage in ('status','started','checking','progress','deliver'))
    m=json.loads(read_file('manifest.json',200000))
    require(m['format']=='base-reality.build/1' and m['mode']=='single' and len(m['parts'])==1)
    part=m['parts'][0]
    b=part['basis']
    policy=m['delivery']
    home=policy['origin']
    require(home in ('https://playbasereality.com','https://base-reality-hud.claynoodle64.chatgpt.site'))
    require(policy['enabled'] is True and policy['publication'] is False and policy['version']==2)
    nav=policy['navigation']
    require(re.fullmatch('[a-f0-9]{32}[.][a-f0-9]{64}',nav))
    require(policy['importUrl']==home+'/?create=area#br-import-'+nav and policy['homeUrl']==home+'/')
    base=digest(compact(['return-1',part['pin'],part['selection']['block'],0,
        b['source'],b['renderer'],b['schema']]))
    scope=digest(compact(['return-2',base,nav,policy['progress'],home]))
    require(policy['scope']==scope)
    d=json.loads(read_file('delivery.json',1800))
    require(d['origin']==home and d['version']==2 and d['navigation']==nav and 'token' not in d)
    require(d['scope']==scope and d['reporting'] is policy['progress'] and d['expires']==policy['expires'])
    key=read_file('return.key',320)
    if key.startswith(b'BRR2'):
        import struct
        require(len(key)>45 and key[12] in (0,1))
        d.update(expires=int(struct.unpack('>d',key[4:12])[0]),reporting=bool(key[12]),scope=key[13:45].hex())
        key=key[45:]
    require(d['reporting'] is False or (policy['progress'] is True and d['reporting'] is True))
    scope=digest(compact(['return-2',base,nav,d['reporting'],home]))
    require(d['scope']==scope)
    if stage=='status':
        print('Private delivery enabled for this checked kit. Destination '+home+'. Publication permission: none.')
        print('Reports and private return require HTTPS POST to this destination. If blocked, continue locally and provide the file and import link.')
        print('Progress preference: '+('enabled' if d['reporting'] else 'disabled')+'.')
        left=(int(d['expires'])-clock())//60000
        print(('Local pass expired.' if left<0 else 'Local window: about '+str(left)+' min remaining.')+
              ' Offline status only. Revocation and server availability are not verified.')
        if left>=0 and d['reporting']:
            print('No report sent by status. On an authorized build run node start.mjs --report-start once before modelling. Send the same estimate before every percentage in chat unless opted out or blocked.')
        return
    if stage=='deliver':
        require(len(sys.argv)==2)
        # Local validation follows the package contract (1 MiB). Only a
        # checked file within the smaller private limit may leave this ZIP.
        data=read_file(m['output'],1048576)
        require(data==read_file('place.br.json',1048576) and digest(data)==read_file('checked.sha256',64).decode())
        result=json.loads(data)
        for field in ('basis','selection','pin','format'):
            require(result[field]==part[field])
        require('update' not in result and result['play']['autoActivities'] is False)
        require(m['output'].endswith('.br.json'))
        # A failed request should still leave the AI with usable, checked
        # handoff links. Never take the destination from an error response.
        recovery.extend([policy['importUrl'],policy['homeUrl']])
        if len(data)>262144:
            print('Checked file exceeds the 256 KiB private return limit. No file was sent. Keep the complete area.')
            fallback(recovery)
            sys.exit(1)
    if d['expires']<=clock():
        print('Pass expired. Use manual upload or a replacement for this kit.')
        if recovery:
            fallback(recovery)
        sys.exit(1)
    if stage!='deliver':
        if not d['reporting']:
            print('Progress disabled. Continue locally.')
            return
        if stage=='progress':
            require(len(sys.argv)==7)
            phase,pct,elapsed,left,confidence=sys.argv[2:]
            require(phase in ('started','researching','planning','modelling','detailing','interactions',
                              'rendering','testing','refining','validating','delivering'))
            require(confidence in ('low','medium','high'))
            remaining=None if left=='unknown' else int(left)
            require(remaining is None or 0<=remaining<=1440)
            require(0<=int(pct)<=100 and 0<=int(elapsed)<=86400)
            data=compact(dict(stage=stage,phase=phase,percent=int(pct),elapsedSeconds=int(elapsed),
                              minutes=remaining,confidence=confidence,at=clock()))
        else:
            require(len(sys.argv)==2)
            data=compact(dict(stage=stage))
    d['token']='brw_'+base64.b64encode(key).decode()
    require(re.fullmatch('brw_[a-zA-Z0-9+/]{120,260}={0,2}',d['token']))
    sender,proof=sign(d,stage,scope,data)
    r=urllib.request.Request(home+'/api/creator/receive',data=data,method='POST')
    for k,v in [('Content-Type','application/json'),('X-BR-Sender',sender),('X-BR-Signature',proof),
                ('X-BR-Stage',stage),('X-BR-Scope',scope)]:
        r.add_unredirected_header(k,v)
    if stage=='deliver' and d['reporting']:
        # Bind 100% to these exact checked bytes. One request commits the
        # completion and the private file together, even on a quick build.
        _,complete=sign(d,'complete-100',scope,data)
        r.add_unredirected_header('X-BR-Completion','100.'+complete)
    with urllib.request.build_opener(StopRedirect).open(r,timeout=16) as response:
        raw=response.read(1537)
        require(response.status==200 and len(raw)<=1536)
        answer=json.loads(raw)
    if stage!='deliver':
        require(answer==dict(ok=True) and answer['ok'] is True)
        print('Report acknowledged.',stage)
        if stage=='progress':
            print(str(int(pct))+'% · '+str(int(elapsed))+' seconds elapsed · '+
                  ('remaining time unknown' if remaining is None else str(remaining)+' minutes left'))
        print('Use the same figures in chat. Before each new chat percentage send python3 deliver.py progress PHASE PERCENT ELAPSED_SECONDS MINUTES_LEFT CONFIDENCE per PROGRESS.md unless opted out or blocked.')
        print('Reporting alone sends no file. Finish an authorized build with node start.mjs finish --return. Reply with only the verified preview link on success.')
        return
    checksum=digest(data)
    stamp=digest(('receipt-2|'+nav+'|'+checksum).encode())
    preview=home+'/?create=area#br-preview-'+nav+'/'+stamp
    require(answer==dict(ok=True,version=2,status='accepted',checksum=checksum,previewUrl=preview,
                         homeUrl=home+'/',requiresOriginalBrowser=True,published=False))
    require(answer['ok'] is True and answer['published'] is False and answer['requiresOriginalBrowser'] is True)
    print('[Open your Base Reality preview]('+preview+')')

def fallback(links):
    if links:
        print('Attach the checked .br.json backup. Ask the builder to open this link and upload that file.')
        print('[Import your checked file]('+links[0]+')')
    else:
        print('Continue locally. Keep the verified .br.json and use the import link from node start.mjs finish if needed.')

if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parent)
    recovery=[]
    try:
        send(recovery)
    except Exception as e:
        if isinstance(e,urllib.error.HTTPError):
            reason={
                401:'This destination requires private access. Use manual upload.',
                403:'Access was denied or the pass ended. Respect any opt-out.',
                409:'Build, place or report changed. Check the latest state in the original browser.',
                413:'File too large for this pass. Use manual upload.',
                422:'Check the package or report in the original project.',
                429:'Request limit reached. Continue locally.'
            }.get(e.code,'The game did not confirm this request.')
            print('HTTP '+str(e.code)+'. '+reason+' Do not retry denied access.')
        elif isinstance(e,(urllib.error.URLError,TimeoutError,ConnectionError)):
            print('Connection unavailable or interrupted. Private receipt unconfirmed.')
        else:
            print('Could not verify the pass, checked file or receipt. Do not retry invalid data.')
        fallback(recovery)
        sys.exit(1)
`

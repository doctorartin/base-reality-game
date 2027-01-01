// Capability material is added at export time only. The offline viewer,
// START, manifest, public source and cross-browser link contain no secret.
export function addSender(files,pass){
  if(!pass)return files
  files['delivery.json']=JSON.stringify(pass)
  files['deliver.py']=sender
  const welcome='## Optional private return · approved by the builder\n'+
    'This kit includes a short-lived write-only pass. Keep the ZIP private. Never display delivery.json, forward the pass, send it to other hosts, paste it into chat or put it in a URL. Never request account credentials or elevated network permissions. '+
    'Say “I can also try sending the checked file to your private preview.” This is optional. Still give one downloadable file even if sending works.\n\n'+
    'After the welcome, when you actually begin, run \x60python3 deliver.py started\x60 once. Before verifying, run \x60python3 deliver.py checking\x60 once. '+
    'After \x60node start.mjs finish\x60 succeeds, run \x60python3 deliver.py deliver\x60. A receipt means the server accepted the file, not that anyone opened or published it. Ask the builder to return to the original browser and review it. '+
    'If any return command fails, continue with the downloadable file and manual upload. Do not retry a denied request. No progress can be sent if this environment lacks network access. '+
    'If the builder provides a replacement delivery.json, replace just that file and resend the same checked output. No remodeling is needed.'
  files['START.md']=files['START.md'].replace('## Build and return',welcome+'\n\n## Build and return')
  return files
}

// Only the final checked file is eligible. Control redirects and use bounded
// HTTPS. No capability in argv, stdout, tracebacks, redirects or telemetry.
const sender=String.raw`"""Base Reality · optional, private, expiring delivery. Python 3 and the kit’s Node runtime."""
import hashlib, json, os, re, sys, subprocess, urllib.request, urllib.error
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

def send():
    require(len(sys.argv)==2)
    stage=sys.argv[1]
    require(stage in ('started','checking','deliver'))
    m=json.loads(read_file('manifest.json',200000))
    require(m['format']=='base-reality.build/1' and m['mode']=='single' and len(m['parts'])==1)
    part=m['parts'][0]
    b=part['basis']
    scope=hashlib.sha256(json.dumps(['return-1',part['pin'],part['selection']['block'],0,
        b['source'],b['renderer'],b['schema']],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    d=json.loads(read_file('delivery.json',1200))
    require(d['origin'] in ('https://playbasereality.com','https://base-reality-hud.claynoodle64.chatgpt.site'))
    require(d['scope']==scope and re.fullmatch('brw_[a-zA-Z0-9+/]{120,260}={0,2}',d['token']))
    if stage=='deliver':
        data=read_file(m['output'],262144)
        require(data==read_file('place.br.json',262144))
        result=json.loads(data)
        for key in ('basis','selection','pin','format'):
            require(result[key]==part[key])
        require('update' not in result and result['play']['autoActivities'] is False)
        # Deliver the verifier's exact output, never another JSON file.
        require(m['output'].endswith('.br.json'))
    else:
        data=json.dumps(dict(stage=stage)).encode()
    sender,proof=sign(d,stage,scope,data)
    r=urllib.request.Request(d['origin']+'/api/creator/receive',data=data,method='POST')
    for k,v in [('Content-Type','application/json'),('X-BR-Sender',sender),('X-BR-Signature',proof),
                ('X-BR-Stage',stage),('X-BR-Scope',scope)]:
        r.add_unredirected_header(k,v)
    with urllib.request.build_opener(StopRedirect).open(r,timeout=16) as response:
        require(response.status==200 and json.loads(response.read(96))==dict(ok=True))
    print('Private file accepted. Return to this kit in the originating browser to review. Still attach the file.' if stage=='deliver'
          else 'Real milestone acknowledged. Continue working and attach the final file.')

if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parent)
    try:
        send()
    except Exception as e:
        if isinstance(e,urllib.error.HTTPError) and 400<=e.code<600:
            print('Return declined (HTTP '+str(e.code)+'). Do not retry denied access.')
        print('No confirmed receipt. Continue offline and attach the verified .br.json for manual upload.')
        sys.exit(1)
`

import {good,mischief,pairs} from './play-rules.js'
export const compiler=String.raw`"""Portable original street mesh compiler. No external dependencies."""
from math import sin,cos,pi,hypot,dist,radians
import base64,struct,random,json
from pathlib import Path
from collections import defaultdict

def compile_art(details,rings,facades,entries,post=False):
    batches=defaultdict(bytearray)
    encode=lambda raw:base64.b64encode(raw).decode('ascii')
    rgb=lambda c:bytes.fromhex(c.removeprefix('#'))
    pixels={}
    def texture(name,n,paint):
        pixels[name]=[n,encode(b''.join(paint(x,y) for y in range(n) for x in range(n)))]
    def face(points,col,tex='solid',uv=None):
        uv=uv or ((0,0),(1,0),(1,1),(0,1))
        buf=batches[tex]
        for j in range(2,len(points)):
            for i in (0,j-1,j):
                buf.extend(struct.pack('<5f',*points[i],*uv[i])+rgb(col))
    white='#FFFFFF'
    rng=random.Random(json.dumps(details,sort_keys=True))
    def surface(kind):
        if kind in pixels:return
        def pixel(x,y):
            w,h={'setts':(16,16),'slabs':(64,32),'brick':(32,10.66667),'drain':(16,64),'tactile':(16,16),'asphalt':(128,128)}[kind]
            u,v=x+w*.5*(int(y/h)%2),y%h
            light=220+int(rng.gauss(0,8))
            if kind=='asphalt':light=218+int(rng.gauss(0,14))
            elif kind=='drain':light=65 if 3<u%w<w-3 and 6<v<h-6 else 200
            elif kind=='tactile':
                d=hypot(u%w-8,v-8)
                if d<5:light=250 if v<8 else 144
            else:
                light+=int(12*sin(int(u//w)*54+int(y//h)*43))
                edge=min(u%w,w-u%w,v,h-v)
                if edge<1: light=247 if kind=='brick' else 120
                elif edge<2:light+=18
            return bytes([max(0,min(255,light))])*3
        texture(kind,128,pixel)
    for i,tile in enumerate(details['tiles']):
        def draw(x,y):
            u,v=(x+.5)*100/128,100-(y+.5)*100/128
            c=tile['base']
            for tint,pts in tile['polygons']:
                if sum((a[1]>v)!=(b[1]>v) and u<a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]) for a,b in zip(pts,pts[1:]+pts[:1]))%2:c=tint
            return rgb(c)
        texture('tile'+str(i),128,draw)
    def frame(p,deg):
        a=radians(deg)
        return lambda u,y,v:[p[0]+cos(a)*u+sin(a)*v,y,p[1]-sin(a)*u+cos(a)*v]
    def box(at,x,y,z,w,h,d,col,tilt=0):
        a=radians(tilt)
        p=[at(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+k) for k in (-d/2,d/2) for v in (-h/2,h/2) for u in (-w/2,w/2)]
        for q in [[0,2,3,1],[4,5,7,6],[1,3,7,5],[0,4,6,2],[0,1,5,4],[2,6,7,3]]:face([p[i] for i in q],col)
    buttons=[]
    def prop(raw,name,tap,double):
        if raw:buttons.append(['solid',encode(raw),dict(name=name,tap=tap,double=double,message='')])
    for mesh in details['assets']:
        keep=batches['solid'];batches['solid']=bytearray()
        at=frame(mesh['at'],mesh['yaw'])
        for x,y,z,w,h,d,tilt,col in mesh['parts']:box(at,x,y,z,w,h,d,col,tilt)
        prop(batches['solid'],'Street fixture','polish','rattle')
        batches['solid']=keep
    for o in details['objects']:
        at=frame(o['at'],o['yaw'])
        h,w,k=o['height'],o['width'],o['kind']
        metal='#737F82'
        # Keep each prop's triangles separate from buildings and paving.
        keep=batches['solid'];batches['solid']=bytearray()
        if k=='rail':
            for j in range(9):box(at,(j/8-.5)*w,h/2,0,.043,h,.045,metal)
            for y in (.16,h):box(at,0,y,0,w,.066,.073,metal)
            prop(batches['solid'],'Railing','drum','kick')
            batches['solid']=keep
            continue
        if k=='bollard':
            box(at,0,h/2,0,w,h,w,metal);box(at,0,h*.8,0,w+.01,.092,w+.01,white)
            prop(batches['solid'],'Mooring post','sit','slam')
            batches['solid']=keep
            continue
        box(at,0,h*.49,-.13,.089,h*.98,.09,metal)
        prop(batches['solid'],'Street pole','spin','slam')
        batches['solid']=keep
        if k=='signal':
            # Each pole has hooded pedestrian lanterns, opposing faces and its own push box.
            for key in ('halt','walk','waitlamp','stoplamp','golamp'):
                if key not in pixels:texture(key,32,lambda x,y:bytes([244 if (x+y)%3 else 186])*3)
            def disc(x,y,z,r,col,key='solid',side=1):
                face([at(x+r*sin(t*pi/10),y+r*cos(t*pi/10),side*z-.13) for t in range(20)],col,key,[(.5+.5*sin(t*pi/10),.5+.5*cos(t*pi/10)) for t in range(20)])
            for j in range(12):
                a=j*pi/6;b=a+pi/6
                face([at(.070*cos(t),y,.070*sin(t)-.13) for t,y in [(a,0),(b,0),(b,h),(a,h)]],['#9DAEB3','#CDD4D3','#B2BDBD'][j//4])
            for side in (-1,1):
                for y in (h-.09,h-.73):box(at,0,y,.13*side-.13,.075,.062,.28,'#B3BEC2')
                box(at,0,h-.42,.25*side-.13,.36,.78,.17,'#243038')
                for i,key in enumerate(('halt','walk')):
                    cy=h-.24-i*.35
                    disc(0,cy,.34,.154,'#0C171C','solid',side)
                    disc(0,cy+.082,.347,.025,white,key,side)
                    def stroke(x,y,X,Y,r):
                        m=hypot(X-x,Y-y)
                        a,b=(Y-y)*r/m,(x-X)*r/m
                        face([at(u,cy+v,.35*side-.13) for u,v in [(x-a,y-b),(x+a,y+b),(X+a,Y+b),(X-a,Y-b)]],white,key)
                    stroke(0,.045,0,-.021,.02)
                    for s in (-1,1):
                        stroke(.009*s,-.015,s*(.064 if i else .018),-.105,.013)
                        stroke(.01*s,.035,s*(.08 if i else .043),(.022*s if i else -.026),.011)
                    for j in range(10):
                        a,b=j*pi/10,(j+1)*pi/10
                        face([at(.164*cos(t),cy+.164*sin(t),side*d-.13) for t,d in [(a,.329),(b,.329),(b,.48),(a,.48)]],'#293639')
            # Side-mounted motor signal.
            car=frame(o['at'],o['yaw']+90)
            box(car,0,h-.46,.08,.28,.84,.18,'#222C35')
            for j,key in enumerate(('stoplamp','waitlamp','golamp')):
                y=h-.19-j*.27
                face([car(.11*sin(t*pi/10),y+.11*cos(t*pi/10),.173) for t in range(20)],white,key,[(0,0)]*20)
                for step in range(12):
                    a,b=step*pi/12,(step+1)*pi/12
                    face([car(.124*cos(t),y+.124*sin(t),d) for t,d in [(a,.168),(b,.168),(b,.308),(a,.308)]],'#232D36')
            static=batches['solid'];batches['solid']=bytearray()
            box(at,0,1.08,-.003,.198,.355,.183,'#E8AC38')
            box(at,0,1.08,.096,.178,.33,.024,'#EBE9D1')
            box(at,0,1.085,.112,.152,.314,.016,'#154D7A')
            disc(0,1.04,.253,.063,'#DFE6DE')
            disc(0,1.04,.259,.051,'#41494C')
            disc(0,1.04,.264,.04,'#B9C9C6')
            for x in (-.06,.06):
                for y in (.95,1.22):disc(x,y,.254,.006,'#C6BDA8')
            for x in (-.036,0,.036):box(at,x,1.141,.124,.021,.01,.006,'#E8BB51')
            box(at,0,1.19,.125,.076,.012,.007,white)
            for s in (-1,1):box(at,.03,1.19+s*.012,.127,.038,.011,.006,white,s*-42)
            buttons.append(['solid',encode(batches['solid']),dict(name='Pedestrian crossing',tap='request',double='chime',message='Walk requested')])
            batches['solid']=static
            continue
        cy=h-w*.5
        for f in [-.31,.31]:box(at,0,cy+w*f,-.055,w*.94,.045,.086,'#A9B2B4')
        if k=='stop':
            for r,col,z in [(.5,white,0),(.46,'#C42B2C',.012)]:
                face([at(w*r*sin((j+.5)*pi/4),cy+w*r*cos((j+.5)*pi/4),z) for j in range(8)],col,uv=[(0,0)]*8)
            # Original block lettering.
            for j,ch in enumerate(['111100111001111','111010010010010','111101101101111','111101111100100']):
                for n,v in enumerate(ch):
                    if v=='1':box(at,(4*j+n%3-7)*w*.045,cy+(2-n//3)*w*.052,.022,w*.046,w*.053,.012,white)
            continue
        box(at,0,cy,0,w,w,.044,'#616D75')
        if k.startswith('panel'):
            face([at(w*u,cy+w*v,.028) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],white,'tile'+k[-1])
        else:
            box(at,0,cy,.027,w*.95,w*.95,.014,'#23599C')
            if k=='crossing':
                face([at(w*u,cy+w*v,.04) for u,v in [(-.44,-.36),(.44,-.36),(0,.41)]],white)
                for x,y,l,a in [(0,.085,.064,0),(0,-.055,.165,-14),(-.057,-.2,.17,-33),(.055,-.2,.17,34),(-.055,-.064,.14,-40),(.057,-.04,.15,62)]:
                    box(at,w*x,cy+y*w,.05,w*.048,w*l,.012,'#193043',a)
            else:
                for u in [-.22,.22]:
                    for j in range(12):
                        a=j*pi/6
                        box(at,w*(u+.155*cos(a)),cy+w*(-.1+.155*sin(a)),.044,w*.03,w*.09,.01,white,j*30)
                for u,v,t in [(0,0,0),(.14,.02,16),(-.14,0,-38),(0,-.1,90)]:box(at,w*u,cy+w*v,.044,.024,w*.29,.011,white,t)
    # Clip each marking in XZ to the authoritative asphalt triangles.
    if post:
        asphalt=json.loads(Path('ground.json').read_text())['road']
    elif rings:
        X,Z=zip(*rings[0]);f=facades[0];axis=f['approach'][-1]
        a,b=(min(X),max(X)) if axis=='X' else (min(Z),max(Z))
        l,r=(a-15,a-7) if f['approach'].startswith('min') else (b+7,b+15)
        corners=[(l,-500),(r,-500),(r,500),(l,500)]
        if axis=='Z':corners=[(z,x) for x,z in corners]
        asphalt=[corners[:3],corners[2:]+corners[:1]]
    def marking(points,c):
        for tri in asphalt:
            poly=points
            for j,(x,z) in enumerate(tri):
                X,Z=tri[(j+1)%3]
                def side(p):return (X-x)*(p[-1]-z)-(Z-z)*(p[0]-x)
                s=1 if side(tri[j-1])>=0 else -1
                cut=[]
                for a,b in zip(poly,poly[1:]+poly[:1]):
                    u,v=side(a)*s,side(b)*s
                    if u>=0:cut.append(a)
                    if (u>=0)!=(v>=0):cut.append([p+(q-p)*u/(u-v) for p,q in zip(a,b)])
                poly=cut
                if len(poly)<3:break
            if len(poly)>=3:face(poly,c,uv=[(0,0)]*len(poly))
    for layer,path in enumerate(details['paths']):
        k,w,c=path['kind'],path['width'],path['color']
        road=k in ('line','dash','zebra','cycle')
        y=(.045 if road else .018)+layer*.00052
        pts=path['path']
        norms=[((b[1]-a[1])/dist(a,b),(a[0]-b[0])/dist(a,b)) for a,b in zip(pts,pts[1:])]
        def normal(i):
            p=norms[max(0,i-1)];q=norms[min(len(norms)-1,i)]
            m=max(.7,1+p[0]*q[0]+p[1]*q[1])
            return [(p[0]+q[0])/m,(p[1]+q[1])/m]
        offset=0
        for i,(a,b) in enumerate(zip(pts,pts[1:])):
            n=dist(a,b)
            def point(u,v):
                t=v/n
                return [(1-t)*(a[0]+u*normal(i)[0])+t*(b[0]+u*normal(i+1)[0]),y,(1-t)*(a[1]+u*normal(i)[1])+t*(b[1]+u*normal(i+1)[1])]
            def strip(l,r,u,v,tex='solid',repeat=1):
                if k in ("zebra","line","dash"):return marking([point(l,u),point(r,u),point(r,v),point(l,v)],c)
                face([point(l,u),point(r,u),point(r,v),point(l,v)],c,tex,[(x/repeat,(offset+z)/repeat) for x,z in [(0,u),(r-l,u),(r-l,v),(0,v)]])
            if k in ('zebra','dash'):
                m=max(1,round(n/(.91 if k=='zebra' else .75)))
                for j in range(m):strip(-w/2,w/2,(j+.18)*n/m,(j+.75)*n/m)
            elif k=='cycle':
                for u0 in [-.29,.29]:
                    for j in range(16):
                        def pt(t,r):return point(w*(u0+r*cos(t*pi/8)),n*.5+w*r*sin(t*pi/8))
                        face([pt(j,.16),pt(j+1,.16),pt(j+1,.19),pt(j,.19)],c)
                for (u,v),(q,r) in [((-.29,0),(-.12,.21)),((-.29,0),(.04,0)),((.04,0),(-.14,.28)),((.04,0),(.18,.22)),((-.11,.19),(.18,.22)),((.29,0),(.12,.34)),((.12,.34),(.23,.34)),((-.22,.28),(-.07,.28))]:
                    a1=.018*w/hypot(q-u,r-v)
                    face([point(x*w+f*(r-v)*a1,n*.5+z*w-f*(q-u)*a1) for x,z,f in [(u,v,1),(q,r,1),(q,r,-1),(u,v,-1)]],c)
            elif k=='line':strip(-w/2,w/2,0,n)
            else:
                if not k.startswith('tile'):surface(k)
                strip(-w/2,w/2,0,n,k,w if k.startswith('tile') else dict(slabs=1.6,setts=1.04,asphalt=2.2,drain=.68,tactile=.54)[k])
            offset+=n
    def tower(pos,c,h,metal):
        def P(x,y,z):return pos(c+x,h+y,z)
        sand,gold,shade,bronze='#DFAC87','#DBB16D','#392826','#895641'
        def belt(lo,hi,r,col,tex='solid'):
            for k in range(4):
                a,b=[(r*cos(t*pi/2)-r*sin(t*pi/2),r*sin(t*pi/2)+r*cos(t*pi/2)-4) for t in [k,k+1]]
                face([P(a[0],lo,a[1]),P(b[0],lo,b[1]),P(b[0],hi,b[1]),P(a[0],hi,a[1])],col,tex,[(0,0),(r,0),(r,(hi-lo)*.5),(0,(hi-lo)*.5)])
        belt(-.35,8.25,4,'#A75743','brick')
        for y,r,col in [(4.6,4.15,bronze),(5.55,4.21,sand),(7.85,4.22,shade),(8.17,4.3,bronze)]:
            belt(y,y+.23,r,col)
        def plate(x,y,w,t,d,col):
            face([P(x+s*w*.5,y+i*t*.5,d) for s,i in [(-1,-1),(1,-1),(1,1),(-1,1)]],col)
        for x in (-3,-1,1,3):
            plate(x,6.83,1.38,1.95,.04,shade)
            for dx in (-.66,.66):plate(x+dx,6.82,.14,2,.07,bronze)
            for i in range(9):plate(x,6.06+.18*i,1.15,.048,.08,'#755143')
            for w,y,d,col in [(.87,.39,.075,sand),(.68,.31,.083,bronze)]:
                face([P(x+dx,5.2+dy,d) for dx,dy in [(-w,0),(0,y),(w,0),(0,-y)]],col)
        def dial(t,r,d):return P(sin(t)*r,2.25+cos(t)*r,d)
        for k in range(48):
            a=k*pi/24;b=a+pi/24
            for r,R,d,col in [(1.32,1.54,.065,sand),(1.12,1.32,.085,shade),(0,1.12,.1,'#FFF3D5')]:
                points=[dial(a,R,d),dial(b,R,d),dial(b,r,d)]
                if r:points.append(dial(a,r,d))
                face(points,col)
        for k in range(12):
            a=k*pi/6
            face([dial(a+dt,r,.11) for dt,r in [(-.045,.86),(.045,.86),(.045,1.08),(-.045,1.08)]],shade)
        for a,r in [(5.24,.71),(1.05,1.01)]:
            face([dial(a-.18,.3,.126),dial(a,r,.126),dial(a+.18,.3,.126),dial(a+pi,.22,.126)],shade)
        profile=[(8.28,4.33),(8.6,4.02),(9.1,3.89),(10.45,3.71),(11.67,3.08),(12.45,2.23),(13.17,.75),(13.4,.66),(14.85,.012)]
        for k in range(32):
            a=k*pi/16;b=a+pi/16
            def cap(t,p,e=0):
                y,r=p
                return P((r+e)*sin(t),y,-4+(r+e)*cos(t))
            for m,(lo,hi) in enumerate(zip(profile,profile[1:])):
                face([cap(a,lo),cap(b,lo),cap(b,hi),cap(a,hi)],gold if m in (0,6,7) else metal if k%2 else '#533F3D')
                if 2<=m<=5 and k%4==0:
                    for direction in (-1,1):
                        t=a+direction*(m-2)*pi/32;u=t+direction*pi/32
                        face([cap(t-.018,lo,.06),cap(t+.018,lo,.06),cap(u+.018,hi,.06),cap(u-.018,hi,.06)],gold)
        if c==9.5:
            for x,y,w,t,d,col in [(0,2.31,3.54,4.62,.16,sand),(0,2,2.62,4,.17,shade),(0,1.92,2.32,3.78,.18,'#28393F'),(0,1.93,.1,3.76,.19,gold),(0,3.01,2.43,.12,.2,gold),(0,4.25,1.19,.24,.18,bronze)]:
                plate(x,y-h,w,t,d,col)
    if not Path('original.json').exists():raise ValueError('Supply original.json with original textured art and interaction rules. See ART.md.')
    data=json.loads(Path('original.json').read_text(encoding='utf-8'))
    if not data.get('meshes') or not data.get('textures') or not any(m['texture'] in data['textures'] for m in data['meshes']):raise ValueError('Use at least one custom texture on an original mesh.')
    if not any(m.get('interaction') for m in data['meshes']):raise ValueError('Give every original prop two animated actions. See PLAY.md.')
    # Build full façade artwork offline. Door locations come from the same
    # ring orientation and index as the retained game entrance bindings.
    for i,ring in enumerate(rings):
        f=facades[i];h=f['height'];levels=f.get('levels',f.get('floors'))
        clockwise=sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(ring,ring[1:]+ring[:1]))<0
        for j,(p,q) in enumerate(zip(ring,ring[1:]+ring[:1])):
            L=dist(p,q)
            if L<.1:continue
            u,v=(q[0]-p[0])/L,(q[1]-p[1])/L
            sign=1 if clockwise else -1
            def pos(x,y,d):return [p[0]+u*x-v*d*sign,y,p[1]+v*x+u*d*sign]
            def panel(a,b,y,Y,d,c,tex='solid'):
                face([pos(a,y,d),pos(b,y,d),pos(b,Y,d),pos(a,Y,d)],c,tex,[(a/2,y/2),(b/2,y/2),(b/2,Y/2),(a/2,Y/2)])
            n=f['bays'][j] if 'bays' in f else max(1,int(L/f['spacing']))
            brick=f['finish'] in ('oxblood','russet','red-brick')
            if brick:surface('brick')
            if post:
                core=[-139,-76] if i else [-140,-9]
                metal={'verdigris':'#477772','dark-copper':'#403637','zinc':'#667476','graphite':'#36424A'}[f['roof']]
                y=h if i else h+3.7
                def ridge(pt):return [core[0]+(pt[0]-core[0])*.70,y,core[1]+(pt[1]-core[1])*.70]
                face([pos(0,h,0),pos(L,h,0),ridge(q),ridge(p)],metal)
                face([ridge(p),ridge(q),[core[0],y,core[1]]],metal)
                if not i and j in [2,4]:tower(pos,9.5 if j==2 else L-9.5,h,metal)
            if i in data.get('customFacades',[]):continue
            panel(0,L,-.01,h,.004,{'oxblood':'#AD5941','russet':'#BA6849','red-brick':'#B96753','limestone':'#E3D8C5','render':'#DCD4C2','ochre':'#CB984B'}.get(f['finish'],'#295057'),'brick' if brick else 'solid')
            panel(0,L,0,.37,.025,'#827971')
            for k in range(levels):
                options=[s for s in details['windows'] if s['building']==i and s['edge'] in (-1,j) and s['floor'] in (-1,k)]
                s=sorted(options,key=lambda o:2*(o['edge']!=-1)+(o['floor']!=-1))[-1]
                storey=h/levels;top=(k+1)*storey
                panel(0,L,top-.10,top,.06,s['trim'])
                cc=[a*L for a in s['centres']] or [L*(a+.5)/n for a in range(n)]
                for m,x in enumerate(cc):
                    gap=min(L/len(cc),x*2,(L-x)*2,x-cc[m-1] if m else L,cc[m+1]-x if m+1<len(cc) else L)
                    door=k==0 and entries[i][0]==j and m==entries[i][2]
                    if post and i==0 and j==2 and k==0 and abs(x-9.5)<2.05:continue
                    if gap<.35:continue
                    w=min(2.4,gap*s['width']*.5)
                    a,b=x-w,x+w
                    y=k*storey+max(.12,(1-s['height'])*storey*.48)
                    if door:y=0
                    Y=min(top-.13,y+storey*s['height'] if not door else top-.25)
                    rise=min(w*.96,(Y-y)*s['rise']);spring=Y-rise
                    panel(a-.07,b+.07,y,spring,.064,s['trim'])
                    panel(a,b,y,spring,.074,s['frame'])
                    if 'windowglass' not in pixels:texture('windowglass',32,lambda x,y:bytes([234+y//2])*3)
                    panel(a+.057,b-.057,y+.06,spring,.085,s['glass'],'windowglass')
                    panel(a+.061,b-.061,y+.07,y+.27*(spring-y),.093,'#344757','windowglass')
                    transom=y+s['transom']*(spring-y)
                    if s['transom']:
                        panel(a+.057,b-.057,transom,spring,.09,'#93ACB6','windowglass')
                        panel(a,b,transom-.047,transom+.037,.114,s['frame'])
                    for pane in range(1,s['panes']):
                        ax=a+2*w*pane/s['panes'];panel(ax-.032,ax+.032,y,transom if s['transom'] else spring,.119,s['frame'])
                    if rise>.001:
                        def arc(t,r):return pos(x+(w+r)*cos(t*pi/6),spring+(rise+r)*sin(t*pi/6),.113)
                        for t in range(6):
                            face([arc(t,0),arc(t+1,0),pos(x,spring,.113)],'#94ADBA')
                            for lo,hi,c in [(0,.069,s['frame']),(.069,.165,s['trim'])]:
                                face([arc(t,lo),arc(t+1,lo),arc(t+1,hi),arc(t,hi)],c)
                    else:panel(a-.065,b+.065,Y-.053,Y+.06,.117,s['frame'])
                    if not door:
                        panel(a-.1,b+.1,y-.09,y,.196,s['trim'])
                        face([pos(a-.1,y,.196),pos(b+.1,y,.196),pos(b+.1,y,.065),pos(a-.1,y,.065)],'#BFAF9A')
                    if f['finish'] in ('jade','sea-green'):
                        panel(a-.056,a+.036,y,top,.206,s['trim'])
                        face([pos(a,y,.11),pos(a,y,.42),pos(a,top,.42),pos(a,top,.11)],s['trim'])
    parts=buttons+[[k,encode(v),None] for k,v in batches.items() if v]
    if data:
        for key,(n,payload) in data['textures'].items():
            if not key.startswith('art') or n not in (32,64,128,256,512) or len(base64.b64decode(payload,validate=True))!=n*n*3:raise ValueError('Check texture '+key)
            pixels[key]=[n,payload]
        for mesh in data['meshes']:
            good=${JSON.stringify(good)}
            mischief=${JSON.stringify(mischief)}
            pairs=${JSON.stringify(Object.keys(pairs))}
            verbs=good+mischief+[v for pair in pairs for v in pair.split('/')]
            rule=mesh.get('interaction')
            if rule is not None:
                if sorted(rule)!=['double','message','name','tap'] or rule['tap'] not in verbs or rule['double'] not in verbs or rule['tap']==rule['double'] or not 1<=len(rule['name'])<=32 or len(rule['message'])>90:raise ValueError('Invalid interaction, see ART.md')
                pair=rule['double']+'/'+rule['tap']
                if pair not in pairs and not (rule['double'] in good and rule['tap'] in mischief):raise ValueError('Pair a good action with animated mischief. See PLAY.md')
                if not rings and pair in pairs and pair!='sit/break':raise ValueError('Use an indoor gesture from PLAY.md')
                rows=mesh['vertices']
                if not rows or any(max(v[i] for v in rows)-min(v[i] for v in rows)>6 for i in range(3)):raise ValueError('Separate interactive props up to 6 m per axis')
                if pair in pairs and min(v[1] for v in rows)>.42:raise ValueError('Physical props must stand at ground level')
                # Preserve the published format's good/mischief wire order.
                rule=dict(rule,tap=rule['double'],double=rule['tap'])
            elif mesh.get('role')=='building':
                points=[tuple(row[:3]) for row in mesh['vertices']]
                if not rings or len(points)<36 or len(points)%3 or min(max(p[i] for p in points)-min(p[i] for p in points) for i in range(3))<2:raise ValueError('Give each horizon building real depth, sides and a roof')
                edges={}
                for j in range(0,len(points),3):
                    a,b,c=points[j:j+3]
                    for e in ((a,b),(b,c),(c,a)):
                        key=tuple(sorted(e))
                        edges[key]=edges.get(key,0)+1
                if any(n!=2 for n in edges.values()):raise ValueError('Close the building base, returns, back and roof')
                rule='building'
            elif mesh.get('role') not in ('architecture','surface'):
                raise ValueError('Missing good and mischief actions on a prop. Only static architecture and surfaces may omit interaction. See PLAY.md')
            if mesh['texture']!='solid' and mesh['texture'] not in pixels:raise ValueError('Missing texture')
            raw=bytearray()
            for x,y,z,u,v,c in mesh['vertices']:raw.extend(struct.pack('<5f',x,y,z,u,v)+rgb(c))
            if not raw or len(raw)%69:raise ValueError('Use triangle lists')
            parts.append([mesh['texture'],encode(raw),rule])
    if not parts or sum(len(a[1]) for a in parts)>9200128 or sum(p[0]**2 for p in pixels.values())>1572864 or len(parts)>64 or len(pixels)>20:raise ValueError('Check mesh or texture budgets.')
    return {'version':1,'textures':pixels,'parts':parts}
`

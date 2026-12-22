/*
 * A single, removable facade skin. All coordinates in district metres. The
 * runtime and the offline light baker use this same topology and vertex order.
 * No captured photographs, no flat rendering of the station.
 */
export function stationModel(){
 const buckets={},pi=Math.PI,{abs,cos,sin,max,min}=Math
 const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
 let side=0
 const toWorld=([x,y,z])=>side?[side*(28+z),y,-6-side*x]:[x,y,z]
 const rnd=(i)=>{const a=Math.sin(i*139.8+3.1)*18315;return a-Math.floor(a)}
 const shadow=0x39211f,soot=0x623029,edge=0x874737,brick=0xad5743,
  iron=0x273333,frame=0x3c312e,zinc=0x657473,white=0xe0ded5,lead=0x605955
 const val=(hex)=>[linear[(hex>>16)&255],linear[(hex>>8)&255],linear[hex&255]]
 const group=mat=>buckets[mat]??=( {positions:[],colors:[],uv:[],indices:[]} )
 function point(bucket,p,rgb,tex){
    bucket.positions.push(...toWorld(p));bucket.colors.push(...rgb);bucket.uv.push(...tex)
 }
 function poly(color,v,tex=null,mat='solid',reverse=false){
    const b=group(mat),i=b.positions.length/3, rgb=val(color)
    v.forEach((p,k)=>point(b,p,rgb,tex?.[k]||[p[0]/3.24,p[1]/3.24]))
    for(let k=2;k<v.length;k++)b.indices.push(i,i+(reverse?k:k-1),i+(reverse?k-1:k))
 }
 function plane(hex,x0,y0,x1,y1,z,mat='solid',tex=null){
    poly(hex,[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],tex,mat)
 }
 function grid(hex,x0,y0,x1,y1,z,dx=.572,dy=.536,mat='brick'){
   const b=group(mat),rgb=val(hex),cols=Math.ceil((x1-x0)/dx),rows=Math.ceil((y1-y0)/dy)
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const x=x0+(x1-x0)*i/cols,y=y0+(y1-y0)*j/rows
      const k=b.positions.length/3
      point(b,[x,y,z],rgb,[x/3.24,y/3.24])
      if(i&&j)b.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
   }
 }
 // Flat-front extrusions. Unseen backs are deliberately omitted.
 function block(hex,x,y,z,w,h,d,mat='solid',cap=true){
   const l=x-w*.5,r=x+w*.5,u=y+h*.5,b=y-h*.5,f=z+d,t=z
   plane(hex,l,b,r,u,f,mat)
   if(!d)return
   poly(hex,[[l,b,t],[l,b,f],[l,u,f],[l,u,t]],null,mat)
   poly(hex,[[r,b,f],[r,b,t],[r,u,t],[r,u,f]],null,mat)
   if(cap){
     poly(hex,[[l,u,f],[r,u,f],[r,u,t],[l,u,t]],null,mat)
     poly(hex,[[l,b,t],[r,b,t],[r,b,f],[l,b,f]],null,mat)
   }
 }
 function rail(hex,x0,y0,x1,y1,z,w,mat='solid'){
   const m=w*.5/Math.hypot(x1-x0,y1-y0),dx=(y0-y1)*m,dy=(x1-x0)*m
   poly(hex,[[x0-dx,y0-dy,z],[x1-dx,y1-dy,z],[x1+dx,y1+dy,z],[x0+dx,y0+dy,z]],null,mat)
 }
 function curve(x,y,w,h,z,a){return [x+w*cos(a),y+h*sin(a),z]}
 function arch(x,y,z,r,rise,width,depth,steps=12,segmented=true,base=brick){
   const shades=[0xa05541,0xa4563e,0xb66045,0xa75442,0x964737,0xb35e48]
   for(let k=0;k<steps;k++){
     const a=pi*k/steps,b=pi*(k+1)/steps
     const A=curve(x,y,r,rise,z+depth,a),B=curve(x,y,r,rise,z+depth,b)
     const C=curve(x,y,r+width,rise+width,z+depth,b),D=curve(x,y,r+width,rise+width,z+depth,a)
     const tone=segmented?shades[(k*7+steps)%shades.length]:base
     poly(tone,[A,D,C,B])
     if(depth>.001){
       poly(soot,[A,B,curve(x,y,r,rise,z,b),curve(x,y,r,rise,z,a)])
       poly(tone,[C,D,curve(x,y,r+width,rise+width,z,a),curve(x,y,r+width,rise+width,z,b)])
     }
     if(segmented&&k%2===0)rail(0xc28069,A[0],A[1],D[0],D[1],z+depth+.002,.009)
   }
 }
 function emblem(x,y,z,w,h){
    const u=w*.5,v=h*.5
    poly(0x875043,[[x-u,y,z],[x,y-v,z],[x+u,y,z],[x,y+v,z]])
    poly(0xc68060,[[x-u*.6,y,z+.004],[x,y-v*.54,z+.004],[x+u*.6,y,z+.004],[x,y+v*.54,z+.004]])
 }
 function light(hex,x,y,z,w,h){plane(hex,x-w/2,y-h/2,x+w/2,y+h/2,z)}
 // The single atlas supplies reflections and glimpses of the interior.
 // Timber and glass are different geometry. Pane hits still use the glass tag.
 let seq=0
 function sash(x,b,z,w,h,kind='flat',opt={}){
   const door=kind==='door',entrance=kind==='entry',round=kind==='arch'
   const r=w/2, L=x-r,R=x+r,T=b+h
   const rise=round?r:door?.315:0, spring=T-rise
   const frameDepth=entrance?.063:.086
   const deep=z+.027, lip=z+frameDepth
   const metal=entrance?0x202327:door?0x43312b:0x452f2c
   const idx=(seq++*3)%4,row=door||entrance?0:1
   const uv=(a,v)=>[(idx+.012+.976*a)/4,(row+.016+.968*v)/2]
   const tint=entrance?0x989494:door?0xe4dddb:0xecf3fa
   const bottom=door?b+.52:b+.03
   const glz=deep+.007
   const fraction=(spring-bottom)/(T-bottom)
   plane(tint,L,bottom,R,spring,glz,'glass',[uv(0,0),uv(1,0),uv(1,fraction),uv(0,fraction)])
   if(rise){
      const vs=[],us=[]
      for(let j=0;j<=12;j++){
         const a=j*pi/12
         vs.push(curve(x,spring,r,rise,glz,a));us.push(uv(.5+.5*cos(a),fraction+(1-fraction)*sin(a)))
      }
      poly(tint,vs,us,'glass')
      arch(x,spring,z+.024,r,rise,.15,.13,14)
      arch(x,spring,z+.014,r-.068,rise-.064,.071,.052,12,false,metal)
      arch(x,spring,z+.119,r+.151,rise+.152,.04,.022,14,false,edge)
   }
   for(const s of [-1,1]){
     const a=x+s*r
     block(soot,a+s*.042,(spring+b)/2,z+.02,.084,spring-b,.106,'solid',false)
     block(metal,a-s*.051,(spring+b)/2,z+.028,.098,spring-b,.062,'solid',false)
     if(!entrance)light(0x826055,a-s*.107,(spring+b)/2,z+.092,.014,spring-b)
   }
   block(metal,x,b+.04,z+.026,w,.08,.063)
   const topheight=rise?spring:(T-.045)
   block(metal,x,topheight,z+.028,w,.091,.073)
   if(!rise){
     block(soot,x,T+.06,z+.05,w+.24,.105,.065)
     block(0x834338,x,T+.137,z+.018,w+.18,.056,.092)
   }
   const y=door?b+h*.63:entrance?b+h*.83:round?spring:T-h*.30
   if(!round&&!opt.twin){
     block(metal,x,y,z+.028,w,.073,.065)
     light(0x725952,x,y+.04,z+.094,w,.009)
   }
   const middle=opt.twin?.112:.063
   if(!opt.single){
     block(metal,x,(y+b)*.5,z+.02,middle,y-b,.075,'solid',false)
     if(opt.twin||entrance||door)block(metal,x,(y+spring)*.5,z+.027,middle,spring-y,.063,'solid',false)
   }
   if(!door&&!entrance){
     block(lead,x,b-.059,z,w+.19,.106,.183)
     block(0xb9a296,x,b+.003,z+.124,w+.22,.04,.107)
     if(opt.ornament){
       const n=5
       for(let j=0;j<n;j++)emblem(x+(j-2)*w/n,b-.284,z+.04,w/n*.78,.25)
     }
   }else{
     for(const s of [-1,1]){
       const f=x+s*r*.5
       if(door){
         block(metal,f,b+.296,z+.022,r-.06,.539,.061)
         block(0x342723,f,b+.30,z+.085,r-.21,.31,.012)
         light(0x775645,f,b+.49,z+.098,r-.14,.031)
       }
       block(0xb7ad8a,x+s*.105,b+1.079,z+.083,.027,.41,.057)
       for(const y of [.91,1.25])block(0x8e816e,x+s*.104,b+y,z+.119,.055,.034,.02)
       if(!entrance){
         light(0x574339,f,y+.03,z+.095,.034,(spring-y)*1.76)
         light(0xbea680,f,b+1.36,z+.031,r-.26,.018)
       }
     }
   }
 }
 function blindRow(cx,y,z,w,n,large=false){
   const pitch=w/n,r=pitch*.36,height=large?.32:.19
   for(let j=0;j<n;j++){
      const x=cx-w*.5+pitch*(j+.5)
      const roof=[]
      for(let i=0;i<=7;i++)roof.push(curve(x,y,r,height,z+.037,i*pi/7))
      roof.push([x-r,y-.126,z+.037],[x+r,y-.126,z+.037])
      poly(0x69372d,roof)
      const inner=roof.map(([u,v,f])=>[x+(u-x)*.91,y+(v-y)*.77-.055,f+.002])
      poly(0x95513e,inner)
      block(0xb6654c,x+pitch*.45,y-.034,z+.025,pitch*.2,.315,.108,'solid',false)
   }
 }
 function belt(cx,w,z,high,ornaments=true){
   for(const [y,h,hex,d] of [[.28,.56,0x918b82,.12],[.561,.067,0xc0ad9b,.15],
     [1.605,.15,0x807672,.011],[2.67,.17,0x796c69,.011],[3.69,.13,0x846e66,.011],[4.74,.17,0x826d64,.011],
     [5.53,.145,0x754237,.124],[5.638,.086,0xbd8668,.15],[5.759,.073,0x965042,.108],
     [5.86,.066,0xc38970,.185],[6.36,.063,0x783626,.044],[9.682,.09,0x8d4936,.062],
     [9.814,.048,0x633326,.047],[10.23,.078,0x894637,.061],[10.48,.055,0x7d3929,.062],
     [14.43,.123,0x854431,.116],[14.58,.075,0xb96e50,.091],[15.18,.098,0x844430,.06],
     [17.75,.081,0x833e2e,.091],[18.54,.168,0xa7543f,.21],[18.72,.094,0x873c32,.255],[18.868,.137,0x4c4947,.309],[18.979,.045,0x8e8071,.335]]){
     if(y>high)break
     block(hex,cx,y,z,w,h,d)
   }
   for(let j=1;j<w/.908;j++)light(0x6f665f,cx-w/2+j*.908,.293,z+.121,.016,.519)
   if(high>=18.5){
      blindRow(cx,18.05,z,w,Math.round(w/.57),true)
      const count=Math.floor(w/.267)
      if(ornaments)for(let k=0;k<count;k++){
         const u=cx-w*.5+(k+.5)*w/count
         light(0x552c26,u,14.315,z+.074,.174,.152)
         light(0xc67c5c,u+.032,14.269,z+.075,.127,.089)
      }
   }
 }
 function wing(x,z){
    grid(0xfffaf7,x-7.85,.56,x+7.85,18.89,z)
    belt(x,15.7,z,19)
    for(let j=-2;j<=2;j++){
      const u=x+j*3.14
      sash(u,.59,z,2.44,4.14,'door')
      sash(u,6.682,z,1.29,2.54,'flat',{ornament:true})
      sash(u,10.94,z,1.37,2.66,'arch',{ornament:true})
      arch(u,13.07,z+.017,1.224,1.10,.163,.185,16)
      for(const s of [-1,1]){
        block(0xece3dc,u+s*1.285,9.52,z,.246,7.10,.154,'brick')
        block(0x834532,u+s*1.284,10.39,z+.14,.318,.183,.076)
        block(0x965340,u+s*1.284,13,z+.146,.327,.16,.076)
      }
      sash(u,15.37,z,1.31,1.98,'flat',{twin:true})
    }
 }
 function end(cx,z,w,isReturn){
   const count=isReturn?4:2,span=isReturn?3.09:3.4
   grid(0xfffdfb,cx-w/2,.56,cx+w/2,18.897,z)
   belt(cx,w,z,19)
   // Each usable doorway from V30 is retained under the new end profile.
   for(let j=0;j<count;j++){
      const u=cx+(j-(count-1)*.5)*span
      sash(u,.59,z,2.44,4.14,'door')
   }
   for(let j=0;j<count;j++){
      const x=cx+(j-(count-1)*.5)*(isReturn?2.74:2.32)
      sash(x,6.73,z,1.28,2.53,'flat',{ornament:true})
   }
   const countArches=isReturn?3:1
   for(let j=0;j<countArches;j++){
     const x=cx+3.49*(j-(countArches-1)*.5)
     sash(x,10.937,z,1.43,2.64,'arch',{ornament:true})
     arch(x,12.969,z+.045,1.103,.94,.18,.112,17)
     for(const s of [-1,1])block(0x975340,x+s*1.201,11.616,z,.186,2.70,.127,'solid',false)
   }
   for(let i=0;i<(isReturn?6:3);i++){
     const u=cx+(i-(isReturn?2.5:1))*(isReturn?1.82:1.524)
     sash(u,15.5,z,.911,1.862,'flat',{single:true,twin:true})
   }
   for(const s of [-1,1]){
     const u=cx+s*(w*.5-.236)
     block(0xf4ede1,u,9.71,z,.431,18.223,.116,'brick')
     for(const y of [5.6,6.34,9.69,10.28,14.55,15.24,17.74])block(0x78392c,u,y,z+.116,.469,.089,.057)
   }
 }
 function gable(){
   const z=.777
   grid(0xfffaf9,-5.69,.55,5.69,19.65,z,.536,.493)
   poly(0xfaf5ef,[[-5.69,19.65,z],[5.69,19.65,z],[0,25.55,z]],null,'brick')
   // Horizontal spandrels run through, but never across the glass.
   belt(0,9.43,z,15.10)
   for(const s of [-1,1]){
     block(0xf2eeea,s*5.19,9.864,z,.96,19.727,.276,'brick')
     block(0xece7e1,s*5.19,19.802,z,1.08,.22,.393,'brick')
     for(const y of [1.605,2.67,3.69,4.74,5.64,5.85,9.69,10.22,14.558,15.05,18.55])
       block(y<5?0x90796e:0x824233,s*5.19,y,1.054,.973,y<5?.155:.103,.052)
     for(const x of [1.572,4.553]){
       const y=x<2?21.57:19.1
       block(0xede3de,s*x,(y+9.84)/2,z,.177,y-9.84,.182,'brick')
     }
     sash(s*.576,19.889,z,.803,1.49,'arch',{single:true})
     sash(s*3.13,6.65,z,1.76,2.62,'flat',{ornament:true})
     sash(s*3.05,1.015,z,1.85,3.46,'entry')
     for(const x of [.72,1.56,2.46,3.32,4.19]){
       const y=23.731-x*1.065
       arch(s*x,y,z,.349,.385,.099,.149,8)
       for(const a of [-1,1])block(0x934536,s*x+a*.399,y-.316,z,.097,.642,.144)
       light(0x924637,s*x,y-.155,z+.014,.619,.824)
     }
     rail(0x95513d,0,25.49,s*5.53,19.64,.934,.243)
     rail(0x523e36,0,25.63,s*5.80,19.60,1.112,.105)
     rail(0x87908d,0,25.704,s*5.82,19.668,1.128,.045)
   }
   for(const x of [-3.15,0,3.15]){
     sash(x,10.94,z,1.411,2.646,'arch',{ornament:true})
     sash(x,15.36,z,1.321,2.592,'arch',{ornament:true})
     arch(x,17.119,z+.063,1.083,1.07,.154,.179,14)
     for(const s of [-1,1])block(0xad5342,x+s*1.167,15.98,z,.163,2.309,.149)
   }
   block(0x834333,0,7.99,z,1.84,2.907,.16)
   block(0x704639,0,7.99,z+.164,1.663,2.751,.061)
   for(const s of [-1,1]){
      for(let j=0;j<3;j++){
       const y=7.15+j*.69
       arch(s*.32,y,z+.246,.267,.30,.087,.033,9,false,0x966d50)
       rail(0x614032,s*.6,y,s*.18,y-.4,1.082,.071)
      }
   }
   poly(0x4a3e34,[[-.38,8.36,1.112],[-.35,7.916,1.112],[0,7.51,1.112],[.35,7.916,1.112],[.38,8.36,1.112]])
   for(const x of [-.24,0,.24])block(0xb2865c,x,8.42,1.119,.116,.16,.029)
   // Original central door footprint and handle plane. Glazed inner leaves.
   sash(0,.935,.968,3.06,3.38,'entry')
   for(const s of [-1,1]){
     block(0x252326,s*1.452,2.59,1.067,.17,3.31,.064)
     block(0x907963,s*.149,2.24,1.064,.053,.619,.072)
     light(0xa58c67,s*.756,2.565,1.062,.971,.026)
     for(let j=0;j<5;j++)light(0xc3b5a7,s*(.42+.15*j),2.749,1.065,.047,.05)
     light(0x3c3936,s*1.84,2.416,1.063,.115,3.065)
   }
   block(0x30292b,0,4.255,.903,3.176,.199,.23)
   block(0x473632,0,1.093,.993,3.033,.32,.137)
   // Bronze overhead vestibule, aged sheet copper and a folded drip edge.
   const lip=5.56
   for(let j=-9;j<=9;j++){
     const x=j*.544
     block(0xf2fbef,x,4.842,lip-.085,.542,.637,.125,'copper')
     block(0x548074,x-.267,4.859,lip+.039,.021,.633,.033)
   }
   for(const [y,h,hex] of [[4.449,.061,0x39362f],[4.514,.067,0x568674],[4.596,.058,0x8db69d],[5.152,.06,0x4d786e],[5.227,.079,0x739384]]){
     block(hex,0,y,5.496,10.452,h,.133)
   }
   for(const s of [-1,1]){
     const x=s*5.164
     poly(0xdbede1,[[x,4.485,.697],[x,4.485,5.557],[x,5.168,5.557],[x,5.168,.697]],[[0,0],[1.66,0],[1.66,.47],[0,.47]],'copper',s>0)
     for(const y of [4.51,4.594,5.156,5.227])
       block(y>5?0x709987:0x578477,x,y,.65,.128,.071,4.91)
     for(let j=0;j<10;j++)block(0x507e71,x,4.839,.804+j*.501,.062,.668,.048)
     // Warm lanterns recessed under the cool canopy.
     for(const d of [2.28,4.24]){
       block(0x2b302e,s*3.48,4.268,d,.23,.069,.214)
       block(0xffd692,s*3.48,4.11,d,.178,.234,.182,'lamp')
       block(0x302f2b,s*3.48,3.982,d,.21,.066,.201)
       for(const q of [-1,1])light(0x514537,s*3.48+q*.079,4.113,d+.187,.018,.246)
     }
   }
 }
 function hip(sign){
   const x=sign*24.6
   const a=[x-3.601,18.96,.79],b=[x+3.601,18.96,.79],c=[x+3.601,18.96,-12.742],d=[x-3.601,18.96,-12.742]
   const near=[x,22.72,-2.824],far=[x,22.72,-9.173]
   poly(0xe3d1bf,[a,b,near],[[0,0],[2.25,0],[1.125,1.66]],'tile')
   poly(0xd4c0af,[b,c,far,near],[[0,0],[4.14,0],[3.07,1.66],[1.07,1.66]],'tile')
   poly(0xcebba8,[c,d,far],[[0,0],[2.25,0],[1.125,1.66]],'tile')
   poly(0xe1cdb6,[d,a,near,far],[[0,0],[4.14,0],[3.07,1.66],[1.07,1.66]],'tile')
   const fx=(u,v)=>{
     const p=[u[0]-.05,u[1]+.014,u[2]+.025], q=[u[0]+.05,u[1]+.014,u[2]+.025]
     const f=[v[0]+.057,v[1]+.037,v[2]+.025], n=[v[0]-.057,v[1]+.037,v[2]+.025]
     poly(0x8d664c,[p,q,f,n])
   }
   fx(a,near);fx(b,near);fx(d,far);fx(c,far);fx(near,far)
   for(const [pos,h] of [[16.14,21.9],[10.23,22.44],[8.79,21.32]]){
      const x=pos*sign
      block(0xf4eee8,x,(h+19)/2,-4.41,.84,h-19,1.365,'brick')
      block(0x775042,x,h-.14,-4.487,.919,.137,1.49)
      block(0x76665f,x,h+.037,-4.53,.967,.102,1.54)
   }
 }
 for(const s of [-1,1]){
   wing(s*13.35,.016)
   end(s*24.6,.444,6.8,false)
   side=s
   end(0,.028,12.41,true)
   side=0
   hip(s)
 }
 gable()
 return buckets
}

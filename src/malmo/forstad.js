// From Drottninggatan and Regementsgatan towards Triangeln. Surveyed
// front lengths and corner cuts drive the window rhythms and shop bays.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge} from './detail.js'
import {front,casement,mansion,pane} from './heritage.js'
import {streetDoor,nameplate} from './addresses.js'
import {row,ridgeBays,railing} from './rows.js'
import {frontage,storefront,blade} from './retail.js'
import {sconce,tables} from './streetcraft.js'

const {max,min,abs,round,PI,cos,sin}=Math
const black=0x23252a,iron=0x3e4140,limestone=0xe0c9a7,ivory=0xf5ebd7,
  red=0xe2af98,copper=0x618275,slate=0x47454a,tea=0x366254

// A tall gable with a full-width return into the hip and inset stone
// surrounds. Each side leans back in perspective from the pedestrian way.
function pointed(b,f,u,y,w,h,near,wall=red,trim=limestone,top=slate){
  const a=u-w/2,d=u+w/2,p=f.at,z=.322
  for(const [x,side] of [[a,1],[d,-1]]){
    const Y=y+h
    b.face(p(x,y,z),p(u,Y,z),p(u,y,z),null,wall,A.bond,[0,0,w/6,h/3])
    b.face(p(x,y,z),p(u,Y,z),p(u,Y,-5.39),p(x,y,-5.39),top,A.roof,[0,0,1.3,1.82])
    f.line(x,y,z,u,Y,z,.128,trim,6)
    if(near){
      f.beam(x+.248*side,y+.086,u,Y-.566,.103,trim,z+.012)
      f.line(x,y,z,u,Y,z,.047,ivory,5)
      f.box(x,y+.094,.438,.388,.429,trim,.202,A.dressed)
      f.line(x,y+.249,.259,x,y+.8,.259,.057,iron)
    }
  }
  for(const s of [-1,1])casement(f,u+s*w*.102,y+.44,w*.127,h*.321,near,trim,.26,.352,s>0?1:2)
  f.lip(u,y+.08,w+.176,.195,.367,trim)
  f.lip(u,y+.286,w*.876,.124,.312,trim)
  f.box(u,y+h+.073,.324,.314,.295,trim,.328)
  f.line(u,y+h+.102,.328,u,y+h+.987,.328,.04,iron)
  if(near){
    f.arch(u,y+h*.52,.499,.544,.247,iron,.356,A.cast,9)
    f.voussoirs(u,y+h*.52+.297,.249,.247,.101,trim,.409,11)
  }
}
function stoneShop(b,f,u,w,h,title,near,props={}){
  const y=h-.341,G=props.arch??min(.928,w*.253),trim=props.trim||limestone
  const head=y-G+.018,glass=w-.54
  f.panel(u-w/2,.095,w,h-.093,trim,.033,A.dressed,[0,0,w/2.677,h/2.91])
  f.arch(u,head-.146,glass,G+.146,G,0xd1d2c8,.116,A.reflection,10)
  f.voussoirs(u,head,glass*.5,G,.179,trim,.236,11,A.dressed)
  storefront(f,u,glass,head,title,near,{...props,back:.092})
  if(!near)return
  f.box(u,y+.04,.267,.242,.253,trim,.174)
  for(const s of [-1,1]){
    const x=u+s*glass*.5
    f.box(x,head,.316,.145,.341,trim,.159)
    f.box(x,head*.5,.157,head,.321,trim,.108,A.dressed)
    f.box(x,.146,.352,.289,.394,tint(trim,.712),.194)
    f.beam(u,head,u+s*glass*.328,head+G*.743,.046,black,.222)
  }
  f.panel(u-.032,head,.064,G,black,.209)
  f.panel(u-glass/2,head-.063,glass,.111,black,.159)
}
// Delfinen 12. The deep bank entrance and the two shoulders of the
// sandstone base face the canal and Södra Förstadsgatan respectively.
function delfinen(b,q,near){
  const stone=0xd7b890
  row(b,q,near,{
    sides:{0:{n:5},1:{n:1},2:{n:11}},stone,tile:A.bond,wall:0xe9bb9f,roofTile:A.roof,
    cover:0x5c514c,base:4.578,trim:0xf0d4ad,style:0,width:.544,relief:.129,
    rise:(k,j,n,i)=>j===4?.411:j===1?.214:0,
    bay(b,f,w,near,i,h){
      const n=[4,1,9][i],d=w/n
      for(let k=0;k<n;k++){
        if(i===0&&k===1){
          const u=(k+.5)*d
          f.panel(u-d*.5,0,d,h,stone,.036,A.dressed,[0,0,d/3,h/3])
          f.arch(u,.06,2.964,4.123,1.206,0x443329,.059,A.oak,14)
          f.voussoirs(u,2.978,1.492,1.214,.239,stone,.355,13,A.dressed)
          streetDoor(f,u,.106,2.377,2.677,{trim:stone,rock:0x815130},'2',true,q.id)
          f.lip(u,2.908,2.946,.211,.366,stone)
          for(const j of [-1,1])sconce(b,f,u+j*1.694,2.411,.492,.159)
        }else if(d>2.12){
          const name=i===0&&k===3?'WALLFLOWER':i===2&&k===3?'YEMEN':null
          stoneShop(b,f,(k+.5)*d,d,h,name,near,{
            trim:stone,stock:i===0?'fashion':i===1?'office':'counter',
            door:(i===2&&k===4)||(i===0&&k===2),bg:i?'#302c24':'#252d25',fg:'#ebdfc9',seed:k
          })
        }
      }
      if(i===2&&near){
        f.awning(d*4.5,3.719,d*3.59,1.273,.694,0x66392a)
        f.sign(d*4.5,2.844,3.383,.385,'YEMEN RESTAURANG','#653829','#ffeecf',1.291,'bold',27)
      }
    },
    accent(b,f,k,j,n,i,u,gap,Y,dy,near){
      if(j===1)f.panel(u-gap/2,Y+.059,gap,dy-.071,0xddc4a4,.042,A.dressed,[0,0,gap/3,1.17])
      if(n>1&&(k===0||k===n-1||k%3===0))f.box(u-gap/2+.143,Y+dy/2,.273,dy,.214,stone,.026)
      if(!near||j===1)return
      const x=u-gap*.5+.289
      f.panel(u-.704,Y+.16,1.408,.342,0x8e5840,.057)
      for(let d=-1;d<=1;d++)f.panel(u-.184+.395*d,Y+.19,.367,.276,stone,.071,A.dressed)
      f.panel(x,Y+.089,gap-.579,.071,stone,.084)
    },
    cap(b,f,H,i,near){
      if(i===0)pointed(b,f,f.w*.31,H-.194,8.225,5.227,near,red,stone)
      if(i===2){
        for(const v of [.169,.827])pointed(b,f,f.w*v,H-.194,9.197,6.192,near,red,stone)
        f.box(f.w*.49,H+1.972,2.316,5.186,2.178,red,-4.55,A.bond)
        f.box(f.w*.49,H+4.445,2.541,.28,2.327,stone,-4.55,A.dressed)
        if(near)f.sign(f.w*.828,H+.435,1.153,.387,'1908','#c4a87e','#453423',.42,'bold',28)
      }
    }
  })
}
// Tigern 1. Salomon Sörensen's 1893 red brick and cream corner.
function tigern(b,q,near){
  row(b,q,near,{
    sides:{0:{n:10},1:{n:2},2:{n:10}},base:4.201,width:.498,stone:ivory,
    tile:A.bond,wall:0xffe6d4,relief:.112,trim:0xebd2b0,
    rise:(k,j,n,i)=>j===3?.648:.217,balcony:(k,j,n,i)=>j===1&&k===3&&i!==1,
    bay(b,f,w,near,i,h){
      const n=i===1?1:8,d=w/n
      for(let k=0;k<n;k++){
        const shop=i===1?'TIGERN':i===0&&k===5?'SOLDE':i===2&&k===2?'POPOLINO':i===2&&k===0?'NALINA':''
        stoneShop(b,f,(k+.5)*d,d,h,shop,near,{door:i===1||!!shop,trim:limestone,
          stock:i===2&&k===0?'fashion':'counter',seed:k,bg:shop==='SOLDE'?'#ddd7c3':'#482721',fg:shop==='SOLDE'?'#191717':'#f6ead1'})
      }
      if(i===0){
        f.awning(w*.637,3.486,6.189,1.179,.655,0x383331)
        if(near)blade(b,f,w*.539,3.719,.856,.598,'SOLDE','#f9f8f2','#362e24',near)
      }else if(i===1){
        f.lip(w*.5,h+.073,w+.577,.267,.311,0xe1c7a2)
        f.sign(w*.5,h+.18,1.168,.363,'1893','#c59b74','#4b372a',.355,'bold',27)
      }else if(near)blade(b,f,w*.321,3.792,1.172,.391,'POPOLINO','#773121','#fff5dc',near)
    },
    accent(b,f,k,j,n,i,u,gap,Y,dy,near){
      if(k===0||k===n-1||k===2||k===n-3)for(const d of [-1,1]){
        const v=u+gap*d*.5
        f.box(v,Y+dy/2,.407,dy,.147,0xffe2ce,.042,A.bond,3.184)
        for(let l=0;l<3;l++)f.panel(v-.198,Y+.417+l*1.183,.393,.149,ivory,.123)
      }
      if(near&&j===3)f.lip(u,Y+.099,gap,.123,.123,ivory)
    },
    cap(b,f,H,i,near){
      if(i===1){
        const [x,z]=f.pt(f.w*.5,-1.682)
        lathe(b,x,z,[[H,2.788],[H+.32,2.85],[H+3.915,1.78],[H+4.16,1.232],[H+4.48,.094]],iron,A.roof,8,.824,f.angle)
        b.post(x,H+4.224,z,1.57,.063,iron,6,.032)
        f.box(f.w*.5,H+.877,2.123,1.971,1.674,limestone,.391,A.dressed)
        f.arch(f.w*.5,H+.098,1.467,1.549,.629,ivory,1.249,A.frame,9,pane(2))
        f.voussoirs(f.w*.5,H+1.018,.765,.643,.191,ivory,1.282,13)
        f.lip(f.w*.5,H+1.926,2.368,.203,1.309,iron,.043,true)
      }else if(near)ridgeBays(b,f,H,5,near)
    }
  })
}

function bookshop(b,q,near){
  const blue=0x22615b
  row(b,q,near,{
    sides:{0:{n:12}},base:3.755,tile:A.plaster,wall:0xffdc98,trim:0xf9eed1,
    stone:ivory,roofTile:A.roof,cover:slate,width:.543,style:1,
    balcony:(k,j)=>k%9===1&&j%2===0,
    bay(b,f,w,near,i,h){
      const start=w-9.587
      frontage(f,.1,8.571,h-.113,'FERRANTINO',near,{stock:'fashion',frame:black})
      frontage(f,8.839,8.334,h-.113,null,near,{stock:'linen',entry:.371})
      frontage(f,17.274,start-20.107,h-.113,'DIVA',near,{stock:'fashion',bg:'#d2b9a2',fg:'#331e17',frame:0xcfb992})
      storefront(f,start,5.371,h-.134,'TITE',near,{stock:'fashion',door:true})
      frontage(f,w-6.871,6.706,h-.131,'The English Bookshop',near,{stock:'books',entry:.868,step:2.56,
        labelHeight:.471,frame:blue,bg:'#23534e',fg:'#f0ddb4'})
      if(near)blade(b,f,w-6.612,3.255,.829,.681,'BOOKS','#245b53','#f6e5bb',near)
    },
    accent(b,f,k,j,n,i,u,d,y,h,near){
      if(near&&k>=n-2)f.panel(u-.968,y+.424,1.936,h*.713,blue,.057)
    },
    cap(b,f,H,i,near){if(near)ridgeBays(b,f,H,6,near)}
  })
}

export const forstadRows={983794:delfinen,299078:tigern,115604:bookshop,
  878060:victoria,519567:hollandia,605575:sushi,901017:sciFi}

// Victoriateatern, 1912. Separate auditorium and street wing instead of
// stretching a five-storey residential elevation over the proscenium.
function victoria(b,q,near){
  const pink=0xf6c9bf,mould=0xefe6d5,shade=0xbb8b75,glass=0x5e7279
  const north=q.ring.slice(0,7)
  const block=[...north.slice(0,6),[168.26,1075.98],q.ring[8],q.ring[9]]
  const lot={...q,ring:block,poly:[block],front:[7,8],hip:[]}
  row(b,lot,near,{
    sides:{7:{n:1},8:{n:6}},stone:mould,wall:0xe9ccab,tile:A.plaster,base:3.882,style:1,trim:mould,relief:.206,
    rise:(k,j)=>j===1?.415:0,
    bay(b,f,w,near,i,h){
      if(i===7){
        streetDoor(f,w*.5,.076,1.485,2.788,{trim:ivory,rock:0xb89461},'18B',false,q.id)
        return
      }
      frontage(f,.076,7.236,h-.078,'KULTURCENTRALEN',near,{stock:'books',entry:.258,frame:0x432725,bg:'#682627'})
      frontage(f,7.496,6.617,h-.089,'Tidskriftsbutiken',near,{stock:'books',frame:0x2a3432,bg:'#223331'})
      streetDoor(f,16.046,.072,1.636,2.698,{trim:ivory,rock:iron},'18',false,q.id)
      if(near)blade(b,f,1.483,3.951,.715,.539,'KULTUR','#592224','#fff0d6',near)
    },
    cap(b,f,H,i,near){
      if(i!==8)return
      const [x,z]=f.pt(f.w*.5,-6.843)
      ridge(b,x,z,f.w+.031,13.814,f.angle,H,3.465,slate,mould,A.roof,.27)
      if(near)ridgeBays(b,f,H,3,near)
    }
  })
  const f=front(b,q,7),{w}=f,u=w/2,base=6.112,R=w*.492
  for(const v of [0,6.3,15.56,24.21]){
    f.box(u,base/2,w,base,.269,pink,-v-.294,A.plaster,4.4)
  }
  for(const x of [0,w]){
    b.wall(f.pt(x),f.pt(x,-24.347),0,base,shade,A.plaster,[0,0,3.5,1.46])
  }
  const cap=(a,d=0)=>f.at(u+R*cos(a),base+R*sin(a),d)
  for(let i=0;i<24;i++){
    const a=PI*i/24,t=PI*(i+1)/24
    b.face(cap(a),cap(t),cap(t,-24.471),cap(a,-24.471),0x6a5654,A.roof,[0,0,.261,6.3])
    b.face(cap(a,-24.471),cap(t,-24.471),f.at(u,base,-24.471),null,pink)
  }
  f.arch(u,-.069,w,base+R+.069,R,pink,.042,A.plaster,24,[0,0,2.921,3.1])
  f.voussoirs(u,base,R-.199,R-.199,.442,mould,.305,32,A.dressed)
  f.voussoirs(u,base,R-.513,R-.513,.161,shade,.253,30)
  const r=4.122
  f.arch(u,3.69,r*2,base+r-3.69,r,0x596763,.137,A.reflection,24)
  f.voussoirs(u,base,r+.063,r+.063,.276,mould,.401,30,A.dressed)
  if(near){
    f.voussoirs(u,base,r+.371,r+.371,.099,shade,.309,30)
    f.voussoirs(u,base,r-.122,r-.122,.102,0xd7b984,.287,29)
    f.voussoirs(u,base,1.631,1.631,.114,0xeccab2,.315,18)
  }
  for(let k=1;k<11;k++){
    const t=k*PI/11
    f.beam(u,base,u+r*cos(t),base+r*sin(t),.086,mould,.249)
    if(near){
      const x=u+(r+.712)*cos(t),y=base+(r+.712)*sin(t)
      f.box(x,y,.147,.152,.175,mould,.24)
    }
  }
  for(let i=0;i<5;i++){
    const x=u+(i-2)*1.59
    f.panel(x-.779,3.947,1.558,2.123,0xd4e7e1,.157,A.frame,pane(i))
    f.box(x-.805,5.121,.151,2.307,.188,mould,.201)
  }
  f.lip(u,base,2*r+.471,.22,.415,mould)
  for(const side of [-1,1]){
    for(const d of [4.326,5.428]){
      const x=u+d*side
      f.box(x,3.043,.523,6.179,.369,mould,.155,A.dressed)
      for(const y of [.394,3.528,5.863])f.box(x,y,.694,y===.394?.806:.271,.485,0xe8dbc4,.185,A.dressed)
      if(near)for(const y of [.92,3.149,5.593])f.lip(x,y,.641,.093,.466,tint(mould,.846))
    }
    const x=u+side*4.881
    f.panel(x-.397,.936,.794,1.626,black,.406)
    f.panel(x-.347,.989,.694,1.514,side>0?0xc47758:0x76a1b7,.421,A.retail,pane(1,0,2,1))
    if(near)sconce(b,f,x,2.937,.674,.156)
  }
  for(let i=0;i<3;i++){
    const x=u+(i-1)*2.424
    const door=elevation(b,f.pt(x-1.128,.104),f.pt(x+1.128,.104))
    streetDoor(door,1.128,.099,2.097,2.966,{trim:0x472722,rock:0x643225},'',false,5)
    for(const d of [-1,1])door.panel(1.128+d*.491-.365,1.217,.727,1.556,0xc0ad8e,.147,A.reflection)
    if(!near)continue
    for(const d of [-1,1]){
      const [U,V]=f.pt(x+.836*d,.786)
      b.post(U,2.958,V,.474,.025,iron,5)
      lathe(b,U,V,[[2.787,.042],[2.841,.134],[2.954,.134],[3.045,.043]],0xffe6b9,-1,8)
    }
  }
  f.box(u,3.533,8.982,.396,1.281,ivory,.641,A.dressed,3,true)
  f.lip(u,3.791,9.151,.201,1.393,0xad8748,.003,true)
  f.lip(u,4.793,9.046,.169,1.331,0xffcf90,.003,true)
  f.panel(u-4.462,3.746,8.924,1.061,0x713720,1.271)
  f.sign(u,3.923,7.018,.763,'V I C T O R I A','#6c3226','#ffe8a4',1.398,'bold',54)
  f.sign(u,5.358,2.514,.449,'TEATER','#514538','#ffdd8f',.494,'bold',24)
  if(near)for(const d of [-1,1])for(let n=0;n<3;n++)f.panel(u+d*(3.772+.174*n)-.042,3.895,.091,.796,ivory,1.327)
}
function hollandia(b,q,near){
  row(b,q,near,{
    sides:{0:{n:5}},tile:A.plaster,stone:ivory,wall:0xf9ecd0,trim:0xf4eee0,style:1,
    base:4.261,width:.54,relief:.164,rise:(k,j)=>j<=1?.177:0,
    bay(b,f,w,near,i,h){
      const u=w*.5,door={trim:0xd9cebd,rock:0x896443}
      f.panel(0,0,w,h,0xfffbf3,.024,A.plaster,[0,0,w/3,1])
      for(const s of [-1,1]){
        const x=u+s*3.272
        stoneShop(b,f,x,6.362,h-.285,'',near,{stock:'bakery',frame:0x6b4934,trim:0xfff9ea,arch:1.393})
        const [X,Z]=f.pt(x+s*2.166,.611)
        if(near){
          b.post(X,.052,Z,.557,.246,0x866349,9,.307)
          lathe(b,X,Z,[[.555,.169],[.761,.352],[1.247,.287],[1.893,.054]],0x32552e,-1,7)
        }
      }
      f.sign(u,3.655,4.952,.591,'H O L L A N D I A','#faf6ed','#493226',.49,'bold',39)
      const g=elevation(b,f.pt(u-1.673,.303),f.pt(u+1.673,.303))
      streetDoor(g,1.673,.091,2.313,2.829,door,'8',true,145)
      g.lip(1.673,2.944,3.107,.172,.34,ivory,.047,true)
      if(near){
        for(const s of [-1,1])sconce(b,g,1.673+s*1.464,2.41,.647,.144)
        blade(b,f,1.872,3.677,1.402,.728,'HOLLANDIA','#362322','#f9dead',true)
      }
    },
    balcony:(k,j)=>k===2&&j===2,
    cap(b,f,H,i,near){if(near)ridgeBays(b,f,H,3,near)}
  })
}
function sushi(b,q,near){
  row(b,q,near,{
    sides:{1:{n:7}},base:3.961,wall:0xe8d8ba,tile:A.dressed,trim:ivory,style:0,relief:.295,
    width:.528,rise:.342,
    bay(b,f,w,near,i,h){
      const step=w/5
      for(let j=0;j<5;j++)stoneShop(b,f,(j+.5)*step,step,h,
        j===1?'AIKO SUSHI':j===3?'URBAN TURBAN':null,near,{door:j===1||j===3,seed:j,stock:'counter'})
      if(near)blade(b,f,step*.554,3.054,.994,.592,'AIKO','#181817','#eab562',true)
    },
    balcony:(k,j)=>j<=2&&(k===0||k===6),cap(b,f,H,i,near){if(near)ridgeBays(b,f,H,4,near)}
  })
}
function sciFi(b,q,near){
  const bg='#171818',fg='#ffd725'
  row(b,q,near,{
    sides:{0:{n:5},2:{n:5},3:{n:13}},wall:0xead8b4,tile:A.plaster,stone:0xf3ebdb,
    trim:ivory,base:3.988,width:.531,relief:.119,
    bay(b,f,w,near,i,h){
      const l=i===3?0:i===0?w-11.984:0
      if(i!==2){
        const W=i===0?11.834:12.652
        frontage(f,l+.058,W,h-.152,i===3?'SCIENCE FICTION BOKHANDELN':'SF BOKHANDELN',
          near,{entry:i===3?.67:-1,step:2.543,stock:'books',frame:black,bg,fg,labelHeight:.719})
        if(near&&i===3){
          blade(b,f,.599,3.297,1.044,.792,'SF',bg,fg,near)
          f.sign(1.131,3.033,1.591,.811,'Bokhandel · Saturnus',bg,fg,.472,'@planet',49)
        }
      }
      if(i===3){
        frontage(f,13.012,7.319,h-.087,null,near,{stock:'office',frame:iron})
        streetDoor(f,22.407,.102,1.742,2.69,{trim:limestone,rock:iron},'26',true,q.id)
        frontage(f,24.332,w-24.505,h-.138,null,near,{stock:'fashion',frame:0x535748})
      }else if(i===0)streetDoor(f,2.043,.099,1.616,2.878,{trim:ivory,rock:iron},'',false,q.id)
      else frontage(f,.105,w-.221,h-.093,null,near,{stock:'office',frame:0x52463f})
    },
    balcony:(k,j,n,i)=>j<=3&&k%5===1,cap(b,f,H,i,near){if(near&&i===3)ridgeBays(b,f,H,7,near)}
  })
}
export function southTables(data,nav,add,claim){
  for(const q of data.houses)if(q.id===605575||q.id===519567){
    tables(data,nav,claim,q,'Södra Förstadsgatan',cafe=>{
      if(q.id===519567)cafe(0,[3.172,5.811,11.115,13.756],[1.382,15.32],0,null,0x6d5036,1.499)
      if(q.id===605575)cafe(1,[6.553,8.924,11.547,18.066],[.251,13.283],0x773f3b,[15.816,'INDISKT'],0x9c6637,1.279)
    })
  }
}


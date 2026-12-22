import * as T from 'three'

// A two-channel height field for the *reflected* shoreline. Canals,
// castle moat and park ponds all read their real surroundings. Water
// never triggers a second render. At this scale a ripple should only
// resolve the silhouette and tint of a crown or building, not a window.
export function bankHeight(data,props){
  const n=1024,board=document.createElement('canvas')
  board.width=board.height=n
  const c=board.getContext('2d',{willReadFrequently:true})
  c.translate(592,325)
  c.scale(.33,.33)
  c.globalCompositeOperation='lighten'
  for(const q of data.houses){
    if(q.base>2||q.covered)continue
    c.fillStyle='rgb('+Math.min(255,Math.round((q.h+q.rise*.61)*3.3))+',0,0)'
    c.beginPath()
    for(const ring of q.poly){
      c.moveTo(...ring[0])
      for(let j=1;j<ring.length;j++)c.lineTo(...ring[j])
      c.closePath()
    }
    c.fill('evenodd')
  }
  for(const p of props)if(p.kind==='tree'&&!p.covered){
    c.fillStyle='rgb(0,'+Math.min(255,Math.round(p.h*13.85))+',0)'
    c.beginPath()
    c.arc(p.x,p.z,p.h*.441,0,Math.PI*2)
    c.fill()
  }
  const bytes=c.getImageData(0,0,n,n).data
  const pixels=new Uint8Array(n*n*2)
  for(let i=0;i<n*n;i++){
    pixels[2*i]=bytes[4*i]
    pixels[2*i+1]=bytes[4*i+1]
  }
  const map=new T.DataTexture(pixels,n,n,T.RGFormat)
  map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}

// March only reflected rays on open water. The slope and distance
// account for looking DOWN from the quay across a depressed canal.
// Inverse rotation below is the Builder Kit ES transform from places.js.
export const shoreline=`
  if(mmWorld.y<-.31 && refl.y<.945 && vViewPosition.z<172.){
    vec2 heading=mat2(.275,.961,-.961,.275)*refl.xz;
    float reach=3.71;
    float openWater=1.;
    vec3 mirrored=vec3(0.);
    for(int k=0;k<8;k++){
      float height=mmWorld.y+max(.012,refl.y)*reach;
      vec2 uv=((mmLocal+heading*reach)*.33+vec2(592.,325.))/1024.;
      vec2 H=textureLod(mmBank,uv,0.).rg*vec2(77.27,18.41);
      float green=smoothstep(.04,3.8,H.g)*smoothstep(-2.01,2.52,H.g-height);
      float brick=smoothstep(.03,3.1,H.r)*smoothstep(-1.6,2.,H.r-height);
      float cut=max(green,brick)*openWater*(1.-smoothstep(74.,143.,reach));
      vec3 colour=mix(vec3(.185,.146,.119),vec3(.071,.117,.044),green);
      mirrored+=colour*cut*(.41+.84*clamp(height/max(max(H.x,H.y),1.),.05,1.));
      openWater-=cut;
      reach*=1.622;
    }
    float strength=.91*(1.-smoothstep(104.,172.,vViewPosition.z));
    bright=mix(bright,bright*openWater+mirrored,strength);
  }
`

// A near curtain wall uses the same height field as the water pass.
// Two sparse samples distinguish a window opening onto a plaza or park
// from one looking into a tight street. The tiny reflected windows and
// tree clusters come from our original reflection strip, not a second
// scene render. Fade to the standard skyline before the near-detail swap.
export const facadeLight=`
  if(cell==31.&&vViewPosition.z<56.){
    vec2 hdir=mat2(.275,.961,-.961,.275)*refl.xz;
    float nearD=10.4,farD=24.2;
    vec2 base=(mmLocal*.33+vec2(592.,325.))/1024.;
    vec2 h0=textureLod(mmBank,base+hdir*(nearD*.33/1024.),0.).rg*vec2(77.27,18.41);
    vec2 h1=textureLod(mmBank,base+hdir*(farD*.33/1024.),0.).rg*vec2(77.27,18.41);
    vec2 m0=smoothstep(vec2(-1.),vec2(1.9),h0-mmWorld.y-nearD*refl.y)*smoothstep(vec2(.6),vec2(3.2),h0);
    vec2 m1=smoothstep(vec2(-2.),vec2(3.4),h1-mmWorld.y-farD*refl.y)*smoothstep(vec2(.8),vec2(4.5),h1);
    float skyline=max(m0.x,m1.x*.92);
    float leaves=max(m0.y,m1.y*.87*(1.-m0.x));
    float high=smoothstep(-.127,.102,refl.y);
    vec3 pavement=mix(vec3(.113,.115,.117),sky,high);
    vec3 trees=vec3(.074,.141,.058)*(1.-.878*street.r+.47*street.b);
    vec3 opposite=mix(pavement,street,skyline);
    opposite=mix(opposite,trees,leaves*.86*high);
    float fade=(1.-smoothstep(27.,56.,vViewPosition.z))*(1.-.67*grazing);
    bright=mix(bright,opposite,fade);
  }
`


// Original painted surfaces. All weathering is baked once into the shared maps.
export function shelterGlass(c,w,h,sceneRandom){
  const gradient=c.createLinearGradient(0,0,0,h)
  for(const [p,color] of [[0,'#bcd4dc'],[.46,'#ccdee1'],[.54,'#8da8ad'],[1,'#81979a']])gradient.addColorStop(p,color)
  c.fillStyle=gradient;c.fillRect(0,0,w,h)
  // Retain the original 45 two-sample streaks in the district seed sequence.
  // Later trees and water keep the same geometry and noise as the base scene.
  for (let i = 0; i < 45; i++) {
    c.fillStyle = '#e6eff009'
    c.fillRect(sceneRandom() * w, 0, 1 + sceneRandom() * 4, h)
  }
  let state=731
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<140;i++){
    const x=noise()*w,y=noise()*h
    c.strokeStyle=i%4?'#ffffff24':'#334a4c38'
    c.lineWidth=.4+noise()
    c.beginPath();c.moveTo(x,y);c.lineTo(x+noise()*7-3,y+2+noise()*17);c.stroke()
  }
  const grime=c.createLinearGradient(0,h*.79,0,h)
  grime.addColorStop(0,'#3f4a4200');grime.addColorStop(1,'#3f4a4266')
  c.fillStyle=grime;c.fillRect(0,h*.79,w,h*.21)
}
export function departureBoard(c,w,h){
  c.fillStyle='#172c30';c.fillRect(0,0,w,h)
  c.fillStyle='#ced7c9';c.fillRect(14,12,w-28,3)
  c.fillStyle='#e7f0e6';c.font='bold 39px sans-serif';c.fillText('Avgångar',25,59)
  c.font='bold 29px sans-serif';c.fillStyle='#d5dfda';c.fillText('Exempeltider',226,59)
  c.font='bold 35px sans-serif'
  for(const [i,line] of ['Värnhem','Triangeln'].entries()){
    const y=102+i*44
    c.fillStyle='#2e4648';c.fillRect(22,y+10,w-44,2)
    c.fillStyle='#ffc878';c.fillText(i?'02':'01',25,y);c.fillText(line,112,y);c.fillText(i?'8 min':'3 min',w-137,y)
  }
}

export function entrancePlate(c,w,h){
  c.fillStyle='#223a40';c.fillRect(0,0,w,h)
  c.fillStyle='#285362';c.fillRect(6,6,w-12,h-12)
  c.strokeStyle='#e0e1c9';c.lineWidth=3;c.strokeRect(13,13,w-26,h-26)
  c.fillStyle='#fff6db';c.font='bold 66px sans-serif';c.fillText('Entré',116,90)
  c.beginPath();c.moveTo(30,66);c.lineTo(59,42);c.lineTo(59,56);c.lineTo(96,56)
  c.lineTo(96,74);c.lineTo(59,74);c.lineTo(59,89);c.closePath();c.fill()
  for(const x of [19,w-19])for(const y of [19,h-19]){
    c.fillStyle='#796e59';c.fillRect(x-3,y-3,6,6)
    c.fillStyle='#c7c1ac';c.fillRect(x-2,y-2,3,2)
  }
  c.fillStyle='#aa926d'
  for(const [x,y,n] of [[4,26,2],[69,5,9],[72,h-7,5],[w-17,h-7,6],[w-8,43,3]])
    c.fillRect(x,y,n,2)
}

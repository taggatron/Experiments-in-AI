// Light and vapour positions are measured in the cropped building portraits.
// Every cycle follows simulation time, so pause and replay freeze the effects.
function structureFX(c,u,x,y,w,h,t){
  if(![0,1,2,9].includes(u.k)||!u.id)return
  const phase=t+u.id*.183,alpha=c.globalAlpha
  c.save()
  c.translate(x,y)
  function glow(px,py,r,col,a){
    if(a<.006)return
    let X=px*w,Y=py*h,R=r*w
    let g=c.createRadialGradient(X,Y,0,X,Y,R)
    g.addColorStop(0,col);g.addColorStop(1,col+'00')
    c.globalAlpha=alpha*Math.min(1,a)
    c.fillStyle=g;c.fillRect(X-R,Y-R,2*R,2*R)
  }
  function lamp(px,py,col,a,r=.035){
    glow(px,py,r,col,a*.72)
    glow(px,py,r*.22,'#fff9e0',a)
  }
  function plume(px,py,smoke){
    for(let i=0;i<10;i++){
      const q=(phase*(smoke ? .32:.55)+i*.1)%1
      const dx=q*(.14+.035*Math.sin(i*14+phase*2))
      glow(px+dx,py-q*.33,.016+q*.086,smoke?'#2a3341':'#f4ffff',Math.sin(q*Math.PI)*(smoke ? .47:.22))
    }
  }
  if(!u.build){
    const blink=Math.pow(Math.max(0,Math.cos(phase*4.1)),12)
    if(u.k===0){
      lamp(.464,.007,'#ff3116',blink,.024)
      lamp(.26,.104,'#ff3116',blink,.018)
      plume(.37,.295,false)
      for(const [px,py] of [[.451,.739],[.605,.586],[.722,.532],[.839,.556]]){
        lamp(px,py,'#ff9a32',.68+.11*Math.sin(phase*4+px*8),.041)
      }
      glow(.653,.69,.14,'#ffac44',.13+.035*Math.sin(phase*3))
    }else if(u.k===1){
      for(const [i,[px,py]] of [[.234,.811],[.693,.617],[.821,.457],[.917,.313]].entries()){
        lamp(px,py,'#ffb347',.32+.62*Math.pow(.5+.5*Math.cos(phase*3-i*1.4),4),.044)
      }
    }else if(u.k===2){
      lamp(.19,.014,'#ff210f',blink,.049)
      lamp(.18,.22,'#ff210f',.4+blink*.6,.041)
      if(u.cd>.81)lamp(.99,.083,'#7edfff',Math.min(1,(u.cd-.81)*9),.14)
    }else if(u.k===9){
      lamp(.839,.424,'#ffab37',.65+.28*Math.cos(phase*3),.07)
    }
    if(u.h<[2000,800,450][u.k]*.45)plume(.47,.43,true)
  }
  c.restore()
}

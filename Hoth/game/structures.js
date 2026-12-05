// Light, vapour, Base Tier badges, and Imperial facility ambient effects.
// Every cycle follows simulation time, so pause and replay freeze the effects.
function structureFX(c,u,x,y,w,h,t){
  if(![0,1,2,9,14,15,16,17,18,20,21].includes(u.k)||!u.id)return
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
  function tierBadge(lvl,emp){
    if(lvl<2)return
    c.save();c.globalAlpha=alpha*.95
    const bx=w*.5,by=h*.05
    c.fillStyle=emp?'#2a1218ee':'#102333ee'
    c.strokeStyle=lvl===3?'#ffd866':emp?'#ff6b5c':'#58e0ff'
    c.lineWidth=1.5
    c.beginPath();c.roundRect(bx-24,by-10,48,18,4);c.fill();c.stroke()
    c.fillStyle=lvl===3?'#ffe484':'#fff'
    c.font='bold 10px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText('LV '+lvl+(lvl===3?' ★':''),bx,by-1)
    c.restore()
  }
  if(!u.build){
    const blink=Math.pow(Math.max(0,Math.cos(phase*4.1)),12)
    const pulse=.5+.5*Math.sin(phase*3.2)
    if(u.k===0){
      lamp(.464,.007,'#ff3116',blink,.024)
      lamp(.26,.104,'#ff3116',blink,.018)
      plume(.37,.295,false)
      for(const [px,py] of [[.451,.739],[.605,.586],[.722,.532],[.839,.556]]){
        lamp(px,py,'#ff9a32',.68+.11*Math.sin(phase*4+px*8),.041)
      }
      glow(.653,.69,.14,'#ffac44',.13+.035*Math.sin(phase*3))
      const lvl=eco.rebel.baseLevel
      if(lvl>=2)glow(.5,.45,.28,'#4cdbff',.08+.04*pulse)
      if(lvl>=3)glow(.5,.32,.22,'#ffd966',.11+.05*pulse)
      tierBadge(lvl,false)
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
    }else if(u.k===14){
      // Landed Imperial Carrier awaiting Engineer transformation
      glow(.28,.69,.13,'#ff9e38',.22+.08*pulse)
      lamp(.54,.59,'#ff3824',blink,.032)
      for(const [px,py] of [[.694,.045],[.985,.148]])glow(px,py,.045,'#5ad8ff',.25+.1*pulse)
    }else if(u.k===15){
      // Imperial Base
      lamp(.58,.03,'#ff2a1f',blink,.028)
      lamp(.18,.50,'#ff3528',.5+.5*pulse,.03)
      lamp(.45,.58,'#ff3528',.5+.5*pulse,.03)
      glow(.26,.72,.14,'#ff9a38',.24+.06*pulse)
      const lvl=eco.empire.baseLevel
      if(lvl>=2)glow(.48,.46,.28,'#ff4a3d',.09+.04*pulse)
      if(lvl>=3)glow(.48,.34,.22,'#ffd866',.11+.05*pulse)
      tierBadge(lvl,true)
    }else if(u.k===16){
      // Imperial Hangar
      lamp(.26,.22,'#ff3024',blink,.035)
      lamp(.67,.35,'#ff3024',blink,.035)
      glow(.34,.69,.15,'#ff9f3a',.25+.06*pulse)
    }else if(u.k===17){
      // Troop Barracks
      lamp(.58,.08,'#ff3024',blink,.03)
      lamp(.84,.16,'#ff3024',1-blink,.026)
      glow(.28,.75,.09,'#ffaa42',.18+.06*pulse)
    }else if(u.k===18){
      // Walker Factory
      lamp(.21,.18,'#ff3c26',blink,.035)
      glow(.42,.69,.16,'#ff9832',.28+.09*Math.sin(phase*7))
      plume(.62,.20,false)
    }else if(u.k===20){
      // Imperial Turret
      lamp(.45,.15,'#ff2519',.5+.5*blink,.05)
      if(u.cd>.81)lamp(.04,.35,'#ff543d',Math.min(1,(u.cd-.81)*9),.16)
    }else if(u.k===21){
      // Imperial Reactor
      glow(.50,.48,.22,'#5ceeff',.35+.18*pulse)
      lamp(.50,.42,'#b8fbff',.6+.4*pulse,.08)
    }
    if(u.h<maxHp(u)*.45&&u.k!==9)plume(.47,.43,true)
  }
  c.restore()
}

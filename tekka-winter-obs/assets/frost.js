// TEKKA WINTER · Frost ornaments. Canvas is transparent; OBS camera and game holes stay clear.
(() => {
  function draw(canvas) {
    if (canvas.dataset.drawn) return;
    canvas.dataset.drawn = '1';
    const W = canvas.width, H = canvas.height, c = canvas.getContext('2d');
    if (!c) return;
    let seed = 26122026;
    const rnd = () => {seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296};
    const R = (a,b) => a+(b-a)*rnd();
    const full = canvas.dataset.frost === 'full';
    c.clearRect(0,0,W,H);
    // Fine drifting snow and cold star glints behind the broadcast information.
    if(full) {
      for(let i=0;i<450;i++){
        const x=R(25,W-25),y=R(15,H-15),s=R(.35,2.4);
        c.beginPath();c.arc(x,y,s,0,Math.PI*2);c.fillStyle='rgba(195,232,255,'+R(.12,.63)+')';c.fill();
      }
      for(let i=0;i<17;i++){
        const x=R(45,W-45),y=R(30,H-30),r=R(5,16);
        const g=c.createRadialGradient(x,y,0,x,y,r*3.2);
        g.addColorStop(0,'rgba(215,250,255,.82)');g.addColorStop(.14,'rgba(111,220,255,.42)');g.addColorStop(1,'rgba(30,180,255,0)');
        c.fillStyle=g;c.fillRect(x-r*3.2,y-r*3.2,r*6.4,r*6.4);
        c.strokeStyle='rgba(220,248,255,.64)';c.lineWidth=.8;
        c.beginPath();c.moveTo(x-r,y);c.lineTo(x+r,y);c.moveTo(x,y-r*.75);c.lineTo(x,y+r*.75);c.stroke();
      }
    }
    function line(x,y,xx,yy,a,w){
      c.strokeStyle='rgba(174,227,255,'+a+')';c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
    }
    function fern(x,y,angle,len,depth,alpha){
      const ex=x+Math.cos(angle)*len,ey=y+Math.sin(angle)*len;
      line(x,y,ex,ey,alpha,depth>1?1.35:.65);
      if(depth<1 || len<7)return;
      for(let i=0;i<5;i++){
        const t=.14+i*.165,xx=x+(ex-x)*t,yy=y+(ey-y)*t;
        for(let side of [-1,1]){
          const a=angle+side*R(.42,1.05),l=len*(1-t)*R(.23,.48);
          fern(xx,yy,a,l,depth-1,alpha*R(.45,.84));
        }
      }
    }
    // Ice crystals taper into the content at the four corners, never filling the camera.
    for(const [x,y,ax,ay] of [[0,0,1,1],[W,0,-1,1],[0,H,1,-1],[W,H,-1,-1]]){
      const angle=Math.atan2(ay,ax);
      for(let i=0;i<21;i++){
        const ox=x+ax*R(-18,50),oy=y+ay*R(-18,45);
        fern(ox,oy,angle+R(-.88,.88),R(36,full?152:105),i%4===0?2:1,R(.22,.62));
      }
    }
    for(let side of [0,1]) {
      for(let i=0;i<24;i++){
        const x=side?W+R(-6,6):R(-6,6),y=R(75,H-75);
        fern(x,y,(side?Math.PI:0)+R(-.8,.8),R(10,full?62:36),i%6===0?2:1,R(.2,.48));
      }
    }
    for(let i=0;i<12;i++){
      const side=i%2, x=R(130,W-130), y=side?H+R(-8,4):R(-4,8);
      fern(x,y,(side?-Math.PI/2:Math.PI/2)+R(-.65,.65),R(12,46),1,R(.2,.48));
    }
    function flake(x,y,r,alpha,spin){
      for(let i=0;i<6;i++){
        const a=spin+Math.PI*i/3;
        const ex=x+Math.cos(a)*r,ey=y+Math.sin(a)*r;
        line(x,y,ex,ey,alpha,1.25);
        for(let t of [.45,.74])for(let sign of [-1,1]){
          const bx=x+Math.cos(a)*r*t,by=y+Math.sin(a)*r*t,ba=a+sign*.8;
          line(bx,by,bx+Math.cos(ba)*r*.23,by+Math.sin(ba)*r*.23,alpha,.9);
        }
      }
    }
    for(let i=0;i<10;i++){
      const x=i%2?R(W-54,W-18):R(18,54),y=R(100,H-100);
      flake(x,y,R(12,34),R(.25,.55),R(0,Math.PI));
    }
  }
  window.TekkaFrost = () => document.querySelectorAll('canvas[data-frost]').forEach(draw);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',window.TekkaFrost);else window.TekkaFrost();
})();

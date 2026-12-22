const { chromium } = require('playwright'); const fs=require('fs'); const {spawn}=require('child_process');
const uri=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
const FPS=25, T=18;
const page=`<body style="margin:0;background:#000"><canvas id=c width=1280 height=720></canvas><script>
const k=1.28,X=[43,145,247,348,450,551,652,754,856,957].map(v=>v*k),Y=[41,136,234,331,428,523].map(v=>v*k);
const R=(c,r)=>[X[c],Y[r],X[c+1]-X[c],Y[r+1]-Y[r]], M=(c,r)=>{const q=R(c,r);return[q[0]+q[2]/2,q[1]+q[3]/2]};
const cl=(v)=>Math.max(0,Math.min(1,v)), ez=v=>1-Math.pow(1-cl(v),3);
let s=7; const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
// tile: [c, r, lands, lit from, cut at, back at]
const tiles=[[5,2,2.7],[6,2,4.2],[7,2,5.7],[4,1,8.9],[3,1,10.1],[2,1,11.3]].map(t=>({c:t[0],r:t[1],at:t[2],lit:t[2]+.35}));
const CUT=13,BACK=15.4; const left=[3,4,5];
const level=(i,t)=>{const a=tiles[i];let v=cl((t-a.lit)/.45);const j=left.indexOf(i);if(j>=0){const off=CUT+.15+j*.28,on=BACK+.35+j*.25;if(t>off)v=Math.min(v,1-cl((t-off)/.18));if(t>on)v=cl((t-on)/.35)}return v};
const flick=(v,t)=>v>0&&v<1?v*(.55+.45*Math.sin(t*70)):v;
let A,D;const g=c.getContext('2d');
function sparks(x,y,t0,t,n,col){const e=t-t0;if(e<0||e>.7)return;s=Math.floor(t0*1000)+11;g.lineCap='round';for(let i=0;i<n;i++){const a=rnd()*6.28,v=60+rnd()*190,px=x+Math.cos(a)*v*e,py=y+Math.sin(a)*v*e+160*e*e;g.strokeStyle=col;g.globalAlpha=1-e/.7;g.lineWidth=2.2;g.beginPath();g.moveTo(px,py);g.lineTo(px-Math.cos(a)*9,py-Math.sin(a)*9);g.stroke()}g.globalAlpha=1}
function glow(x,y,r,col,al){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col);q.addColorStop(1,'rgba(255,190,80,0)');g.globalCompositeOperation='lighter';g.globalAlpha=al;g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);g.globalCompositeOperation='source-over';g.globalAlpha=1}
function runner(path,t0,d,t){const e=(t-t0)/d;if(e<0||e>1)return;const p=path.map(q=>M(...q)),f=e*(p.length-1),i=Math.min(p.length-2,Math.floor(f)),u=f-i,x=p[i][0]+(p[i+1][0]-p[i][0])*u,y=p[i][1]+(p[i+1][1]-p[i][1])*u;glow(x,y,46,'rgba(255,235,170,1)',.95);glow(x,y,16,'rgba(255,255,255,1)',1)}
const lit=(c0,r0,v)=>{if(v<=0)return;const q=R(c0,r0);g.globalAlpha=v;g.drawImage(A,...q,...q);g.globalAlpha=1};
window.draw=t=>{g.drawImage(D,0,0);
 for(let c0=0;c0<9;c0++)for(let r0=0;r0<5;r0++){const edge=(c0==0||c0==8)&&r0%2==0,pl=c0==4&&r0==2,i=tiles.findIndex(a=>a.c==c0&&a.r==r0);if(edge||pl)continue;let on=i>=0&&t>=tiles[i].at;if(i==3&&t>CUT&&t<BACK)on=false;if(on)continue;const q=R(c0,r0);g.fillStyle='rgba(7,18,26,.72)';g.fillRect(q[0]+2,q[1]+2,q[2]-4,q[3]-4)}
 const p=flick(cl((t-1)/.5),t);lit(4,2,p);const m=M(4,2);glow(m[0],m[1],120+8*Math.sin(t*3),'rgba(255,190,90,1)',.32*p);
 tiles.forEach((a,i)=>{if(!(i==3&&t>CUT&&t<BACK+.0))lit(a.c,a.r,flick(level(i,t),t))});
 const th=flick(cl((t-6.6)/.9),t);lit(8,2,th);const w=M(8,2);glow(w[0],w[1],150,'rgba(255,200,110,1)',.5*th*(1-cl((t-7.6)/1.4)*.6));
 const rg=(t-6.7)/1.1;if(rg>0&&rg<1){g.strokeStyle='rgba(255,225,150,'+(1-rg)+')';g.lineWidth=5*(1-rg)+1;g.beginPath();g.arc(w[0],w[1],40+rg*150,0,6.3);g.stroke()}
 runner([[4,2],[5,2]],2.75,.35,t);runner([[4,2],[5,2],[6,2]],4.2,.4,t);runner([[4,2],[5,2],[6,2],[7,2],[8,2]],5.75,.85,t);
 runner([[4,2],[4,1]],8.95,.35,t);runner([[4,2],[4,1],[3,1]],10.1,.4,t);runner([[4,2],[4,1],[3,1],[2,1]],11.3,.45,t);runner([[4,2],[4,1],[3,1],[2,1]],15.45,.7,t);
 // cards fly in
 const fly=(c0,r0,at,from)=>{const e=(t-(at-.75))/.75;if(e<0||e>=1)return;const q=R(c0,r0),u=ez(e),x=from[0]+(q[0]+q[2]/2-from[0])*u,y=from[1]+(q[1]+q[3]/2-from[1])*u,z=1.35-.35*u;g.save();g.translate(x,y);g.rotate((1-u)*1.9);g.scale(z,z);g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=26*(1.2-u);g.shadowOffsetY=22*(1.1-u);g.drawImage(D,...q,-q[2]/2,-q[3]/2,q[2],q[3]);g.shadowColor='transparent';g.strokeStyle='#d9b36a';g.lineWidth=3;g.strokeRect(-q[2]/2,-q[3]/2,q[2],q[3]);g.restore()};
 const f1=[1240,760],f2=[60,760],f3=[640,-60];fly(5,2,2.7,f1);fly(6,2,4.2,f2);fly(7,2,5.7,f3);fly(4,1,8.9,f2);fly(3,1,10.1,f1);fly(2,1,11.3,f3);fly(4,1,BACK,f1);
 tiles.forEach(a=>{const q=M(a.c,a.r);sparks(q[0],q[1],a.at+.02,t,14,'#ffe9a8')});
 const q=M(4,1);sparks(q[0],q[1],CUT,t,60,'#a9e2ff');sparks(q[0],q[1]+20,CUT+.18,t,40,'#ffffff');sparks(q[0],q[1],BACK+.02,t,18,'#ffe9a8');
 if(t>CUT&&t<CUT+.22)glow(q[0],q[1],220,'rgba(150,215,255,1)',.9);
 const f=cl(t/.6)*cl((${T}-t)/.6);if(f<1){g.fillStyle='rgba(0,0,0,'+(1-f)+')';g.fillRect(0,0,1280,720)}};
window.ready=(async()=>{const L=u=>new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.src=u});A=await L('${uri('a-painted-v.jpg')}');D=await L('${uri('a-dark-v.jpg')}')})();
</script></body>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});await p.setContent(page);await p.evaluate(()=>window.ready);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',''+FPS,'-i','-','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','silent.mp4'],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<FPS*T;i++){const d=await p.evaluate(t=>{draw(t);return c.toDataURL('image/jpeg',.92)},i/FPS);if(!ff.stdin.write(Buffer.from(d.split(',')[1],'base64')))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();})();

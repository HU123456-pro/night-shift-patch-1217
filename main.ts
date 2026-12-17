const {mkdirSync,writeFileSync} = require('node:fs')
const {crc32,deflateSync} = require('node:zlib')

const S=3, W=1024*S, pixels=new Uint8ClampedArray(W*W*3)
const {sin,cos,PI,ceil,min,max}=Math
let seed=71
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function rgb(c){return [c>>16,(c>>8)&255,c&255]}

// Intersect each scanline with the contour and fill alternating spans.
function shape(c,p,opacity=1){
  const stops=Array.isArray(c)?c:[c,c]
  const colors=stops.map(rgb)
  let lo=Infinity,hi=-Infinity
  const spans=[]
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    let x=p[j]*S,y=p[j+1]*S,u=p[i]*S,v=p[i+1]*S
    if(y>v){[x,u]=[u,x];[y,v]=[v,y]}
    lo=min(lo,y); hi=max(hi,v)
    for(let r=max(0,ceil(y-.5));r<min(W,v-.5);r++)
      (spans[r]??=[]).push(x+(u-x)*(r+.5-y)/(v-y))
  }
  spans.forEach((xs,y)=>{
    xs.sort((a,b)=>a-b)
    const t=(y+.5-lo)/(hi-lo)*(colors.length-1),k=Math.floor(t)
    const [a,b,d]=colors[k].map((v,i)=>v+(colors[k+1][i]-v)*(t-k))
    for(let n=0;n<xs.length;n+=2){
      let i=(y*W+max(0,ceil(xs[n]-.5)))*3
      const end=(y*W+min(W,ceil(xs[n+1]-.5)))*3
      for(;i<end;i+=3){
        pixels[i]+=(a-pixels[i])*opacity
        pixels[i+1]+=(b-pixels[i+1])*opacity
        pixels[i+2]+=(d-pixels[i+2])*opacity
      }
    }
  })
}
function oval(c,x,y,w,h=w,angle=0,alpha=1){
  const p=[],steps=max(20,ceil(Math.sqrt(max(w,h))*7))
  for(let i=0;i<steps;i++){
    const a=i*2*PI/steps,u=w*cos(a),v=h*sin(a)
    p.push(x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle))
  }
  shape(c,p,alpha)
}
function box(c,x,y,w,h,r=0){
  const p=[]
  for(let i=0;i<4;i++)for(let j=0;j<=22;j++){
    const a=(i+j/22)*PI/2
    p.push(x+(i===0||i===3?w-r:r)+r*cos(a),y+(i<2?h-r:r)+r*sin(a))
  }
  shape(c,p)
}
function line(c,w,...p){
  for(let i=0;i<p.length;i+=2){
    let x=p[i],y=p[i+1]
    oval(c,x,y,w/2)
    if(i){
      let u=p[i-2],v=p[i-1],a=Math.atan2(y-v,x-u),dx=w*sin(a)/2,dy=-w*cos(a)/2
      shape(c,[x+dx,y+dy,u+dx,v+dy,u-dx,v-dy,x-dx,y-dy])
    }
  }
}
function smooth(c,...p){
  const q=[],n=p.length
  for(let i=0;i<n;i+=2)for(let j=0;j<20;j++)for(let h=i;h<=i+1;h++){
    const a=p[(h+n-2)%n],b=p[h],d=p[(h+2)%n],e=p[(h+4)%n],t=j/20
    q.push(b+.5*t*(d-a+t*(2*a-5*b+4*d-e+t*(3*b-a-3*d+e))))
  }
  shape(c,q)
}
function star(c,x,y,r){
  shape(c,[x,y-r,x+r*.19,y-r*.21,x+r*.8,y,x+r*.19,y+r*.21,x,y+r,x-r*.19,y+r*.21,x-r*.8,y,x-r*.19,y-r*.21])
}

const ink=0x0c1932,paper=0xffedc2,red=0xff5839,ice=0x55dada
box(0xe9d7b2,0,0,1024,1024)
for(const [r,c] of [[487,ink],[472,red],[462,ink],[343,paper],[335,ink],[318,red],[309,ink]])oval(c,512,512,r)

const glyph={
 N:'08004840',I:'0040 2028 0848',G:'41301001071838474424',
 H:'0008 4048 0444',T:'0040 2028',S:'413010010314344547381807',
 F:'080040 0434',O:'011030414738180701',P:'08003041433404',
 E:'40000848 0434',R:'08003041433404 2448',A:'080310304348 0545'
}
function label(word,dir){
  const step=dir===1?.211:.243
  for(let i=0;i<word.length;i++){
    if(word[i]===' ')continue
    let a=(i-(word.length-1)/2)*step
    for(let path of glyph[word[i]].split(' ')){
      let p=[]
      for(let j=0;j<path.length;j+=2){
        let u=(+path[j]-2)*12,v=405-dir*(+path[j+1]-4)*9.5
        p.push(512+v*sin(a)+u*cos(a),512+dir*(u*sin(a)-v*cos(a)))
      }
      line(paper,16,...p)
    }
  }
}
label('NIGHT SHIFT',1)
label('OPERATOR',-1)
for(let s of [-1,1]){
  star(red,512+s*404,512,47)
  for(let y of [430,594])oval(ice,512+s*395,y,8)
}
oval(paper,512,335,106)
oval(ink,550,299,97)
for(const [x,y,r] of [[344,326,29],[655,338,22],[568,275,24],[723,375,9],[387,286,6]])star(ice,x,y,r)
shape(ice,[282,430,512,493,742,430,693,656,512,784,331,656])
for(let s of [-1,1]){
  const wing=(c,...p)=>shape(c,p.map((v,i)=>i%2?v:512+s*v))
  wing(paper,0,481,255,374,213,562,0,725)
  wing(ink,0,513,230,414,181,582,0,693)
  oval(ink,512+s*111,539,115)
  oval(paper,512+s*111,539,94)
  oval(red,512+s*111,539,76)
  oval(ink,512+s*111,539,51)
  star(paper,512+s*111,539,37)
  wing(ink,0,483,226,405,164,423,39,481)
  wing(ice,0,477,253,379,194,444,0,516)
  box(ice,512+s*236-22,481,44,117,17)
  line(ink,8,512+s*236,509,512+s*236,570)
  for(let i=0;i<3;i++){
    const x=512+s*(259-i*28)
    line(red,10,x,674+i*23,x-s*21,674+i*23)
  }
}
line(ink,32,749,570,749,620,703,658,625,658)
line(paper,14,749,570,749,620,703,658,625,658)
box(ink,573,630,97,56,26)
box(red,584,640,75,36,17)
shape(red,[462,600,512,544,562,600,512,706])
shape(0xffb94c,[462,600,512,544,512,706])

// Box-filter subpixels, then apply PNG Sub prediction.
const rows=Buffer.alloc(1024*3073)
for(let y=0;y<1024;y++) {
  let pos=y*3073
  rows[pos++]=1
  const prev=[0,0,0]
  for(let x=0;x<1024;x++)for(let k=0;k<3;k++){
    let sum=0
    for(let j=0;j<S;j++)for(let i=0;i<S;i++)sum+=pixels[((y*S+j)*W+x*S+i)*3+k]
    const value=Math.round(sum/(S*S))
    rows[pos++]=value-prev[k]
    prev[k]=value
  }
}
function uint(x){const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(name,data){
  const block=Buffer.concat([Buffer.from(name),data])
  return Buffer.concat([uint(data.length),block,uint(crc32(block))])
}
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([uint(1024),uint(1024),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))])
const dir=process.env.OUTPUT_DIR || '/output'
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/entry.png',png)

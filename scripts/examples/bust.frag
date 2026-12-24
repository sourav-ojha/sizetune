#version 300 es
// Computer-made head-and-shoulders test picture for the example files (scripts/gen-examples.mjs). No real person, no stock photo.
precision highp float;
uniform vec2 uRes; uniform vec2 uOff; out vec4 o;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r;}
vec3 smile(vec3 p){return p-vec3(0,.8*p.x*p.x,0);}
float skin(vec3 p){vec3 q=vec3(abs(p.x),p.yz),u=smile(p),v=vec3(abs(u.x),u.yz);
 float d=ell(p-vec3(0,.34,-.04),vec3(.60,.70,.68));
 d=smin(d,ell(p-vec3(0,-.17,.12),vec3(.49,.57,.50)),.24);
 d=smin(d,ell(p-vec3(0,-.60,.36),vec3(.23,.13,.16)),.18);          // chin
 d=smin(d,ell(q-vec3(.29,-.02,.42),vec3(.17,.14,.14)),.14);          // cheeks
 d=smin(d,cap(p,vec3(0,.28,.60),vec3(0,-.02,.76),.050),.10);         // nose bridge
 d=smin(d,ell(p-vec3(0,-.06,.75),vec3(.085,.07,.085)),.06);
 d=smin(d,ell(q-vec3(.075,-.085,.69),vec3(.05,.04,.055)),.04);
 d=smin(d,cap(q,vec3(.10,.33,.575),vec3(.36,.33,.47),.045),.10);     // brow ridge
 d=smax(d,-ell(q-vec3(.235,.19,.66),vec3(.135,.085,.12)),.09);       // sockets
 d=smin(d,ell(u-vec3(0,-.300,.600),vec3(.165,.030,.070)),.035);      // lips
 d=smin(d,ell(u-vec3(0,-.365,.590),vec3(.140,.038,.070)),.035);
 d=smax(d,-cap(v,vec3(0,-.332,.685),vec3(.15,-.330,.60),.008),.02);
 d=smin(d,ell(q-vec3(.60,.10,-.06),vec3(.06,.17,.11)),.05);          // ears
 d=smin(d,cap(p,vec3(0,-.45,-.08),vec3(0,-1.25,-.14),.30),.14);      // neck
 return d;}
float eyes(vec3 p){vec3 q=vec3(abs(p.x),p.yz);return length(q-vec3(.235,.185,.455))-.125;}
float lids(vec3 p){vec3 q=vec3(abs(p.x),p.yz)-vec3(.235,.185,.455);float s=length(q)-.138;return max(s,-(q.y-.030+.10*abs(q.x)*abs(q.x)*8.));}
float hair(vec3 p){float d=ell(p-vec3(0,.44,-.10),vec3(.675,.72,.74));
 float line=.62+.10*cos(p.x*4.+.6)-.10*abs(p.x);
 line+=.05*(n3(vec3(p.x*26.,1.,p.z*8.))-.5)+.035*(n3(vec3(p.x*80.,4.,p.z*20.))-.5);
 float front=smoothstep(-.15,.30,p.z);
 d=smax(d,mix(-.62,line,front)-p.y+0.*p.x,.10);
 float st=n3(vec3(p.x*70.+p.y*6.,p.y*5.,p.z*22.))*.5+n3(vec3(p.x*160.+p.y*10.,p.y*9.,p.z*40.))*.5;
 return d-.020*st;}
float cloth(vec3 p){vec3 q=vec3(abs(p.x),p.yz);
 float d=ell(p-vec3(0,-2.05,-.18),vec3(1.32,1.02,.66));
 d=smin(d,ell(q-vec3(1.02,-1.62,-.18),vec3(.44,.40,.42)),.25);
 float col=max(abs(length((p-vec3(0,-1.02,-.11)).xz)-.385)-.05,abs(p.y+.98+.12*p.z)-.12);
 d=smin(d,ell(p-vec3(0,-1.30,-.12),vec3(.60,.34,.56)),.2);d=smin(d,col-.03,.26);
 float rib=sin(p.x*95.)*.5+.5,row=sin(p.y*70.+abs(fract(p.x*15.1)-.5)*5.)*.5+.5;
 return d-.010*rib*row-.006*fbm(p*9.);}
vec2 map(vec3 p){vec2 r=vec2(skin(p),1.);float d=eyes(p);if(d<r.x)r=vec2(d,2.);d=lids(p);r.x=r.y==1.?smin(r.x,d,.015):r.x;if(d<r.x)r=vec2(d,1.);
 d=hair(p)*.7;if(d<r.x)r=vec2(d,3.);d=cloth(p)*.7;if(d<r.x)r=vec2(d,4.);return r;}
vec3 nrm(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x);}
float sh(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<40;i++){float d=map(p+l*t).x;r=min(r,7.*d/t);t+=clamp(d,.02,.2);if(r<.01||t>3.)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<6;i++){float d=.045*float(i);s+=w*(d-map(p+n*d).x);w*=.7;}return clamp(1.-2.2*s,0.,1.);}
vec3 shade(vec2 fc){vec2 uv=(fc-.5*uRes)/uRes.y;vec3 ro=vec3(0,-.10,6.2),rd=normalize(vec3(uv.x,uv.y-.035,-1.95));
 vec3 key=normalize(vec3(-.62,.62,.80)),fill=normalize(vec3(.8,.15,.7));
 vec3 bg=mix(vec3(.80,.84,.88),vec3(.62,.68,.74),smoothstep(.1,.95,length(uv-vec2(-.12,.12))))*(1.+.015*(fbm(vec3(uv*7.,2.))-.5));
 float t=4.2;vec2 m=vec2(0);bool hit=false;for(int i=0;i<150;i++){m=map(ro+rd*t);if(m.x<.0006*t){hit=true;break;}t+=m.x*.8;if(t>9.)break;}
 if(!hit)return bg;
 vec3 p=ro+rd*t,n=nrm(p,m.y>2.5?.0025:.0015),c;float gl=.2,sp=24.;
 if(m.y==1.){c=vec3(.66,.43,.32);c*=.93+.14*fbm(p*5.);c=mix(c,vec3(.72,.33,.27),.35*smoothstep(.22,.0,length((vec3(abs(p.x),p.yz)-vec3(.31,-.05,.55)))));
  float lip=smoothstep(.02,-.02,min(ell(smile(p)-vec3(0,-.300,.600),vec3(.165,.034,.10)),ell(smile(p)-vec3(0,-.365,.590),vec3(.140,.042,.10))));c=mix(c,vec3(.55,.24,.22),.75*lip);
  vec3 q=vec3(abs(p.x),p.yz);vec3 qb=vec3(q.xy,0);float br=cap(qb,vec3(.115,.345,0),vec3(.235,.385,0),.020);br=min(br,cap(qb,vec3(.235,.385,0),vec3(.37,.345,0),.012));
  float hr=n3(vec3((q.x+q.y*.8)*150.,(q.y-q.x*.5)*22.,1.));float bs=smoothstep(.016,.002,br+.016*hr)*(p.z>.2?1.:0.);c=mix(c,vec3(.075,.05,.038),bs*(.62+.38*hr));
  float lash=smoothstep(.012,.0,abs(length(q-vec3(.235,.185,.455))-.138))*smoothstep(.02,.0,abs(q.y-.232));c=mix(c,vec3(.08,.05,.04),lash*.8);
  n=normalize(n+.10*(vec3(n3(p*140.),n3(p*140.+9.),n3(p*140.+20.))-.5));gl=.28;sp=18.;}
 else if(m.y==2.){vec3 q=vec3(abs(p.x),p.yz)-vec3(.235,.185,.455);float r=length(q.xy);c=mix(vec3(.86,.84,.82),vec3(.23,.13,.07)*(.7+.6*n3(vec3(atan(q.y,q.x)*9.,r*30.,1.))),smoothstep(.062,.057,r));c=mix(c,vec3(.015),smoothstep(.028,.024,r));gl=1.6;sp=240.;}
 else if(m.y==3.){float s=n3(vec3(p.x*90.+p.y*8.,p.y*6.,p.z*30.));c=mix(vec3(.035,.024,.020),vec3(.13,.085,.06),s);gl=.35;sp=14.;}
 else{c=mix(vec3(.09,.17,.27),vec3(.13,.23,.34),fbm(p*30.));gl=.06;sp=6.;}
 float d=max(dot(n,key),0.)*sh(p+n*.01,key),f=max(dot(n,fill),0.),a=ao(p,n);
 vec3 hv=normalize(key-rd);float s=pow(max(dot(n,hv),0.),sp)*gl*d;
 vec3 wrap=m.y==1.?vec3(.20,.06,.03)*max(0.,.5+.5*dot(n,key))*(1.-d)*a:vec3(0);
 vec3 L=c*(d*vec3(1.75,1.66,1.55)+f*.42*vec3(.8,.9,1.)*a+.34*a*(.7+.3*n.y))+wrap*.6+s;
 return mix(L,L+.05*bg,pow(1.-max(dot(n,-rd),0.),3.)*a);}
void main(){vec2 f=gl_FragCoord.xy+uOff;vec3 c=vec3(0);for(int i=0;i<4;i++)c+=shade(f+vec2(float(i&1),float(i>>1))*.5-.25);c/=4.;
 c=c/(1.+.28*c);c=pow(clamp(c*1.12,0.,1.),vec3(1./2.2));
 uvec2 ug=uvec2(f);uint r=ug.x*1597334677u^ug.y*3812015801u;r=(r^(r>>15))*2246822519u;r=(r^(r>>13))*3266489917u;float g=float(r&65535u)/65535.+float(r>>16)/65535.-1.;c+=g*.022;o=vec4(c,1);}

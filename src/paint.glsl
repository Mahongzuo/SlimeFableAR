uniform float element, hunger, bond, sparkle;
uniform vec2 lips;
uniform vec3 inkColor;
float spot(vec2 p,vec2 r){return 1.-smoothstep(.92,1.06,length(p/r));}
vec3 expression(vec3 c, vec2 p){
 vec3 dark=vec3(.176,.112,.095);
 vec3 milk=vec3(1.,.982,.829);
 vec2 eye=p-vec2(0.,.285);
 float side=sign(eye.x);
 eye.x=abs(eye.x)-.203;
 eye.x-=eye.y*.095*side;
 float shut=max(max(uBlink,1.-smoothstep(.17,.64,uFacePose.y)),step(.0,side)*uFaceExtra.z);
 float wide=.052*uFacePose.x;
 eye.y-=.04*shut*(1.-pow(min(abs(eye.x)/wide,1.),2.))*sign(uFacePose.z);
 vec2 r=vec2(wide,mix(.132*uFacePose.y,.016,shut));
 if(element>2.5)c=mix(c,milk,.79*spot(eye,r+.010));
 c=mix(c,dark,spot(eye,r));
 c=mix(c,vec3(.385,.262,.145),.9*spot(eye+vec2(0.,.025),r*.78)*smoothstep(.0,.095,-eye.y));
 vec2 glint=eye-vec2(-.014*side,.063);
 c=mix(c,milk,(1.-shut)*spot(glint,vec2(.017,.032)));
 c=mix(c,milk,(1.-shut)*sparkle*spot(eye+vec2(-.016*side,.053),vec2(.012,.022)));
 vec2 cheek=vec2(abs(p.x)-.35,p.y-.067);
 float pink=uFaceExtra.x*.34+.18;
 c=mix(c,vec3(1.,.53,.43),pink*exp(-dot(cheek*9.,cheek*9.)));
 for(int i=-1;i<=1;i++){
  vec2 mark=cheek-vec2(float(i)*.048,0.);
  mark.x-=.46*mark.y;
  c=mix(c,vec3(1.,.435,.335),.99*spot(mark,vec2(.010,.061)));
 }
 if(uFaceExtra.y>.35&&hunger<.35){
  float pout=spot(p-vec2(0.,.037-.045*pow(min(1.,abs(p.x)*14.),2.)),vec2(.065,.018));
  return mix(c,dark,pout);
 }
 vec2 m=p/vec2(.092+uFaceMouth.x*.09+.066*hunger,.118+.022*uFaceMouth.y+.129*hunger);
 if(uFacePose.z<-.10&&hunger<.1)m*=2.3;
 float d=mix(max(length(vec2(m.x,m.y*.78)),m.y+.12*(1.-m.x*m.x)+.36)-.99,
             length(m)-1.,hunger);
 c=mix(c,dark,1.-smoothstep(-.024,.052,d));
 vec3 inner=mix(vec3(.57,.175,.10),vec3(1.,.535,.33),smoothstep(-.04,.03,.67-length((m+vec2(-.16,.86))*vec2(.63,.84))));
 return mix(c,inner,1.-smoothstep(-.132,-.061,d));
}
vec3 paint(vec3 N,vec2 p){
 float z=pos.z, ang=atan(z,pos.x+.00001);
 float height=pos.y;
 float rim=1.-smoothstep(.0,.42,max(0.,N.z));
 float hem=1.-smoothstep(-.81,-.14,height);
 float back=1.-smoothstep(-.82,.0,z);
 vec2 uv=vec2(.5+.432*p.x+.074*z*back,.50+.505*(height-.10)-.05*z);
 // Blend in a second projection around the flanks to avoid stretched edge texels.
 float flank=smoothstep(.53,.95,abs(p.x))*smoothstep(.55,.92,length(pos.xz));
 vec2 sideUV=vec2(.5+.43*z*sign(p.x),uv.y);
 float pulse=.5+.5*sin(t*3.8);
 if(element<.5)uv.y+=.018*sin(p.x*6.-t*2.+z*3.)*hem;
 else if(element<1.5)uv.x+=.016*sin(t*5.+height*7.+p.x*9.);
 else if(element<2.5)uv.y+=.014*sin(p.x*14.+t*2.+z*4.);
 else if(element<3.5)uv.x+=.004*sin(height*41.+t*8.)*pow(pulse,8.);
 else if(element>4.5)uv+=.015*vec2(cos(t),sin(t));
 vec2 tile=vec2(mod(element,3.),1.-floor(element/3.));
 vec3 c=textureLod(baseCoat,(tile+clamp(uv,.016,.984))/vec2(3.,2.),clamp(log2(max(1.,length(fwidth(uv))*280.)),0.,3.)).rgb;
 if(flank>0.){
  vec2 seam=clamp(sideUV,.016,.984);
  c=mix(c,textureLod(baseCoat,(tile+seam)/vec2(3.,2.),1.).rgb,.8*flank);
 }
 vec3 light=vec3(1.,.986,.787);
 if(element<.5){
  c=mix(c,vec3(.73,.98,.57),.18);
  c+=vec3(.12,.088,.0)*pow(max(0.,sin(12.*height+sin(6.*ang)-t*2.)),6.)*hem;
 }else if(element<1.5){
  c+=vec3(.4,.31,.07)*exp(-6.*dot(p+vec2(.0,.39),p+vec2(.0,.39)))*(.48+.52*pulse);
 }else if(element<2.5){
  c+=vec3(.19,.23,.23)*pow(max(0.,sin(26.*height+sin(6.*ang+t*2.)+t*2.)),8.)*(.16+hem+back);
 }else if(element<3.5){
  c+=vec3(.41,.32,.13)*smoothstep(.53,.86,c.r)*pow(pulse,6.);
 }else if(element<4.5){
  c*=.98+.075*floor((N.y-N.x)*3.)/3.;
 }else{
  c+=.50*smoothstep(.49,.97,c.r)*sin(t*3.+p.x*18.+p.y*12.);
 }
 c*=.951+.075*N.y-.066*N.x;
 c=mix(c,light,rim*(.32+.18*max(0.,-N.x)));
 float wave=sin(13.*ang+.22*sin(32.*ang)-4.*height);
 float cord=smoothstep(-.81,-.67,height)*(1.-smoothstep(-.65,-.32,height));
 c+=cord*(pow(max(wave,0.),4.)*vec3(.19,.146,.064)-.12*max(0.,-wave));
 c=mix(c,inkColor,.48*(1.-smoothstep(-.814,-.735,height)));
 // Highlights travel with the light. Markings and the face stay on the rest mesh.
 if(height>.26){
 c=mix(c,light,.66*oval(N.xy-vec2(-.48,.775),vec2(.157,.046),.74,.68)*smoothstep(.3,.45,N.z));
 c=mix(c,light,.73*spot(N.xy-vec2(-.282,.844),vec2(.039,.028))*step(.4,N.z));
 c=mix(c,light,.45*oval(N.xy-vec2(.62,.647),vec2(.117,.041),-.86,.56)*step(.3,N.z));
 }
 if(bond>.5){
  vec2 star=vec2(fract(ang*1.90986+.5)-.5,height+.40+.085*cos(6.*ang+element));
  float a=abs(star.x)*.62+abs(star.y);
  if(element<.5)a=length(star*vec2(.55,1.))+.038*sin(star.x*12.);
  else if(element<1.5)a=length(star*vec2(.75,.75))+.027*sin(star.x*20.-star.y*9.);
  else if(element<2.5)a=abs(length(star*vec2(.53,.98))-.074)*3.6;
  else if(element<3.5)a=abs(star.x*.69-star.y*.43+step(0.,star.y)*.049)+.61*abs(star.y);
  else if(element>4.5)a=sqrt(abs(star.x)*.6)*sqrt(abs(star.y))+.29*a;
  c=mix(c,light,(1.-smoothstep(.088,.102,a))*(.7+.3*pulse));
 }
 if(z>.05)c=mix(c,expression(c,p-lips),smoothstep(.05,.30,z));
 return c;
}
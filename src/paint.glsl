// Project the supplied wind-slime painting onto the rest surface. Brushwork
// stays in material coordinates through squash, shear and airborne motion.
vec3 pigment(vec2 p){return textureLod(art,vec2(p.x/852.,1.-p.y/1846.),clamp(log2(max(.8,length(fwidth(pos.xy)*vec2(185.,104.)))),0.,2.)).rgb;}
float ellipse(vec2 p,vec2 r){return length(p/r);}
vec3 paint(vec3 N,vec2 p){
 vec2 q=vec2(460.+320.*pos.x,1446.-200.*pos.y*.99639+27.17*pos.z);
 float front=clamp(N.z,0.,1.);
 float rim=1.-smoothstep(.0,.33,front);
 // Sample inward along the extreme rim, clear of the sky, grass and ink.
 float skirt=smoothstep(1485.,1580.,q.y);
 float safe=1.-smoothstep(.02,.38,pos.z);
 q.x-=(q.x-460.)*(safe*.049+skirt*.125);
 q.y+=safe*clamp((1400.-q.y)*.055,0.,9.);
 vec2 v=q;
 float faceArea=1.-smoothstep(.78,1.,length((q-vec2(385.,1364.))/vec2(202.,114.)));
 v-=gaze*vec2(134.,92.)*faceArea*smoothstep(.12,.42,pos.z);
 vec2 lip=v-vec2(374.,1393.);
 float talk=1.-smoothstep(32.,58.,length(lip));
 v-=lip*vec2(clamp((uFaceMouth.x-.115)*2.6,-.08,.14),uFaceMouth.y*.135)*talk;
 vec3 c=pigment(v);
 // The cut-off hem in the meadow is reconstructed with a clean second painting.
 vec2 coatUV=vec2(.5+pos.x*.436,.5+.475*pos.y-.030*pos.z);
 coatUV.x=mix(coatUV.x,.5,.018*rim);
 vec3 coat=texture2D(baseCoat,coatUV).rgb;
 float stop=1499.-39.*smoothstep(480.,668.,q.x)+10.*sin(q.x*.029);
 float hem=smoothstep(stop-29.,stop+35.,q.y);
 c=mix(c,coat,hem);
 c=mix(c,vec3(.94,1.,.68),rim*.24*(1.-skirt));
 float angle=atan(pos.z,pos.x);
 float wave=sin(13.*angle+.22*sin(32.*angle)-4.*pos.y);
 float cord=smoothstep(-.81,-.67,pos.y)*(1.-smoothstep(-.65,-.32,pos.y));
 float shine=pow(max(wave,0.),4.);
 c+=cord*(shine*vec3(.15,.116,.024)-.12*max(0.,-wave));
 float crease=1.-smoothstep(-.813,-.723,pos.y);
 c*=1.-crease*.24;
 c=mix(c,vec3(.97,.97,.69),.25*shine*cord);
 // Replace the two eye patches only during a blink or expressive arc.
 float closed=max(uBlink,1.-smoothstep(.17,.64,uFacePose.y));
 if(closed>.001){
  for(int i=0;i<2;i++){
   vec2 eye=i==0?vec2(327.,1332.):vec2(454.,1337.);
   vec2 ep=v-eye;
   ep.x+=ep.y*(i==0?.53:.14);
   float field=1.-smoothstep(.79,1.,ellipse(ep,vec2(25.,36.)));
   vec3 bg=mix(pigment(v-vec2(20.+ep.x,0.)),pigment(v+vec2(20.-ep.x,0.)),smoothstep(-20.,20.,ep.x));
   float d=clamp(ep.x/21.,-1.,1.);
   float height=1.-closed;
   vec2 shape=vec2(ep.x,ep.y+(1.-d*d)*(uFacePose.z<0.?-9.:10.)*closed);
   float arch=ellipse(shape,vec2(18.,3.9+height*23.));
   float ink=1.-smoothstep(.78,1.18,arch);
   vec2 lid=v;
   lid.y=eye.y+ep.y/max(.05,height);
   lid.x-=(lid.y-v.y)*(i==0?.53:.14);
   vec3 iris=abs(lid.y-eye.y)<28.?pigment(lid):bg;
   vec3 wink=mix(bg,vec3(.18,.129,.078),ink);
   c=mix(c,mix(iris,wink,smoothstep(.60,.91,closed)),field);
  }
 }
 if(uFacePose.z<-.10){
  vec2 mp=v-vec2(374.,1393.);
  float field=1.-smoothstep(.8,1.,ellipse(mp,vec2(53.)));
  float d=ellipse(mp,vec2(11.,8.));
  c=mix(c,mix(coat,vec3(.27,.139,.06),1.-smoothstep(.88,1.,d)),field*smoothstep(.1,.42,-uFacePose.z));
 }
 // Blend to a separate face-free coat around the sides and the back.
 // Use the rest coordinates so brush marks do not swim when the camera orbits.
 vec2 backUV=vec2(.5+.395*pos.x+.04*pos.z,.50+.444*pos.y+.014*pos.z);
 vec3 back=texture2D(baseCoat,backUV).rgb;
 float wrap=1.-smoothstep(.012,.225,pos.z);
 vec3 unseen=back*(.935+.05*N.y-.038*N.x);
 unseen*=1.-crease*.23;
 unseen+=cord*shine*vec3(.108,.093,.022);
 c=mix(c,unseen,wrap);
 c=mix(c,vec3(.94,1.,.70),.14*rim);
 return c;
}
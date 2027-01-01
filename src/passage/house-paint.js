// Display-referred colours, like the surrounding trees and meadows.
// px is a half pixel on the actual plane in metres. Zoom brings the same
// glass, shutters and courses back into focus at any viewing distance.
export const housePaint = /* glsl */ `
  uniform vec4 parishClock;
  float px, fine, joinery, rooms, evening;
  const vec3 wick=vec3(1.,.616,.263);
  const vec3 oak=vec3(.388,.233,.151);
  const vec3 ivory=vec3(.963,.908,.791);

  float band(float x,float r){
    return smoothstep(-px,px,x+r)-smoothstep(-px,px,x-r);
  }
  float panel(vec2 p,vec2 r){return band(p.x,r.x)*band(p.y,r.y);}
  float joint(float x,float spacing,float width){
    return band((fract(x/spacing+.5)-.5)*spacing,width);
  }
  vec3 plaster(){
    float tone=choice(27.5);
    if(kind!=3)return mix(vec3(.881,.688,.469),ivory,smoothstep(.06,.89,tone));
    // Lime, yellow ochre, brick dust, muted celadon and sandstone.
    vec3 lime=ivory;
    if(tone<.22)lime=vec3(.887,.653,.363);
    else if(tone<.41)lime=vec3(.875,.56,.407);
    else if(tone<.58)lime=vec3(.636,.722,.637);
    else if(tone<.79)lime=vec3(.814,.722,.589);
    return lime*(.884+.14*choice(37.72));
  }
  vec3 lacquer(){
    float stain=choice(8.7);
    return stain<.38?vec3(.219,.361,.277):(stain<.67?vec3(.537,.184,.128):vec3(.226,.329,.368));
  }

  vec3 sash(vec3 wall,vec3 light,vec2 p,vec2 pane,float tenant,bool shop,bool shutters){
    float x=abs(p.x), y=p.y;
    float open=smoothstep(.433,.61,tenant);
    vec3 glass=vec3(.048,.076,.114)+diffuse*vec3(.129,.177,.202);
    glass*=.736+.25*y/pane.y+.321*tenant;
    glass+=wick*open*evening*(.5+.49*tenant);
    float window=panel(p,pane);
    // At cruising height keep only the household and the glass area.
    // The finer work can span many windows in a single fragment quad.
    if(joinery==0.)return mix(wall,glass,window);
    vec3 plain=wall;
    vec3 surround=kind==3?ivory:oak;
    // Open pairs of painted shutters with two battens and a louvred panel.
    if(shutters){
      float leaf=x-pane.x*1.45-.122;
      float slat=joint(y,.129,.022);
      float crossbar=band(abs(y)-.73*pane.y,.055);
      vec3 paint=light*lacquer()*(.86+.25*crossbar-.19*fine*slat);
      wall=mix(wall,paint,band(leaf,pane.x*.399)*band(y,pane.y+.093));
    }
    if(kind==3 && !shop && part==WALL){
      // Some streets favour triangular pediments over long lintels.
      float top=y-pane.y-.267;
      if(choice(11.93)>.56)top-=.32*max(0.,pane.x+.34-x);
      float span=band(x,pane.x+.337);
      wall*=1.-.44*span*band(top+.108,.121);
      wall=mix(wall,ivory*light,span*band(top,.081));
    }
    vec2 edge=pane+vec2(.147,.163);
    wall*=1.-.44*panel(p+vec2(.047,.128),edge);
    wall=mix(wall,surround*light,panel(p,edge));
    wall=mix(wall,light*vec3(.18,.139,.118),panel(p,pane+.081));
    float ledge=band(y+pane.y+.147,.084)*band(x,pane.x+.258);
    wall=mix(wall,light*ivory,ledge);
    // Blinds, a transom and paired casements. Keep the same household
    // awake through the evening, regardless of which triangles are seen.
    if(fine>0.){
      float blind=smoothstep(.42,.51,y/pane.y+.81*fract(tenant*5.31));
      glass=mix(glass,ivory*light*.71+wick*.38*open*evening,.68*blind*fine);
      float bars=max(band(y-.34*pane.y,.035),band(x,.039));
      if(shop)bars=max(bars,band(x-.59*pane.x,.048));
      glass=mix(glass,light*surround,bars*fine);
    }
    return mix(mix(plain,wall,joinery),glass,window);
  }

  vec3 arcade(vec3 wall,vec3 light,vec2 p,vec2 bay,float tenant){
    float width=min(bay.x*.302,bay.y*.31);
    float y=p.y+.5*bay.y;
    float spring=bay.y*.855-width;
    float d=length(vec2(p.x,max(0.,y-spring)));
    float mask=band(d,width+.225);
    float opening=band(d,width);
    vec3 stone=light*ivory*(.936-.11*joint(y,.423,.017)*fine);
    wall=mix(wall,stone,mask);
    vec3 shop=sash(light*oak*.517,light,p,vec2(width-.12,bay.y*.384),tenant,true,false);
    shop*=1.-.519*smoothstep(width-.286,width,d);
    return mix(wall,shop,opening);
  }

  vec3 facade(vec2 p,vec3 n,vec3 light,float wear){
    bool town=kind==3, barn=kind==4, street=n.z>.8;
    float x=p.x, y=p.y;
    float span=.9*(abs(n.x)>.5?size.z:size.x);
    vec2 bay=vec2(span/bays(span),storey);
    vec2 cells=p/bay+vec2(.5,0.);
    vec2 id=floor(cells), q=(fract(cells)-.5)*bay;
    float corner=span*.5-abs(x);
    float wood=barn?1.:0.;
    if(kind==0 && seed>.414)wood=smoothstep(storey-px,storey+px,y);
    vec3 boards=oak*(.78+.55*choice(22.7));
    if(fine>0. && wood>0.){
      float seam=barn?joint(x,.241,.016):joint(y,.263,.019);
      boards*=1.-fine*(.32*seam+.145*wear);
    }
    vec3 paint=mix(plaster(),boards,wood);
    paint*=1.+wear*.134;
    if(town){
      float ground=1.-smoothstep(storey-px,storey+px,y);
      vec3 stone=vec3(.679,.565,.439)*(1.+.21*wear-.172*joint(y,.417,.022)*fine);
      paint=mix(paint,stone,.83*ground);
      if(joinery>0.){
        float ashlar=band(corner-.335,.269)*(1.-.34*joint(y,.511,.034)*fine);
        float column=band(abs(q.x)-.5*bay.x,.156)*step(.614,choice(8.7));
        float belt=band(q.y+.422*bay.y,.083)*step(.391,choice(16.88));
        float frieze=band(y-eaves+.262,.127);
        float trim=max(max(ashlar,column),max(.78*belt,frieze));
        paint=mix(paint,ivory,trim*joinery);
        paint*=1.-.278*joinery*band(y-storey+.189,.267);
      }
    }else if(joinery>0.){
      float beam=max(band(corner-.14,.137),band(y-storey,.122));
      paint=mix(paint,oak*.67,beam*joinery);
    }
    // Dress the downhill part of a foundation with staggered stone.
    float base=1.-smoothstep(.785-px,.785+px,y);
    if(base>0.){
      float mortar=0.;
      if(fine>0.)mortar=max(joint(y,.36,.016),joint(x+floor(y/.36)*.42,.84,.019));
      paint=mix(paint,vec3(.538,.494,.434)*(1.+.27*wear+.19*mortar*fine),base);
    }
    float shade=.492+.508*smoothstep(0.,town?1.13:1.75,eaves-y);
    shade*=.64+.36*smoothstep(-.05,.86,y);
    if(street){
      float under=smoothstep(-1.69,-.21,y-storey)*(1.-smoothstep(-.1,.03,y-storey));
      shade*=1.-.39*under*band(x,balcony()*size.x);
    }
    light*=shade;
    vec3 wall=paint*light;
    if(barn){
      float slash=band(abs(q.x)-.27,.072)*band(y-.693*eaves,.118*eaves);
      float brace=band(abs(q.x)-.84*bay.x*abs(y/eaves-.49),.079);
      wall*=1.-.34*rooms*max(brace,band(abs(q.x)-.5*bay.x,.128));
      return wall*(1.-.79*slash*rooms);
    }
    if(y<0.)return wall;
    vec3 far=wall*.849+wick*evening*(.039+.063*choice(10.47));
    if(rooms==0.)return far;
    bool entry=street && id.x==0. && id.y==0.;
    if(entry){
      vec2 door=vec2(entrance()*size.x,.81*storey);
      float trim=band(x,door.x+.258)*band(y,door.y+.243);
      wall=mix(wall,light*(town?ivory:oak),trim);
    }else{
      // Round the axis so tiny interpolation errors on an oblique wall
      // cannot switch a lamp on or off as the viewer pans.
      float side=dot(round(n.xz),vec2(.303,.419));
      float tenant=fract(seed*57.+dot(id,vec2(.629,.378))+.179*id.x*id.y+side);
      if(town && id.y==0. && (street || choice(13.71)>.37)){
        wall=arcade(wall,light,q,bay,tenant);
      }else{
        bool shutters=bay.x>3.18 && choice(5.43)>(town?.72:.136);
        float w=shutters?.17:.176+.045*choice(31.73);
        float h=town?.248+.049*choice(37.15):.273;
        vec2 pane=min(bay*vec2(w,h),vec2(.914,1.173));
        wall=sash(wall,light,q,pane,tenant,false,shutters);
      }
    }
    return mix(far,wall,rooms);
  }

  vec3 porch(vec3 light){
    float halfWidth=entrance()*size.x;
    float height=kind==4?.79*eaves:.81*storey;
    float u=abs(local.x), y=local.y;
    if(part==RETURN)return plaster()*light*.408;
    vec3 leaf=oak*(.81-.32*joint(u,.211,.015)*fine);
    if(kind==4){
      float diagonal=abs(2.*u/halfWidth-1.);
      float brace=band((abs(2.*y-height)-diagonal*height)*.5,.086);
      leaf*=.8+.691*max(brace,band(abs(y-height*.5)-height*.45,.09));
    }else{
      float field=band(u-.48*halfWidth,.316*halfWidth)*band(y-.422*height,.295*height);
      leaf*=1.-.27*field;
      leaf=mix(leaf,vec3(.82,.588,.277),band(u-.145,.031)*band(y-1.11,.16));
    }
    vec3 gate=leaf*light*(1.-.77*band(u,.041));
    if(kind!=4){
      float fan=band(y-height*.837,height*.087)*band(u,.82*halfWidth);
      gate=mix(gate,vec3(.116,.153,.177)*diffuse+wick*.43*evening,fan*rooms);
    }
    return y<0.?light*vec3(.298,.268,.227):gate;
  }

  vec3 gallery(vec2 p,vec3 light,float wear){
    if(awning()){
      vec3 canvas=kind==4?oak:lacquer();
      if(kind==3)canvas=mix(canvas,ivory,.82*joint(local.x,.704,.123)*rooms);
      return canvas*light*(part==DECK?.981:.704);
    }
    float y=local.y-storey;
    if(part==DECK)return light*oak*.616;
    float picket=joint(p.x,.192,.019);
    float rail=max(band(y-.969,.088),band(y+.079,.151));
    float carved=band(y-.578,.067)*joint(p.x,.384,.054);
    vec3 wood=kind==3?lacquer():oak;
    wood*=1.-(.61*picket+.56*carved)*fine+.17*wear;
    if(kind==0 && choice(9.92)>.38){
      float diamond=abs(fract(p.x/.729+.5)-.5)*.729+abs(y-.443);
      wood=mix(wood,ivory,.63*band(diamond-.191,.059)*rooms);
    }
    wood=mix(wood,kind==3?ivory:oak*.61,rail);
    return light*wood;
  }

  vec3 gable(float x,vec3 light,float wear){
    float rise=size.y-eaves;
    float y=(local.y-eaves)/rise;
    float edge=1.-y-abs(pattern.z)/.54;
    vec3 board=oak*(.84+.19*wear-.28*joint(x,.21,.019)*fine);
    vec3 face=kind==3 || (kind==0 && seed<.317)?plaster():board;
    float radius=min(.839,rise*.147);
    float height=(y-.357)*rise;
    float style=choice(23.41);
    if(kind==4){
      // Sliding hayloft hatch and its diagonal brace.
      vec2 hatch=vec2(1.38,1.21)*radius;
      float brace=band(.877*x-height,.078);
      face=mix(face,board*(.562+.59*brace),panel(vec2(x,height),hatch)*rooms);
    }else if(style<.34){
      float d=length(vec2(x,height));
      face=mix(face,ivory,band(d,radius+.139));
      float crossbar=max(band(x,.049),band(height,.049));
      face=mix(face,oak*.37,band(d,radius)*(1.-crossbar*fine));
    }else if(style<.78){
      // Paired louvres under the ridge.
      float u=abs(x)-radius*1.129;
      float d=max(length(vec2(u,max(0.,height-.39*radius))),-height-.382*radius);
      face=mix(face,ivory,band(d,radius*.593+.121));
      face=mix(face,oak*(.414+.453*joint(height,.176,.053)*fine),band(d,radius*.593));
    }else{
      float truss=max(band(x,.124),band(height+.618*radius,.091));
      face=mix(face,kind==3?ivory:oak*.53,truss*rooms);
    }
    return light*face*(.647+.34*smoothstep(.02,.24,edge));
  }

  vec3 roof(vec2 p,vec3 light,float wear){
    bool metal=tiles.b>=tiles.g*.965 && tiles.r<.49;
    float courses=1.-smoothstep(.067,metal?.37:.217,px);
    float relief=0.;
    if(courses>0.){
      if(metal)relief=.452*(joint(p.x,.733,.035)-.66*joint(p.x-.057,.733,.023));
      else{
        float stagger=p.x+.135*mod(floor(p.y/.347),2.);
        relief=.346*(joint(p.y,.347,.026)+.58*joint(stagger,.27,.014));
      }
    }
    float ridge=band(size.y-local.y,.143);
    float skirt=smoothstep(.22,1.56,local.y-eaves);
    vec3 coat=tiles*(.728+.261*skirt+.233*wear-relief*courses);
    coat=mix(coat,tiles*1.31,.89*ridge);
    if(kind<4 && rooms>0.){
      // Contact beneath the cheeks, lead flashing, and soot washed
      // downslope from the stack. Work in the frame of the roof ridge.
      vec2 span=crosswise()?size.zx:size.xz;
      vec2 offset=pattern.xz-additions.xy;
      float soot=length(offset*span*vec2(.91,.514));
      vec2 flashing=abs(offset*span);
      float lead=1.-smoothstep(.56-px,.85+px,max(flashing.x,flashing.y));
      float x=min(abs(pattern.x-additions.z),abs(pattern.x-additions.w));
      vec2 gap=max(vec2(0.),vec2(x-.083,abs(pattern.z-.281)-.087))*span;
      float dormer=1.-smoothstep(.06,.67+px,length(gap));
      coat*=1.-rooms*(.254*dormer+.268*(1.-smoothstep(.34,2.,soot)));
      coat=mix(coat,vec3(.337,.305,.275),lead*rooms);
    }
    return light*coat;
  }

  vec3 churchHall(vec2 p,vec3 n,vec3 light,float wear){
    float x=abs(p.x), y=p.y;
    vec3 stone=light*vec3(.681,.591,.488)*(.94+.179*wear);
    if(part==CORNICE)return stone*(.65+.35*smoothstep(-.2,.77,y));
    if(part==RETURN)return stone*.53;
    if(part==DOOR){
      float hinge=band(x-1.397,.616)*joint(y-1.436,2.597,.093);
      return oak*light*(.814-.48*hinge-.56*band(x,.061)-.23*joint(x,.281,.024)*fine);
    }
    // Five bays along the nave, three on the end wall. A semicircular
    // fanlight over the doors and a rose in the gable share the glass.
    bool end=abs(n.x)>.5;
    bool door=n.z>.5 && x<2.87;
    bool rose=part==GABLE;
    float bay=end?4.045:4.32;
    float u=door || rose?x:x-bay*round(x/bay);
    float spring=door?4.8:(rose?15.05:9.19);
    float radius=door?2.16:(rose?1.574:1.034);
    float v=y-spring;
    float d=length(vec2(u,rose?v:max(0.,v)));
    if(!door && !rose)d=max(d,3.664-y+radius);
    vec3 lime=ivory*light*(.975+.129*wear);
    float trim=max(band(x-(end?6.172:10.21),.357),band(y-1.036,.47));
    lime=mix(lime,stone,trim);
    lime*=.617+.383*smoothstep(0.,1.38,rose?19.75-y-.973*x:eaves-y);
    vec3 wall=mix(lime,stone,band(d,radius+.382)*rooms);
    wall=mix(wall,light*oak*.458,band(d,radius+.132)*rooms);
    float lead=max(joint(u,.649,.047),joint(v,1.22,.058));
    float lozenge=abs(u)+abs(fract(v*.41+.5)-.5)*1.37;
    vec3 glass=mix(vec3(.137,.267,.372),vec3(.581,.252,.161),band(lozenge,.574));
    glass=glass*(.327+.806*diffuse)+wick*evening*(.382+.193*choice(17.2));
    return mix(wall,glass*(1.-.747*lead*joinery),band(d,radius)*rooms);
  }

  vec3 clockTower(vec2 p,vec3 n,vec3 light,float wear){
    float u=abs(p.x), y=p.y;
    vec3 stone=plaster()*(.959+.12*wear);
    if(part==CORNICE)return light*ivory*.83;
    if(part==SPIRE){
      float bands=band(y-.75*size.y,.19)+band(y-.866*size.y,.16);
      vec3 zinc=mix(tiles,vec3(.311,.432,.374),seed);
      return light*mix(zinc,vec3(.894,.677,.346),clamp(bands+step(1.054*size.y,y),0.,1.));
    }
    stone=mix(stone,ivory,band(u-4.799,.39));
    if(part==WALL){
      float base=1.-smoothstep(1.558-px,1.558+px,y);
      stone=mix(stone,vec3(.592,.53,.453)*(.93+.28*wear),base);
      float aperture=band(u,.451)*joint(y-4.5,7.36,1.41)*(1.-base);
      stone*=1.-.82*aperture*rooms;
      if(n.z>.8 && y>0. && y<7.){
        float arch=length(vec2(u,max(0.,y-3.57)));
        stone=mix(stone,ivory,band(arch,2.104)*rooms);
        stone=mix(stone,oak*(.694-.21*band(u,.085)),band(arch,1.622)*rooms);
      }
      return light*stone*(.61+.39*smoothstep(-.1,1.66,y));
    }
    // Twin arched bell louvres and a gilded clock above the lintels.
    float arch=length(vec2(u-1.584,max(0.,y-.487*size.y)));
    float opening=band(arch,.969)*smoothstep(.43*size.y-px,.43*size.y+px,y);
    stone=mix(stone,oak*(.431+.381*joint(y,.293,.051)*fine),opening);
    // The viewer's right is up cross the outward wall normal.
    vec2 face=vec2(local.x*n.z-local.z*n.x,y-.596*size.y);
    float d=length(face);
    vec2 minute=parishClock.xy, hourHand=parishClock.zw;
    float hand=max(band(dot(face,vec2(minute.y,-minute.x)),.123)*band(dot(face,minute)-.84,1.144),
                   band(dot(face,vec2(hourHand.y,-hourHand.x)),.153)*band(dot(face,hourHand)-.642,.907));
    float hour=band(d-2.27,.214)*joint(atan(face.x,face.y)*2.27,1.1886,.085);
    vec3 enamel=vec3(.97,.83,.57)*light+wick*evening*.38;
    vec3 dial=mix(vec3(.184,.143,.112)*light,enamel,band(d,2.573)*(1.-max(hand,hour)));
    return mix(stone*light,dial,band(d,2.931));
  }

  float weather(vec2 p){
    // Explicit mip level permits skipping both grain reads on subpixel
    // buildings. High-frequency flecks disappear ahead of rain marks.
    if(rooms==0.)return 0.;
    float level=log2(px);
    float rain=textureLod(grain,p*vec2(.0013,.00024)+seed,level+.34).b-.5;
    float wear=.82*rooms*rain;
    if(joinery>0.)wear+=joinery*(textureLod(grain,p*vec2(.0031,.0017)+seed,level+1.57).r-.5);
    return wear;
  }

  vec3 finish(vec3 n,vec3 light,float footprint){
    if(part==FASCIA || part==SOFFIT)return light*oak*(part==FASCIA?.884:.532);
    px=footprint;
    fine=1.-smoothstep(.041,.185,px);
    joinery=1.-smoothstep(.241,.676,px);
    rooms=1.-smoothstep(.354,1.57,px);
    evening=1.-smoothstep(.013,.555,diffuse);
    vec2 plane=vec2(abs(n.x)>.5?local.z:local.x,local.y);
    if(part==PITCH || part==HIP){
      plane=vec2(abs(n.x)>abs(n.z)?local.z:local.x,local.y/max(.084,length(n.xz)));
      return roof(plane,light,weather(plane));
    }
    if((kind&3)==1){
      float wear=weather(plane);
      if(kind==5)return churchHall(plane,n,light,wear);
      return clockTower(plane,n,light,wear);
    }
    if(part==DOOR || part==RETURN)return porch(light);
    if(part==HOOD)return light*tiles*1.126;
    if(part==CHEEK)return light*oak*.836;
    if(part==CAP){
      float vent=1.-smoothstep(.019,.029,max(abs(pattern.x),abs(pattern.z)));
      return light*vec3(.346,.276,.238)*(1.-.775*vent*rooms);
    }
    float wear=weather(plane);
    if(part==WALL)return facade(plane,n,light,wear);
    if(part==CORNICE)return light*ivory*(.944+.106*wear);
    if(part==DECK || part==RAIL)return gallery(plane,light,wear);
    if(part==GABLE)return gable(plane.x,light,wear);
    if(part==FLUE){
      vec3 brick=mix(vec3(.609,.354,.234),ivory,choice(13.13));
      return light*brick*(.949-.26*joint(local.y,.191,.013)*fine+.106*wear);
    }
    vec2 scale=vec2(abs(n.x)>.5?size.z:size.x,(size.y-eaves)/.36);
    vec2 pane=scale*vec2(.043,.037);
    vec2 centre=scale*vec2(pattern.x,pattern.y-.824);
    return sash(oak*light,light,centre,pane,choice(7.68),false,false);
  }
`

// Far schools share water, shade and illumination with the near skins.
export const shoalLight=`
#ifdef SCHOOL
  {
    vec3 ray=reflect(dir,n);
    float fill=day*exp(-.033*h);
    float sky=fill*(1.-.74*shelter);
    float window=smoothstep(.45,.81,ray.y);
    float line=ray.y-.28;
    float horizon=exp(-10.*line*line);
    float direct=pow(max(0.,dot(ray,uSun)),45.);
    float sheen=.237+.34*horizon+.45*window+.93*direct;
    // The vertex stage has placed the unbent local XY in vUv.xy.
    // 12 and 14 are the two wrasse phases. 13 is blue-green chromis.
    // Approximate the mean plate reflection below the rig crossover.
    if(vUv.z>11.5) {
      float blue=1.-step(.5,abs(vUv.z-13.));
      float initial=step(13.5,vUv.z);
      if(vMat==5) {
        if(vUv.z<12.5) {
          float ridge=vUv.y-.013-.013*sin(vUv.x*6.);
          float stripe=min(abs(ridge),abs(ridge+.061+.014*sin(vUv.x*5.)));
          float w=max(.003,fwidth(vUv.y));
          float fore=1.-smoothstep(.133,.182,vUv.x);
          float band=(1.-smoothstep(.005-w,.012+w,stripe))*fore;
          col=mix(col,vec3(.323,.046,.09)*(.62*fill+.51*light),.77*band);
        }
        float back=smoothstep(.0,.136,vUv.y);
        float flank=1.-smoothstep(.071,.164,abs(vUv.y));
        vec3 scale=mix(vec3(.093,.122,.099)-initial*vec3(.033,.04,.045),vec3(.088,.241,.172),blue);
        scale*=.927+.183*flank-.272*back;
        scale.g-=initial*.025;
        float chin=1.-smoothstep(-.107,-.039,vUv.y);
        scale+=blue*vec3(-.013,-.015,.006)*chin;
        float equator=1.-smoothstep(.034,.154,abs(vUv.y-.008));
        scale+=blue*mix(vec3(.002,.054,.021),vec3(.019,.003,.004),equator);
        float operculum=smoothstep(.186,.235,vUv.x)*(1.-smoothstep(.292,.341,vUv.x));
        if(blue<.5) scale+=vec3(.082,-.014,.0)*operculum;
        vec3 coat=vec3(.124,.236,.329);
        col=col*vec3(.707,.679,.698)+sky*(scale+coat*(.129+.291*window+.353*direct+.11*horizon));
      } else if(vMat==6) {
        float shoulder=smoothstep(.045,.11,vUv.x);
        vec3 flank=mix(vec3(.227,.312,.371)-initial*vec3(.036,.028,.064),vec3(.134,.307,.301),blue);
        col=col*.392+seaHue(dir)*.174+sky*flank*(1.-.174*shoulder+.41*blue*shoulder);
      } else col+=sky*(.038+.077*window+.447*direct);
    } else if(vUv.z==11.) {
      if(vMat==5) {
        float pale=smoothstep(.07,.58,vColor.g);
        float stripe=1.-smoothstep(-.03,.023,vUv.y);
        vec3 sheen=vec3(.68,.88,.965);
        col*=vec3(.29,.335,.36);
        col+=sheen*sky*(.019+.117*window+.109*horizon+
          (.122+.236*stripe)*pale+.098*direct);
        col+=vColor*fill*.127+sky*vec3(.082,.069,.04)*(1.-pale);
      } else if(vMat==6) {
        col=mix(.591*col,seaHue(dir),.36)+fill*vec3(.167,.17,.131);
        col+=fill*.124*smoothstep(.057,.146,vUv.x)*(1.-smoothstep(.018,.075,abs(vUv.y)));
      } else col+=fill*(.138+.58*window+.73*direct);
    } else if(vMat==5) {
      float side=cos(6.2831853*vUv.x);
      float cheek=smoothstep(-.89,-.46,side)*(1.-smoothstep(.18,.91,side));
      float plate=cheek*smoothstep(.023,.23,vUv.y)*(1.-smoothstep(.891,.977,vUv.y));
      col*=vec3(.39,.393,.42);
      float bands=.69+.31*cos(side*5.3);
      col+=sky*(.034+plate*bands*sheen)*vec3(.71,.91,1.);
      col+=fill*vec3(.149,.212,.213)*(.29+.39*side+.62*plate);
    } else if(vMat==6) col=mix(.62*col,seaHue(dir),.33)+fill*vec3(.117,.169,.187);
    else col+=fill*(.21+.23*window+.78*direct);
  }
#endif
`

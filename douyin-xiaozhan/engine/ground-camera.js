"use strict";

// Euler views stay [yaw, pitch, zoom, bank, focus...]. Free orbit stores a
// unit quaternion as [x, y, z, w, zoom, focus...]. Camera up follows the
// featured face normal in each low-angle portrait.
((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || globalThis).GroundCamera=(()=>{
  const DRAG_SCALE=.009;
  const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=v=>{const m=Math.hypot(...v);return m>0?v.map(n=>n/m):v.slice()};
  const rigid=view=>Array.isArray(view)&&view.length>=8;
  function zoom(view){return rigid(view)?view[4]:view[2];}
  function focus(view){return (rigid(view)?view.slice(5,8):view.slice(4,7)).map(n=>n||0);}
  function withZoom(view,next){
    const out=view.slice();
    if(rigid(out))out[4]=next;else out[2]=next;
    return out;
  }
  function withFocus(view,next){
    const out=view.slice(),start=rigid(out)?5:4;
    for(let k=0;k<3;k++)out[start+k]=next[k]||0;
    return out;
  }
  function axes(view){
    if(rigid(view)){
      const [x,y,z,w]=norm(view.slice(0,4));
      return {
        right:[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],
        up:[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],
        eye:[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]
      };
    }
    const [yaw,pitch,zoomValue,bank=0]=view;
    const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
    const eye=[s*b,a,c*b],east=[c,0,-s],north=[-s*a,b,-c*a];
    const co=Math.cos(bank),si=Math.sin(bank);
    return {eye,right:east.map((v,i)=>co*v+si*north[i]),up:north.map((v,i)=>co*v-si*east[i])};
  }
  function pack(eye,up,zoomValue,look){
    const yaw=Math.atan2(eye[0],eye[2]),pitch=Math.asin(Math.max(-1,Math.min(1,eye[1])));
    const plain=axes([yaw,pitch,zoomValue]);
    const bank=Math.atan2(-dot(up,plain.right),dot(up,plain.up));
    return [yaw,pitch,zoomValue,bank,...look];
  }
  function habitat(face,azimuth,altitude,zoomValue,focusHeight=1.68,x=0,y=0){
    const frame=((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || globalThis).CubeState.faces[face];
    const h=altitude*Math.PI/180, a=azimuth*Math.PI/180;
    const eye=frame.normal.map((v,i)=>v*Math.sin(h)+Math.cos(h)*(Math.sin(a)*frame.right[i]-Math.cos(a)*frame.up[i]));
    const right=norm(cross(frame.normal,eye)),up=cross(eye,right);
    const look=frame.normal.map((v,i)=>v*focusHeight+frame.right[i]*x+frame.up[i]*y);
    return pack(eye,up,zoomValue,look);
  }
  // Blend orientation by the shortest rotation in 3D, including camera bank.
  function quaternion({right:r,up:u,eye:e}){
    const trace=r[0]+u[1]+e[2];
    if(trace>0){const k=2*Math.sqrt(1+trace);return [(u[2]-e[1])/k,(e[0]-r[2])/k,(r[1]-u[0])/k,k/4];}
    if(r[0]>u[1]&&r[0]>e[2]){const k=2*Math.sqrt(1+r[0]-u[1]-e[2]);return [k/4,(r[1]+u[0])/k,(e[0]+r[2])/k,(u[2]-e[1])/k];}
    if(u[1]>e[2]){const k=2*Math.sqrt(1+u[1]-r[0]-e[2]);return [(r[1]+u[0])/k,k/4,(u[2]+e[1])/k,(e[0]-r[2])/k];}
    const k=2*Math.sqrt(1+e[2]-r[0]-u[1]);return [(e[0]+r[2])/k,(u[2]+e[1])/k,k/4,(r[1]-u[0])/k];
  }
  function qmul(a,b){
    const [ax,ay,az,aw]=a,[bx,by,bz,bw]=b;
    return [aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz];
  }
  function axisAngle(axis,angle){
    const half=angle*.5,s=Math.sin(half),n=norm(axis);
    return [n[0]*s,n[1]*s,n[2]*s,Math.cos(half)];
  }
  function toRigid(view){
    if(rigid(view)){
      const q=norm(view.slice(0,4));
      return [q[0],q[1],q[2],q[3],zoom(view),...focus(view)];
    }
    const q=quaternion(axes(view));
    return [q[0],q[1],q[2],q[3],zoom(view),...focus(view)];
  }
  function stabilize(view){
    const pose=axes(view);
    let right=norm(pose.right),eye=norm(pose.eye);
    let up=norm(cross(eye,right));
    right=norm(cross(up,eye));
    eye=cross(right,up);
    const q=norm(quaternion({right,up,eye}));
    return [q[0],q[1],q[2],q[3],zoom(view),...focus(view)];
  }
  function rotateView(view,axis,angle){
    if(!angle)return toRigid(view);
    const pose=toRigid(view);
    const q=norm(qmul(axisAngle(axis,angle),pose.slice(0,4)));
    return stabilize([q[0],q[1],q[2],q[3],pose[4],pose[5],pose[6],pose[7]]);
  }
  // Incremental trackball: +ddx turns the cube right, +ddy rolls it down.
  function orbit(view,ddx,ddy,scale=DRAG_SCALE){
    let next=toRigid(view);
    if(ddx){
      const {up}=axes(next);
      next=rotateView(next,up,-ddx*scale);
    }
    if(ddy){
      const {right}=axes(next);
      next=rotateView(next,right,-ddy*scale);
    }
    return next;
  }
  function sway(view,yawDelta,pitchDelta){
    if(!rigid(view)){
      const out=view.slice();
      out[0]=(view[0]||0)+yawDelta;
      out[1]=(view[1]||0)+pitchDelta;
      return out;
    }
    let next=rotateView(view,[0,1,0],yawDelta);
    if(pitchDelta)next=rotateView(next,axes(next).right,pitchDelta);
    return next;
  }
  function slerp(first,last,t){
    const a=first.slice(),b=last.slice();
    let cosine=dot(a,b);
    if(cosine<0){cosine=-cosine;for(let k=0;k<4;k++)b[k]*=-1;}
    const angle=Math.acos(Math.min(1,cosine));
    const coeff=v=>angle<.002?v:Math.sin(angle*v)/Math.sin(angle);
    return norm(a.map((v,i)=>v*coeff(1-t)+b[i]*coeff(t)));
  }
  function between(a,b,t){
    if(t<=0)return a.slice();if(t>=1)return b.slice();
    const q=slerp(quaternion(axes(a)),quaternion(axes(b)),t);
    const look=focus(a).map((v,i)=>v+(focus(b)[i]-v)*t);
    return [q[0],q[1],q[2],q[3],zoom(a)+(zoom(b)-zoom(a))*t,...look];
  }
  return {axes,habitat,between,orbit,sway,zoom,focus,withZoom,withFocus,toRigid};
})();
(function (root) {
  if (root && typeof root.publishSceneModule === "function") root.publishSceneModule("GroundCamera", root.GroundCamera);
})(((typeof GameGlobal !== "undefined" && GameGlobal && typeof GameGlobal.SceneCubeRoot === "function" && GameGlobal.SceneCubeRoot()) || (typeof GameGlobal !== "undefined" && GameGlobal) || globalThis));

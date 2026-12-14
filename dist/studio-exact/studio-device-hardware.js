// Shared, brand-free hardware. These surfaces never cover the project displays.
// Dimensions use the existing laptop's local units before station scaling.
export const KEYBOARD_ROWS = [
  [['esc',1], ...'1234567890'.split('').map(c=>[c,1]), ['−',1], ['⌫',2]],
  [['tab',1.5], ...'QWERTYUIOP'.split('').map(c=>[c,1]), ['[',1], [']',1], ['\\',.5]],
  [['caps',1.75], ...'ASDFGHJKL'.split('').map(c=>[c,1]), [';',1], ["'",1], ['return',1.25]],
  [['shift',2.25], ...'ZXCVBNM'.split('').map(c=>[c,1]), [',',1], ['.',1], ['/',1], ['↑',.75], ['shift',1]],
  [['fn',1], ['ctrl',1], ['alt',1], ['cmd',1.25], ['',5.5], ['cmd',1.25], ['←',1], ['↓',1], ['→',1]],
];

export function keyboardLayout() {
  return KEYBOARD_ROWS.flatMap((row,r)=>{
    let cursor=-.91;
    return row.map(([label,units])=>{
      const width=units*.13;
      const key={label,x:cursor+width/2,z:-.35+r*.114,width:width-.014,row:r};
      cursor+=width;
      return key;
    });
  });
}

// Trim the video rectangle to the same curved outline as the physical glass.
// Keep UVs based on the original rectangle so rounded corners never stretch
// or scale the recording.
export function clipPhoneDisplay(THREE, outline, width, height, offsetY) {
  let polygon = outline.getPoints(16);
  if (polygon[0].equals(polygon.at(-1))) polygon.pop();
  const edges = [
    ['x', -width / 2, 1], ['x', width / 2, -1],
    ['y', offsetY - height / 2, 1], ['y', offsetY + height / 2, -1],
  ];
  for (const [axis, limit, direction] of edges) {
    const clipped = [];
    let previous = polygon.at(-1);
    for (const current of polygon) {
      const from = (previous[axis] - limit) * direction;
      const to = (current[axis] - limit) * direction;
      if ((from < 0) !== (to < 0)) clipped.push(previous.clone().lerp(current, from / (from - to)));
      if (to >= 0) clipped.push(current);
      previous = current;
    }
    polygon = clipped;
  }
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(polygon));
  const { position, uv } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index) - offsetY;
    position.setY(index, y);
    uv.setXY(index, x / width + .5, y / height + .5);
  }
  return geometry;
}

export function createDeviceHardware({THREE,box,mesh,roundedPlane,textureCanvas,materials,anisotropy=4}) {
  const layout=keyboardLayout();
  const legends=textureCanvas(2048,640,(ctx,w,h)=>{
    ctx.fillStyle='#d5d9dd';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const key of layout) {
      ctx.font=`${key.label.length>1?19:25}px "Golos Text Variable",sans-serif`;
      ctx.fillText(key.label,(key.x/1.82+.5)*w,(key.row+.5)*h/5);
    }
  });
  legends.anisotropy=anisotropy;
  const ink=new THREE.MeshBasicMaterial({map:legends,transparent:true,opacity:.84,depthWrite:false,toneMapped:false});
  const keyFace=new THREE.MeshStandardMaterial({color:0x2c3034,roughness:.62,metalness:.02});
  const inset=new THREE.MeshStandardMaterial({color:0x080d11,roughness:.86});
  const rubber=new THREE.MeshStandardMaterial({color:0x303533,roughness:.96});
  const seam=new THREE.MeshStandardMaterial({color:0x66716f,roughness:.65,metalness:.35});
  const ventGeometry=new THREE.CircleGeometry(.0038,8);
  const hingeRing=new THREE.TorusGeometry(.0434,.0012,4,24);

  function addLaptop(root) {
    const group=new THREE.Group();group.name='laptop-hardware';root.add(group);
    for(const key of layout) {
      // A separate satin top leaves a narrow bevel visible around each cap.
      box(key.width,.014,.085,.006,materials.key,group,[key.x,.099,key.z]);
      const face=mesh(roundedPlane(key.width-.008,.075,.005),keyFace,group,[key.x,.1062,key.z]);
      face.rotation.x=-Math.PI/2;face.receiveShadow=true;
    }
    const print=mesh(new THREE.PlaneGeometry(1.82,.570),ink,group,[0,.1068,-.122]);
    print.rotation.x=-Math.PI/2;

    // Outer machined lip, dark socket cavity, then the inset connector tongue.
    for(const [side,z] of [[-1,-.40],[-1,-.19],[1,-.40]]) {
      for(const [w,h,x,mat] of [[.132,.035,1.111,materials.rim],[.116,.025,1.112,inset],[.072,.004,1.113,materials.rim]]) {
        const socket=mesh(roundedPlane(w,h,Math.min(.009,h/2)),mat,group,[side*x,.054,z]);
        socket.rotation.y=side*Math.PI/2;
      }
    }
    const jackRim=mesh(new THREE.CircleGeometry(.017,24),materials.rim,group,[1.112,.054,-.14]);
    jackRim.rotation.y=Math.PI/2;
    const jack=mesh(new THREE.CircleGeometry(.012,24),inset,group,[1.113,.054,-.14]);jack.rotation.y=Math.PI/2;
    for(const side of [-1,1]) {
      const split=mesh(roundedPlane(1.36,.0018,.0008),seam,group,[side*1.111,.029,.16]);split.rotation.y=side*Math.PI/2;
      for(let i=0;i<19;i++) {
        const hole=mesh(ventGeometry,inset,group,[side*1.112,.057,.01+i*.025]);hole.rotation.y=side*Math.PI/2;
      }
      for(const z of [-.39,.68]) box(.25,.013,.072,.006,rubber,group,[side*.79,.009,z]);
    }
    for(const x of [-.87,-.62,.62,.87]) {
      const ring=mesh(hingeRing,seam,group,[x,.092,-.55]);ring.rotation.y=Math.PI/2;
    }
    return group;
  }

  function addPhone(phone) {
    const group=new THREE.Group();group.name='phone-hardware';phone.add(group);
    // Flash diffuser and depth sensor complete the existing rear camera island.
    for(const [x,y,r,mat] of [[-.118,.70,.020,materials.rim],[-.118,.70,.015,materials.porcelain],[-.118,.425,.013,inset]]) {
      const disc=mesh(new THREE.CircleGeometry(r,24),mat,group,[x,y,-.070]);disc.rotation.y=Math.PI;
    }
    for(const x of [-.071,.071]) {
      const screw=mesh(new THREE.CircleGeometry(.0045,12),materials.rim,group,[x,-.853,.001]);screw.rotation.x=Math.PI/2;
      box(.004,.001,.0015,.0003,inset,group,[x,-.854,.001]);
    }
    return group;
  }
  return {addLaptop,addPhone};
}

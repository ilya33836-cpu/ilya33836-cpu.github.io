// Permanent office fixtures, grouped separately so they can be batched and culled.
export function buildOfficeFitout({ THREE, scene, mesh, solidPanel, textureCanvas, contactShadow,
  surfaces, oak, aluminum, fabric, chairFabric=fabric, box, batchStaticMeshes }) {
  const root = new THREE.Group(); root.name = 'Finished office fixtures'; scene.add(root);
  const { finish } = surfaces;
  const plaster = finish(new THREE.MeshStandardMaterial({ color: 0xe1ddd1, roughness: .94 }), 'ceramic', { albedo: false, bump: .003 });
  const paper = finish(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .97 }), 'paper', { tile: [.3,.3], bump: .001 });
  const ink = finish(new THREE.MeshStandardMaterial({ color: 0x303c38, roughness: .72, metalness: .28 }), 'metal', { albedo: false, bump: .0007 });
  const linen = finish(new THREE.MeshPhysicalMaterial({ color: 0xc8c1ad, roughness: .96,sheen:.45,sheenRoughness:.92,sheenColor:new THREE.Color(0xd8d2be) }), 'fabric', { tile: [.35,.35], albedo: false, bump: .004 });
  const warmLight = new THREE.MeshBasicMaterial({ color: 0xffefd2, toneMapped: false });
  const block = (w,h,d,mat,at,parent=root) => solidPanel(w,h,d,Math.min(.025,w*.18,h*.18),mat,parent,at,.0015);
  const rod = (from,to,radius,mat,parent=root) => {
    const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to), delta=b.clone().sub(a);
    const object=mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),12),mat,parent,a.clone().add(b).multiplyScalar(.5).toArray());
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()); return object;
  };
  function book(at, width, depth, cover, parent=root) {
    const group=new THREE.Group(); group.position.set(...at); parent.add(group);
    block(width,.014,depth,cover,[0,.007,0],group);
    block(width-.025,.075,depth-.025,paper,[.006,.053,0],group);
    block(width,.014,depth,cover,[0,.097,0],group);
    block(.027,.105,depth,cover,[-width/2+.012,.053,0],group);
    for(let i=0;i<4;i++)block(width-.04,.001, .003,plaster,[.006,.03+i*.015,depth/2-.01],group);
    return group;
  }

  // A slim suspended task light belongs over the table, not on top of the screens.
  block(7.8,.11,.24,ink,[0,6.80,-.95]);
  block(7.60,.024,.16,warmLight,[0,6.735,-.95]);
  for(const x of [-2.9,2.9]) {
    rod([x,6.86,-.95],[x,8.56,-.95],.009,aluminum);
    block(.15,.045,.15,aluminum,[x,8.57,-.95]);
  }
  const taskLight=new THREE.SpotLight(0xffefda,30,10,1.24,.75,2);
  taskLight.position.set(0,6.63,-.95);taskLight.target.position.set(0,1.45,-.95);root.add(taskLight,taskLight.target);

  // A real working diagram gives the quiet wall a purpose, without invented metrics.
  const diagram=textureCanvas(1024,512,(ctx,w,h)=>{
    ctx.fillStyle='#edece5';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#334b43';ctx.font='500 40px "Golos Text Variable",sans-serif';ctx.fillText('Архитектура продукта',52,68);
    const labels=['Интерфейс','API','Данные'];
    const x=[64,392,720];
    labels.forEach((label,i)=>{
      ctx.fillStyle=i===1?'#dbe2d7':'#e7e7de';ctx.fillRect(x[i],155,240,132);
      ctx.strokeStyle='#62766a';ctx.lineWidth=2;ctx.strokeRect(x[i],155,240,132);
      ctx.fillStyle='#30483d';ctx.font='450 31px "Golos Text Variable",sans-serif';ctx.textAlign='center';ctx.fillText(label,x[i]+120,232);
    });
    ctx.strokeStyle='#50675b';ctx.lineWidth=3;
    for(const start of [310,638]) {
      ctx.beginPath();ctx.moveTo(start,221);ctx.lineTo(start+70,221);ctx.lineTo(start+59,213);ctx.moveTo(start+70,221);ctx.lineTo(start+59,229);ctx.stroke();
    }
    ctx.strokeStyle='#8a978b';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(838,301);ctx.lineTo(838,366);ctx.lineTo(184,366);ctx.lineTo(184,301);ctx.stroke();ctx.setLineDash([]);
    ctx.textAlign='left';ctx.fillStyle='#5b6d61';ctx.font='400 24px "Golos Text Variable",sans-serif';ctx.fillText('Проектирование → разработка → проверка',64,446);
  });
  block(4.2,2.18,.09,ink,[-.76,4.42,-9.36]);
  const boardMaterial=new THREE.MeshStandardMaterial({map:diagram,roughness:.88,metalness:0,
    bumpMap:surfaces.maps.paper.height,bumpScale:.0008});
  mesh(new THREE.PlaneGeometry(4.08,2.04),boardMaterial,root,[-.76,4.42,-9.305]);
  block(4.22,.09,.27,oak,[-.76,3.09,-9.25]);
  block(3.90,.018,.12,warmLight,[-.76,3.03,-9.28]);
  for(const x of [-2.30,.80])block(.065,.25,.25,aluminum,[x,2.98,-9.29]);
  book([-1.95,3.14,-9.22],.57,.23,fabric);
  book([-1.90,3.25,-9.22],.52,.22,linen);
  const vaseProfile=[[.13,0],[.17,.03],[.18,.30],[.12,.39],[.075,.44],[.07,.46],[.05,.46],[.05,.38]].map(([x,y])=>new THREE.Vector2(x,y));
  mesh(new THREE.LatheGeometry(vaseProfile,32),plaster,root,[.65,3.14,-9.22]);
  rod([.65,3.49,-9.22],[.59,3.97,-9.23],.007,oak);
  rod([.59,3.77,-9.23],[.44,3.89,-9.23],.004,oak);

  // A restrained clock, an air-return grille and electrical plates complete the shell.
  const clock=new THREE.Group();clock.position.set(2.28,4.94,-9.27);root.add(clock);
  const clockBack=mesh(new THREE.CylinderGeometry(.38,.38,.045,48),ink,clock);clockBack.rotation.x=Math.PI/2;
  mesh(new THREE.CircleGeometry(.35,48),plaster,clock,[0,0,.025]);
  for(let i=0;i<12;i++) {
    const t=i*Math.PI/6;
    const mark=block(.012,i%3===0?.065:.035,.005,ink,[Math.sin(t)*.293,Math.cos(t)*.293,.032],clock);mark.rotation.z=-t;
  }
  const hand=(length,angle,width)=>{const arm=block(width,length,.008,ink,[Math.sin(angle)*length*.38,Math.cos(angle)*length*.38,.045],clock);arm.rotation.z=-angle;};
  hand(.19,-Math.PI/3,.019);hand(.28,Math.PI/3,.012);
  mesh(new THREE.CircleGeometry(.025,20),aluminum,clock,[0,0,.054]);
  block(3.9,.20,.10,ink,[-.7,7.75,-9.36]);
  for(let i=0;i<31;i++)block(.014,.13,.018,aluminum,[-2.53+i*.121,7.75,-9.295]);
  for(const x of [-3.12,1.11]) {
    block(.18,.23,.035,plaster,[x,.69,-9.32]);
    const socket=mesh(new THREE.CircleGeometry(.048,24),ink,root,[x,.71,-9.299]);
    for(const dx of [-.016,.016])mesh(new THREE.CircleGeometry(.006,10),plaster,root,[x+dx,.71,-9.295]);
  }

  // Books and a letter tray replace the cabinet's anonymous rectangular blocks.
  book([-2.39,1.31,-9.0],.66,.46,linen);
  const second=book([-2.34,1.42,-9.0],.58,.41,fabric);second.rotation.y=.08;
  block(.62,.035,.45,aluminum,[-.12,1.31,-9.05]);
  block(.028,.11,.43,aluminum,[-.415,1.37,-9.05]);
  block(.028,.11,.43,aluminum,[.175,1.37,-9.05]);
  block(.59,.11,.025,aluminum,[-.12,1.37,-9.25]);
  block(.52,.012,.35,paper,[-.12,1.34,-9.04]);

  // Reading corner: linen shade, warm bulb, stone side table and a finished chair.
  const readingCorner = new THREE.Group(); readingCorner.name = 'Reading corner'; root.add(readingCorner);
  const lamp=new THREE.Group();lamp.name='Reading corner floor lamp';lamp.position.set(10.30,0,-7.55);readingCorner.add(lamp);
  const footProfile = [[0,.002],[.368,.002],[.391,.008],[.400,.016],[.398,.027],[.383,.049],[.365,.055],[0,.055]]
    .map(([radius,y]) => new THREE.Vector2(radius,y));
  const lampFoot = mesh(new THREE.LatheGeometry(footProfile,64),ink,lamp);
  lampFoot.castShadow = lampFoot.receiveShadow = true;
  rod([0,.055,0],[0,2.75,0],.024,aluminum,lamp);
  mesh(new THREE.CylinderGeometry(.049,.064,.085,32),ink,lamp,[0,.096,0]);
  mesh(new THREE.CylinderGeometry(.043,.043,.15,24),aluminum,lamp,[0,2.61,0]);
  const cablePath = new THREE.CatmullRomCurve3([
    [-.11,.026,-.36],[-.18,.016,-.60],[-.02,.015,-.86],[.24,.015,-1.23],[.31,.015,-1.66],
    [.31,.026,-1.73],[.31,.070,-1.77],[.31,.18,-1.78],[.31,.33,-1.80],
  ].map(point => new THREE.Vector3(...point)));
  mesh(new THREE.TubeGeometry(cablePath,32,.011,8,false),ink,lamp);
  const switchHousing = block(.082,.045,.145,ink,[-.151,.031,-.695],lamp);
  switchHousing.rotation.y = -.40;
  const rocker = block(.047,.009,.066,aluminum,[-.150,.056,-.695],lamp);
  rocker.rotation.y = -.40;
  block(.22,.29,.032,plaster,[.31,.414,-2.032],lamp);
  block(.12,.128,.101,ink,[.31,.408,-1.964],lamp);
  rod([.31,.33,-1.80],[.31,.387,-1.93],.011,ink,lamp);
  const shadeFabric=finish(new THREE.MeshPhysicalMaterial({color:0xc1bba6,roughness:.98,specularIntensity:.25,sheen:.40,sheenRoughness:.97,side:THREE.DoubleSide}),'fabric',{tile:[3.5,3.5],albedo:false,normal:.8});
  const shade=mesh(new THREE.CylinderGeometry(.34,.48,.58,96,8,true),shadeFabric,lamp,[0,2.77,0]);shade.castShadow=shade.receiveShadow=true;
  for(const [radius,y] of [[.34,3.06],[.48,2.48]]){const hem=mesh(new THREE.TorusGeometry(radius,.009,8,96),linen,lamp,[0,y,0]);hem.rotation.x=Math.PI/2;}
  for(let i=0;i<16;i++){const angle=i*Math.PI*2/16;rod([Math.sin(angle)*.341,3.055,Math.cos(angle)*.341],[Math.sin(angle)*.481,2.485,Math.cos(angle)*.481],.0027,linen,lamp);}
  const diffuser=mesh(new THREE.CircleGeometry(.45,64),warmLight,lamp,[0,2.505,0]);diffuser.rotation.x=Math.PI/2;
  const bulb=new THREE.PointLight(0xffdfac,7,5,2);bulb.position.set(0,2.50,0);lamp.add(bulb);
  contactShadow(readingCorner,1.1,1.1,[10.3,.014,-7.55],.38);
  const sideTable=new THREE.Group();sideTable.position.set(10.30,0,-5.82);readingCorner.add(sideTable);
  const sideStone=finish(new THREE.MeshPhysicalMaterial({color:0xf2efe5,roughness:.84,clearcoat:.08,clearcoatRoughness:.6}),'stone',{tile:[1.4,1.4],normal:.22});
  const stoneTopProfile=[[0,0],[.54,0],[.565,.008],[.57,.020],[.57,.047],[.56,.063],[.54,.067],[0,.067]].map(([x,y])=>new THREE.Vector2(x,y));
  const sideTop=mesh(new THREE.LatheGeometry(stoneTopProfile,96),sideStone,sideTable,[0,.847,0]);sideTop.castShadow=sideTop.receiveShadow=true;
  mesh(new THREE.CylinderGeometry(.055,.072,.80,24),aluminum,sideTable,[0,.45,0]);
  mesh(new THREE.CylinderGeometry(.30,.34,.045,32),ink,sideTable,[0,.025,0]);
  const readingBook = book([-.095,.915,-.06],.57,.38,fabric,sideTable);
  readingBook.rotation.y = -.15;
  block(.025,.003,.112,linen,[.105,.932,.175],sideTable);
  const glasses = new THREE.Group();
  glasses.name = 'Folded reading glasses';
  glasses.position.set(.145,.918,.26);
  glasses.rotation.y = .24;
  sideTable.add(glasses);
  for (const side of [-1,1]) {
    const frame = mesh(new THREE.TorusGeometry(.077,.006,8,36),ink,glasses,[side*.089,.012,0]);
    frame.rotation.x = -Math.PI / 2;
    frame.scale.y = .75;
    const temple = block(.167,.010,.013,ink,[side*.079,.021,-.038],glasses);
    temple.rotation.y = side * .34;
  }
  block(.036,.010,.015,ink,[0,.016,.011],glasses);
  contactShadow(readingCorner,1.4,1.2,[10.3,.014,-5.82],.45);
  const chair=new THREE.Group();chair.position.set(11.83,0,-6.41);chair.rotation.y=-.32;readingCorner.add(chair);
  for(const side of [-1,1]) {
    rod([side*.38,.58,-.2],[side*.49,1.09,-.2],.025,aluminum,chair);
    if(box)box(.14,.10,.61,.042,chairFabric,chair,[side*.49,1.12,-.015],4);
    else block(.14,.10,.61,chairFabric,[side*.49,1.12,-.015],chair);
  }
  block(.08,.04,.27,ink,[.25,.64,.06],chair);

  // Roller-blind cassette and the fabric's short rolled edge leave the daylight view open.
  block(7.32,.19,.23,plaster,[-6.94,7.04,-9.22]);
  const blind=finish(new THREE.MeshStandardMaterial({color:0xe1dfcf,roughness:1,transparent:true,opacity:.80,side:THREE.DoubleSide}), 'fabric', {tile:[.38,.38],bump:.001,albedo:false});
  mesh(new THREE.PlaneGeometry(7.0,.34),blind,root,[-6.94,6.79,-9.27]);
  rod([-3.60,6.91,-9.15],[-3.60,5.88,-9.15],.006,linen);

  // Finish the reverse views too: perimeter furniture stays outside the camera
  // route and leaves the central room open for the actual projects.
  const shelving=new THREE.Group();shelving.name='Built-in oak shelving';shelving.position.set(-13.35,0,2.0);shelving.rotation.y=Math.PI/2;root.add(shelving);
  block(4.8,3.65,.07,linen,[0,2.56,-.21],shelving);
  for(const x of [-2.36,0,2.36])block(.065,3.73,.45,oak,[x,2.55,0],shelving);
  for(const y of [.72,1.92,3.12,4.32]) {
    block(4.82,.065,.48,oak,[0,y,0],shelving);
    if(y>1)block(4.56,.018,.025,warmLight,[0,y-.045,-.17],shelving);
  }
  for(const [x,y,z,width] of [[-1.25,.76,0,.72],[-1.20,.87,0,.66],[.91,1.96,.015,.62],[1.02,2.07,.02,.72],[-1.23,3.16,0,.80]])book([x,y,z],width,.34,fabric,shelving);
  for(const x of [.64,.99,1.34]) {
    block(.27,.58,.34,linen,[x,1.055,0],shelving);
    block(.20,.018,.008,aluminum,[x,1.05,.177],shelving);
  }
  const bowlProfile=[[0,0],[.10,0],[.20,.045],[.26,.16],[.245,.17],[.18,.06],[.09,.02]].map(([x,y])=>new THREE.Vector2(x,y));
  mesh(new THREE.LatheGeometry(bowlProfile,32),plaster,shelving,[.90,3.16,0]);
  for(const x of [-2.30,2.30])block(.04,.35,.23,aluminum,[x,.52,-.14],shelving);
  contactShadow(root,1.2,5.3,[-13.15,.015,2],.48);
  const wallPanels = new THREE.Group(); wallPanels.name = 'Side wall panels'; root.add(wallPanels);
  for(const z of [5.8,9.0,12.2]) {
    block(.075,3.38,2.23,ink,[13.60,3.05,z],wallPanels);
    block(.048,3.30,2.15,linen,[13.53,3.05,z],wallPanels);
    block(.25,.05,1.65,aluminum,[13.49,4.93,z],wallPanels);
    block(.17,.018,1.48,warmLight,[13.46,4.90,z],wallPanels);
  }

  const lounge=new THREE.Group();lounge.name='Upholstered perimeter bench and acoustic wall';lounge.position.set(-1.15,0,19.48);lounge.rotation.y=Math.PI;root.add(lounge);
  block(7.40,.16,1.28,oak,[0,.47,0],lounge);
  for(const x of [-3.30,3.30])for(const z of [-.43,.43])block(.06,.40,.06,ink,[x,.22,z],lounge);
  for(const x of [-2.45,0,2.45]) {
    block(2.37,.20,1.20,fabric,[x,.65,0],lounge);
    const back=block(2.37,.90,.20,fabric,[x,1.18,-.48],lounge);back.rotation.x=-.07;
    block(2.15,.012,.014,linen,[x,.755,.53],lounge);
    block(2.15,3.10,.10,ink,[x,3.72,-.70],lounge);
    block(2.06,3.01,.055,x===0?fabric:linen,[x,3.72,-.61],lounge);
    // Narrow ribs give the textile panels real relief rather than painted stripes.
    for(let i=0;i<17;i++)block(.013,2.88,.016,x===0?linen:fabric,[x-.93+i*.116,3.72,-.57],lounge);
    block(1.1,.045,.20,aluminum,[x,5.50,-.53],lounge);
    block(.96,.018,.12,warmLight,[x,5.47,-.50],lounge);
  }
  contactShadow(root,8.2,2.1,[-1.15,.014,19.48],.6);
  // Each area retains its own frustum bounds, so details on the opposite
  // wall don't ride along in the visible furniture's vertex buffer.
  const zones = [readingCorner, shelving, wallPanels, lounge];
  const batching = batchStaticMeshes(THREE, root, { exclude: object => zones.includes(object) });
  for (const zone of zones) {
    const stats = batchStaticMeshes(THREE, zone);
    for (const key of ['batches', 'mergedMeshes', 'drawCallsSaved', 'sourceBytes', 'batchBytes', 'pickingBytes']) {
      batching[key] += stats[key];
    }
    batching.meshesAfter -= stats.drawCallsSaved;
  }
  return { root, batching };
}

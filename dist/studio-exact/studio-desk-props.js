// Small objects use their own finishes, rather than borrowing device materials.
export function createDeskProps({ THREE, table, mesh, box, textureCanvas, surfaces }) {
  const { finish } = surfaces;
  const paper = finish(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .98 }), 'paper', { tile: [.25, .25], bump: .0015 });
  const linen = finish(new THREE.MeshStandardMaterial({ color: 0x52685d, roughness: .96 }), 'fabric', { tile: [.22, .22], bump: .002, albedo: false });
  const brass = finish(new THREE.MeshStandardMaterial({ color: 0xb39a6b, metalness: .83, roughness: .43 }), 'metal', { world: false, bump: .0004, albedo: false });
  const graphite = finish(new THREE.MeshStandardMaterial({ color: 0x343932, roughness: .85 }), 'ceramic', { world: false, bump: .0005, albedo: false });
  const cedar = finish(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), 'oak', { world: false, bump: .001 });
  const lacquer = finish(new THREE.MeshPhysicalMaterial({ color: 0x344b43, roughness: .48, clearcoat: .18 }), 'lacquer', { world: false, bump: .0005, albedo: false });

  // Low-profile felt pad, with a visible stitched perimeter under the notebook.
  const mat = new THREE.Group();mat.position.set(.42,1.489,-.18);mat.rotation.y=-.30;table.add(mat);
  const felt = finish(new THREE.MeshStandardMaterial({color:0x8e9889,roughness:1}), 'fabric', {tile:[.22,.22],bump:.003,albedo:false});
  box(1.28,.012,1.48,.06,felt,mat,[0,.007,0]);
  const stitch = finish(new THREE.MeshStandardMaterial({color:0xb2b8a6,roughness:1}), 'fabric', {world:false,albedo:false,bump:.0003});
  for(let i=0;i<20;i++)for(const x of [-.605,.605])box(.004,.001,.028,.001,stitch,mat,[x,.015,-.64+i*.067]);
  for(let i=0;i<17;i++)for(const z of [-.705,.705])box(.025,.001,.004,.001,stitch,mat,[-.55+i*.068,.015,z]);

  const hub=new THREE.Group();hub.name='Recessed table power and USB module';hub.position.set(.05,1.493,-1.24);table.add(hub);
  box(.77,.018,.25,.035,graphite,hub,[0,.003,0]);
  box(.72,.007,.21,.027,lacquer,hub,[0,.014,0]);
  for(const x of [-.23,.02]) {
    const socket=mesh(new THREE.CylinderGeometry(.071,.071,.004,28),graphite,hub,[x,.020,0]);
    for(const dx of [-.023,.023])mesh(new THREE.CylinderGeometry(.010,.010,.005,12),brass,hub,[x+dx,.023,0]);
  }
  for(const z of [-.043,.043])box(.060,.005,.018,.007,graphite,hub,[.245,.022,z]);
  const cablePath=new THREE.CatmullRomCurve3([new THREE.Vector3(.29,1.521,-1.20),new THREE.Vector3(.66,1.514,-1.22),new THREE.Vector3(.93,1.513,-1.43),new THREE.Vector3(1.32,1.513,-1.42)]);
  mesh(new THREE.TubeGeometry(cablePath,32,.009,8,false),graphite,table);
  box(.075,.025,.035,.009,lacquer,table,[1.35,1.514,-1.42]);
  box(.028,.014,.024,.004,brass,table,[1.40,1.514,-1.42]);

  const notebook = new THREE.Group();
  notebook.name = 'Linen notebook with individual paper edges';
  notebook.position.set(.42, 1.51, -.18);
  notebook.rotation.y = -.30;
  table.add(notebook);
  box(.73, .025, .94, .024, linen, notebook, [0, .015, 0]);
  box(.70, .046, .91, .015, paper, notebook, [0, .050, 0]);
  box(.73, .018, .94, .021, linen, notebook, [0, .082, 0]);
  const paperEdge = finish(new THREE.MeshStandardMaterial({ color: 0xd4cdb8, roughness: 1 }), 'paper', { tile: [.25, .25], bump: .0004, albedo: false });
  for (let page = 0; page < 7; page++) {
    box(.694, .001, .006, .001, paperEdge, notebook, [0, .032 + page * .0055, .456]);
    box(.006, .001, .894, .001, paperEdge, notebook, [.351, .032 + page * .0055, 0]);
  }
  const elastic = finish(new THREE.MeshStandardMaterial({color:0x39473c,roughness:.98}), 'fabric',
    { world:false, albedo:false, normal:.36 });
  box(.033, .005, .949, .002, elastic, notebook, [.25, .094, 0]);
  for (const z of [-.475,.475]) box(.033,.082,.005,.002,elastic,notebook,[.25,.049,z]);
  const ribbon = box(.032,.004,.224,.001,stitch,notebook,[-.09,.027,.522]);
  ribbon.rotation.x = .095;

  const pencil = new THREE.Group();
  pencil.name = 'Cedar pencil with graphite point and brass ferrule';
  pencil.position.set(-.12, .125, -.02);
  pencil.rotation.set(0, .28, Math.PI / 2);
  notebook.add(pencil);
  mesh(new THREE.CylinderGeometry(.015, .015, .63, 6), cedar, pencil);
  const sharpened = finish(new THREE.MeshStandardMaterial({ color: 0xddbd8f, roughness: .83 }), 'oak', { world: false, bump: .0008, albedo: false });
  mesh(new THREE.ConeGeometry(.015, .068, 18), sharpened, pencil, [0, .349, 0]);
  mesh(new THREE.ConeGeometry(.0043, .023, 14), graphite, pencil, [0, .387, 0]);
  mesh(new THREE.CylinderGeometry(.0163, .0163, .047, 24), brass, pencil, [0, -.323, 0]);
  const eraser = finish(new THREE.MeshStandardMaterial({ color: 0xbcae91, roughness: .94 }), 'ceramic', { world: false, bump: .001, albedo: false });
  mesh(new THREE.CylinderGeometry(.015, .015, .034, 20), eraser, pencil, [0, -.364, 0]);

  const pen = new THREE.Group();
  pen.name = 'Lacquer writing pen with machined clip';
  pen.position.set(.14, .126, .17);
  pen.rotation.set(0, -.14, Math.PI / 2);
  notebook.add(pen);
  mesh(new THREE.CylinderGeometry(.014, .015, .58, 24), lacquer, pen);
  mesh(new THREE.ConeGeometry(.014, .055, 24), brass, pen, [0, .317, 0]);
  mesh(new THREE.ConeGeometry(.0025, .013, 12), graphite, pen, [0, .35, 0]);
  mesh(new THREE.CylinderGeometry(.016, .016, .011, 24), brass, pen, [0, -.218, 0]);
  mesh(new THREE.CylinderGeometry(.010, .012, .028, 20), brass, pen, [0, -.303, 0]);
  box(.007, .15, .012, .003, brass, pen, [.016, -.16, .007]);

  const cup = new THREE.Group();
  cup.name = 'Speckled stoneware coffee mug on a cork coaster';
  cup.position.set(-2.10, 1.486, 1.15);
  cup.rotation.y = -.58;
  table.add(cup);
  const profile = points => points.map(([radius, height]) => new THREE.Vector2(radius, height));
  const cork = finish(new THREE.MeshStandardMaterial({ color: 0x9e8057, roughness: .98 }), 'soil', { tile: [.25, .25], bump: .002, albedo: false });
  const coaster = mesh(new THREE.LatheGeometry(profile([[0,0],[.278,0],[.29,.004],[.29,.013],[.284,.018],[0,.018]]), 64), cork, cup);
  coaster.receiveShadow = true;
  const glaze = finish(new THREE.MeshPhysicalMaterial({ color: 0x739485, roughness: .38,
    clearcoat: .58, clearcoatRoughness: .24 }), 'stoneware', { tile: [.32, .32], bump: .0022 });
  const unglazed = finish(new THREE.MeshStandardMaterial({ color: 0xa98e68, roughness: .95 }), 'stoneware', { tile: [.42, .42], bump: .0025, albedo: false });
  const body = profile([[.177,.025],[.186,.041],[.195,.08],[.201,.20],[.199,.302],[.196,.341],
    [.190,.352],[.182,.356],[.174,.352],[.17,.341],[.171,.291],[.173,.19],[.167,.106],[.152,.075],[0,.075]]);
  const mug = mesh(new THREE.LatheGeometry(body, 80), glaze, cup, [0, .018, 0]);
  const foot = mesh(new THREE.LatheGeometry(profile([[0,.008],[.132,.008],[.14,0],[.164,0],
    [.170,.008],[.177,.025]]), 80), unglazed, cup, [0, .018, 0]);
  const handleCurve = new THREE.CatmullRomCurve3([
    [.181,.295,0],[.238,.314,.006],[.306,.292,.008],[.327,.243,.008],
    [.307,.179,.004],[.248,.137,0],[.184,.134,0],
  ].map(point => new THREE.Vector3(...point)));
  const handle = mesh(new THREE.TubeGeometry(handleCurve, 48, .025, 12, false), glaze, cup);
  for (const piece of [mug, foot, handle]) piece.castShadow = piece.receiveShadow = true;

  const spoon = new THREE.Group();
  spoon.name = 'Pressed stainless teaspoon';
  spoon.position.set(-.12, .020, -.205);
  spoon.rotation.y = .31;
  cup.add(spoon);
  const steel = finish(new THREE.MeshStandardMaterial({ color: 0xc0c3c0, metalness: .96, roughness: .27 }),
    'metal', { world: false, albedo: false, bump: .0003 });
  const bowl = mesh(new THREE.LatheGeometry(profile([[0,.002],[.041,.003],[.068,.011],[.075,.020],
    [.071,.023],[.062,.014],[.036,.008],[0,.006]]), 40), steel, spoon, [.096, 0, 0]);
  bowl.scale.set(1.42, 1, .62);
  box(.255,.014,.029,.006,steel,spoon,[-.098,.014,0]);

  const coffeeMap = textureCanvas(256, 256, (ctx, w, h) => {
    const pool = ctx.createRadialGradient(w * .47, h * .44, 4, w / 2, h / 2, w * .5);
    pool.addColorStop(0, '#493023'); pool.addColorStop(.72, '#342016');
    pool.addColorStop(.92, '#65422b'); pool.addColorStop(1, '#a27b4b');
    ctx.fillStyle = pool; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#bd975457'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 24; i++) {
      const angle = i * 2.399;
      const radius = 113 + Math.sin(i * 1.9) * 7;
      ctx.beginPath(); ctx.arc(128 + Math.cos(angle) * radius, 128 + Math.sin(angle) * radius, 1 + (i % 3) * .6, 0, Math.PI * 2); ctx.stroke();
    }
  });
  const coffee = new THREE.MeshPhysicalMaterial({ map: coffeeMap, color: 0xffffff, roughness: .19,
    clearcoat: .70, clearcoatRoughness: .14, metalness: 0 });
  // Cylinder cap UVs preserve the meniscus and fine bubbles around the rim.
  const liquid = mesh(new THREE.CylinderGeometry(.171, .171, .004, 80), coffee, cup, [0, .319, 0]);
  liquid.receiveShadow = true;
  const waterSet=new THREE.Group();waterSet.name='Smoked glass carafe and tumbler on stone tray';waterSet.position.set(1.55,1.494,.20);table.add(waterSet);
  const trayStone=finish(new THREE.MeshStandardMaterial({color:0xd2cebf,roughness:.79}), 'stone', {tile:[.7,.7],bump:.003,albedo:false});
  box(.81,.025,.65,.10,trayStone,waterSet,[0,.012,0]);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xf1f8f7, roughness: .095, ior: 1.46,
    envMapIntensity: 1.75, transparent: true, opacity: .09, clearcoat: .92,
    clearcoatRoughness: .071, side: THREE.DoubleSide, depthWrite: false });
  // Angle-sensitive opacity gives the curved shell and thick foot a readable
  // edge without another full-scene render for these small glasses.
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float glassFacing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      diffuseColor.a = mix(diffuseColor.a, 0.54, pow(1.0 - glassFacing, 2.6));
      #include <opaque_fragment>
    `);
  };
  const water = new THREE.MeshPhysicalMaterial({ color: 0xd1e3e0, transparent: true, opacity: .12,
    roughness: .11, ior: 1.333, depthWrite: false });
  const carafeProfile = [[0,0],[.123,0],[.143,.013],[.15,.043],[.146,.37],[.132,.415],[.097,.47],
    [.079,.512],[.075,.642],[.082,.662],[.080,.674],[.065,.674],[.062,.51],[.079,.463],
    [.119,.408],[.132,.373],[.132,.039],[.119,.025],[0,.025]].map(([x,y]) => new THREE.Vector2(x,y));
  mesh(new THREE.LatheGeometry(carafeProfile,64),glass,waterSet,[-.18,.025,0]);
  mesh(new THREE.CylinderGeometry(.130,.130,.23,48),water,waterSet,[-.18,.17,0]);
  const tumblerProfile=profile([[0,0],[.084,0],[.095,.008],[.10,.025],[.104,.235],[.105,.250],
    [.102,.256],[.096,.256],[.092,.250],[.089,.046],[.080,.029],[0,.029]]);
  mesh(new THREE.LatheGeometry(tumblerProfile,56),glass,waterSet,[.20,.025,.015]);
  mesh(new THREE.CylinderGeometry(.091,.087,.13,32),water,waterSet,[.20,.122,.015]);
  return { cup, mat, hub, waterSet };
}

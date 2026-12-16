// The PawConnect town (Dec 2026), built from the shared kit (kit.js): one world for the guides, the business page and the feature pages.
// Back row: Sunrise Pet Clinic, Mochi's home (cut away), the PawAI pavilion. Right: the park, where someone walks their dog.
// Front row: PawShop's market stall, the café plaza (Community, Messages), the lost-and-found board (Pet ID), the groomer with Explore pins,
// Happy Tails Pet Hotel and Whisker & Co. Returns the places, the guides' spots and the loaded models, so each page adds only its own story.
import {T} from './kit.js?v=2';

export function buildTown(k, opts = {}) {
  const {scene, zh, m, block, drum, ball, group, label, paint, font, rounded} = k;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- Paths ----------
  k.path([[-19, .2], [-14, -.1], [-10, -.4], [-6, -.1], [-2.5, .2], [1, .5], [4.5, .3], [8, 0], [9.6, -.4]]);
  const parkLoop = k.path([[9.4, -2.1], [11.4, -4.0], [14.2, -3.9], [15.6, -2.0], [14.4, -.1], [11.6, .1]], .8, true);
  k.path([[-8.5, 2.4], [-5, 3.1], [-1.5, 2.6], [2.6, 2.4], [6.5, 2.6], [9.5, 2.2]], .8);
  for (const [x, a, b] of [[-10, -.6, -1.9], [-2.2, -.2, -1.5], [5, -.1, -1.3]]) k.stepping(x, a, b);

  // ---------- Back row ----------
  k.clinic(-10, -3.6);
  const home = k.home(-2.5, -3.3);
  const hx = -2.5, hz = -3.3;
  // Home extras: a food bowl and bag (nutrition), a rosette on the wall (milestones).
  drum(m.peach, home.group, -.35, .19, .95, .2, .08, .2); for (let i = 0; i < 7; i++) ball(m.wood, home.group, -.35 + Math.cos(i) * .09, .25, .95 + Math.sin(i) * .09, .04, .03, .04);
  block(m.cocoa, home.group, -.85, .38, 1.05, .32, .48, .16, .05);
  const bagLabel = paint(128, 128, (g) => { g.fillStyle = '#fff8f4'; rounded(g, 8, 8, 112, 112, 20); g.fill(); g.fillStyle = '#d95a48'; g.font = font(800, zh ? 60 : 36); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(zh ? '粮' : 'FOOD', 64, 66); });
  label(bagLabel, home.group, -.85, .42, 1.135, .26, .26);
  const rosette = group(home.group, -2.05, 1.38, .55); rosette.rotation.y = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ball(i % 2 ? m.coral : m.peach, rosette, Math.cos(a) * .17, Math.sin(a) * .17, 0, .07, .07, .03); }
  drum(m.white, rosette, 0, 0, .02, .12, .04, .12).rotation.x = Math.PI / 2;
  for (const dx of [-.06, .06]) { const tail = block(m.coral, rosette, dx, -.3, 0, .07, .3, .02, .02); tail.rotation.z = dx * 3; }
  k.pavilion(5, -4.3);
  const spark = k.sparkle(5, -1.9, .55);

  // ---------- The park: a loop with benches, a walker and her shiba ----------
  const parkLawn = drum(k.material('#9aa877'), scene, 12.6, .012, -2.0, 2.0, .01, 1.3); parkLawn.scale.set(2.0, .01, 1.25); parkLawn.castShadow = false;
  k.bench(scene, 12.6, -2.2, 0); k.bench(scene, 13.4, -1.3, Math.PI);
  for (const [x, z] of [[11.3, -2.6], [13.9, -2.8], [12.6, -1.1]]) k.tree(x, z, .8);
  k.lamp(10.6, -1.0); k.lamp(15.1, -3.0);

  // ---------- Front row: PawShop stall ----------
  const stall = group(scene, -9, 0, 4.2);
  block(m.wood, stall, 0, .45, 0, 2.6, .9, .9, .08);
  block(m.cream, stall, 0, .93, .02, 2.7, .06, 1.0, .03);
  for (const x of [-1.25, 1.25]) for (const z of [-.45, .45]) drum(m.iron, stall, x, 1.25, z, .035, 2.5, .035);
  for (let i = 0; i < 8; i++) { const s = block(i % 2 ? m.cream : m.coral, stall, -1.17 + i * .335, 2.42, .1, .335, .06, 1.25, .02); s.rotation.x = .18; }
  const crateColors = ['#e9705c', '#f2c14e', '#ffe1d9', '#87a173', '#d98f7b', '#fff1dc'].map((c) => k.material(c, {roughness: .6}));
  for (let i = 0; i < 6; i++) block(crateColors[i], stall, -1.0 + i * .4, 1.08, .1 + (i % 2) * .15, .28, .26 + (i % 3) * .06, .24, .04);
  const shopSign = k.signTexture('PawShop', {w: 640, h: 170, size: 92});
  label(shopSign, stall, 0, 2.05, .66, 1.4, .37);

  // ---------- Café plaza (Community, Messages) ----------
  const plaza = group(scene, -1.6, 0, 4.4);
  const paving = drum(m.slab, plaza, 0, .03, 0, 2.6, .06, 2.6); paving.castShadow = false;
  block(m.cream, plaza, 0, .75, -1.6, 1.8, 1.5, .9, .1);
  const awning = block(m.coral, plaza, 0, 1.55, -1.05, 2.0, .07, .6, .05); awning.rotation.x = .3;
  const cafeSign = k.signTexture(zh ? '咖啡' : 'Café', {w: 512, h: 160, size: 86});
  label(cafeSign, plaza, 0, 1.8, -1.14, 1.1, .34);
  for (const [x, z] of [[-1.1, .2], [1.2, .5]]) {
    drum(m.iron, plaza, x, .4, z, .04, .8, .04); drum(m.white, plaza, x, .8, z, .36, .04, .36);
    drum(m.iron, plaza, x, 1.2, z, .025, .8, .025);
    const umbrella = new T.Mesh(new T.ConeGeometry(.75, .32, 8), m.coral); umbrella.position.set(x, 1.7, z); umbrella.castShadow = true; plaza.add(umbrella);
    for (const a of [0, 2.1, 4.2]) { drum(m.wood, plaza, x + Math.cos(a) * .55, .23, z + Math.sin(a) * .55, .15, .05, .15); drum(m.iron, plaza, x + Math.cos(a) * .55, .11, z + Math.sin(a) * .55, .025, .22, .025); }
  }
  k.bench(plaza, .2, 1.65, Math.PI, .8);   // sized to the people: seat at about a quarter of their height

  // ---------- Lost-and-found board (Pet ID) ----------
  const board = group(scene, 3.3, 0, 1.9);
  for (const x of [-.6, .6]) block(m.wood, board, x, .7, 0, .1, 1.4, .1, .03);
  block(m.wood, board, 0, 1.15, 0, 1.5, .9, .08, .03);
  const poster = paint(420, 260, (g, w, h) => {
    g.fillStyle = '#fffdfb'; rounded(g, 0, 0, w, h, 18); g.fill();
    g.fillStyle = '#d95a48'; g.font = font(800, 40); g.fillText(zh ? '捡到我？' : 'Found me?', 26, 62);
    g.fillStyle = '#29262d'; g.font = font(650, 26); g.fillText(zh ? '扫一扫项圈上的码' : 'Scan the code on my tag', 26, 104);
    g.fillStyle = '#29262d'; const s = 10;
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) if ((x * 7 + y * 13 + x * y) % 3 === 0 || (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7)) g.fillRect(26 + x * s, 130 + y * s, s - 1, s - 1);
    g.fillStyle = '#665f64'; g.font = font(600, 22); g.fillText('PawConnect Pet ID', 160, 200);
  });
  label(poster, board, 0, 1.15, .045, 1.32, .82);

  // ---------- Groomer and Explore pins ----------
  const groomer = group(scene, 7.4, 0, 4.4);
  block(m.slab, groomer, 0, .05, 0, 2.6, .1, 2.0, .2);
  block(m.cream, groomer, 0, .8, -.2, 2.2, 1.4, 1.4, .1);
  block(m.peach, groomer, 0, 1.55, -.2, 2.4, .12, 1.6, .06);
  block(m.glass, groomer, -.45, .65, .51, .6, .9, .05, .04); block(m.glass, groomer, .5, .8, .51, .7, .5, .05, .04);
  const groomSign = k.signTexture('Paw & Glow Grooming', {w: 1024, h: 170, size: 78});
  label(groomSign, groomer, 0, 1.3, .52, 2.0, .33);
  const pinGeo = (() => { const g = new T.SphereGeometry(.26, 24, 16); return g; })();
  const explorePins = [V(7.4, 2.55, 4.3), V(-10, 3.1, -3.4), V(12.6, 1.9, -2.0)].map((p) => {
    const g = group(scene, p.x, p.y, p.z);
    k.mesh(pinGeo, m.coral, g, 0, 0, 0);
    const tip = new T.Mesh(new T.ConeGeometry(.2, .42, 20), m.coral); tip.rotation.x = Math.PI; tip.position.y = -.3; tip.castShadow = true; g.add(tip);
    ball(m.white, g, 0, .02, .2, .09, .09, .04);
    return {g, y: p.y};
  });

  // ---------- Happy Tails Pet Hotel and Whisker & Co. (the business page's hotel and pet shop) ----------
  const hotel = group(scene, 12.8, 0, 4.7);
  block(m.slab, hotel, 0, .05, 0, 3.0, .1, 2.2, .2);
  block(m.cream, hotel, 0, 1.15, -.15, 2.6, 2.2, 1.6, .1);
  block(m.roof, hotel, 0, 2.32, -.15, 2.8, .14, 1.8, .06);
  for (const y of [.75, 1.55]) for (const x of [-.85, 0, .85]) { block(m.glass, hotel, x, y, .66, .5, .44, .05, .04); block(m.coral, hotel, x, y + .26, .7, .56, .06, .1, .02); }
  block(m.cocoa, hotel, 0, .5, .66, .5, .8, .05, .04);
  label(k.signTexture('Happy Tails Pet Hotel', {w: 1024, h: 170, size: 76}), hotel, 0, 2.0, .67, 2.3, .38);
  const petshop = group(scene, -14.6, 0, 4.0);
  block(m.slab, petshop, 0, .05, 0, 2.4, .1, 1.9, .2);
  block(m.cream, petshop, 0, .8, -.15, 2.1, 1.5, 1.4, .1);
  block(m.peach, petshop, 0, 1.6, -.15, 2.3, .12, 1.6, .06);
  const shopAwning = block(m.coral, petshop, 0, 1.18, .72, 2.0, .06, .5, .04); shopAwning.rotation.x = .3;
  block(m.glass, petshop, -.5, .62, .56, .7, .7, .05, .04); block(m.glass, petshop, .45, .55, .56, .5, .95, .05, .04);
  label(k.signTexture('Whisker & Co.', {w: 768, h: 170, size: 84}), petshop, 0, 1.38, .57, 1.7, .38);

  // ---------- Trees, beds, woods ----------
  [[-13.6, -4.6, 1.1], [-6.6, -5.2, 1.0], [1.2, -5.6, 1.1], [8.6, -5.0, 1.0], [-11.8, 6.6, .95], [-5.6, 5.6, .9], [3.2, 5.6, .95], [10.0, 6.6, 1.0], [17, 1.6, 1.0], [-16.4, -1.8, 1.0], [.4, -1.9, .7]].forEach((p) => k.tree(...p));
  [[-12.4, 1.3], [-7.2, 1.4], [-4.4, -1.2], [1.6, -1.3], [7.6, -1.4], [-11.6, 5.6], [4.8, 3.6], [9.6, 3.4]].forEach((p) => k.bed(...p));
  for (const [x, z] of [[-14, .9], [-4.4, 1.0], [2.3, 1.2], [8.2, 1.0]]) k.lamp(x, z);
  k.woods(18.5, 8.4, -.6, 0, [[-10, -3.6, 3.2], [-2.5, -3.3, 3.1], [5, -3.8, 2.8], [12.6, -2, 4.2], [-9, 4.2, 2.2], [-1.6, 4.4, 3.0], [3.3, 1.9, 1.2], [7.4, 4.4, 2.0], [12.8, 4.7, 2.2], [-14.6, 4.0, 2.0]], 420);

  // ---------- People and pets ----------
  const walker = {person: null, dog: null, s: 0};
  const curveLength = parkLoop.getLength();
  const ready = Promise.all(['man1216', 'womancasual', 'cat-white', 'shiba', 'husky', 'longsleeves', 'cat-ginger'].map(k.loadModel)).then(([man, woman, catWhite, shiba, husky, sitter, catGinger]) => {
    k.figure(man, 1.05, -9.15, -1.85, .35, 'idle');                                   // Dr Lim at the clinic door
    k.figure(woman, 1.0, hx + 1.75, hz + .9, -2.0, 'idle');                           // Mochi's owner, by the scale
    k.figure(catWhite, .3, hx + .43, hz + .44, -.1, null).holder.position.y = .3;     // Mochi, centred on her scale
    k.figure(woman, .98, hx + 2.6, hz + 1.55, -2.4, 'idle', {Shirt: '#87a173', Pants: '#3f3a3d', Hair: '#2b211e', HairBase: '#2b211e'});   // the sitter (care team)
    k.figure(man, 1.0, -9, 3.5, 0, 'idle', {Shirt: '#d95a48', Pants: '#5a463f'});     // PawShop's stallholder
    // On the plaza bench: hips on the seat, knees .08 past its front edge so the shins hang in front of it (measured from the bones).
    const sit = k.figure(sitter, 1.0, -1.4, 5.896, Math.PI, 'sit'); sit.holder.position.y = .17;
    k.figure(catGinger, .34, -.4, 4.95, 2.2, null);
    if (opts.boardDog !== false) {   // the Pet ID page casts its own dog at the board
      k.figure(husky, .55, 2.2, 2.25, .5, 'idle');
      const tag = new T.Mesh(new T.CylinderGeometry(.06, .06, .02, 24), m.coral); tag.rotation.x = Math.PI / 2; tag.position.set(2.2 + Math.sin(.5) * .2, .36, 2.25 + Math.cos(.5) * .2); tag.castShadow = true; scene.add(tag);
    }
    if (opts.parkWalker !== false) {
      walker.person = k.figure(woman, 1.0, 0, 0, 0, 'walk', {Shirt: '#e9705c'});
      walker.dog = k.figure(shiba, .42, 0, 0, 0, 'walk');
      if (walker.person.actions.walk) walker.person.actions.walk.timeScale = .55 / 1.14;
      if (walker.dog.actions.walk) walker.dog.actions.walk.timeScale = .55 / .53;
    }
    opts.invalidate && opts.invalidate();
    return {man, woman, catWhite, shiba, husky, sitter, catGinger};
  }).catch(() => null);
  const side = new T.Vector3(), tangent = new T.Vector3();
  function updateWalk(t) {
    if (!walker.person) return;
    const u = (t * .55 / curveLength) % 1, p = parkLoop.getPointAt(u); parkLoop.getTangentAt(u, tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    walker.person.holder.position.set(p.x - side.x * .2, .03, p.z - side.z * .2);
    const ud = (u + .12 / curveLength + 1) % 1, pd = parkLoop.getPointAt(ud);
    walker.dog.holder.position.set(pd.x + side.x * .32, .03, pd.z + side.z * .32);
    const yaw = Math.atan2(tangent.x, tangent.z);
    walker.person.holder.rotation.y = yaw; walker.dog.holder.rotation.y = yaw;
  }

  // ---------- Places and their shots ----------
  const places = {
    clinic: {focus: V(-10, 1.0, -3.0), half: 2.8, pin: V(-10, 2.6, -3.6)},
    home: {focus: V(hx + .2, .9, hz + .1), half: 2.5, pin: V(hx, 2.5, hz - 1.5)},
    pawai: {focus: V(5, 1.2, -2.8), half: 2.8, pin: V(5, 2.9, -4.3)},
    park: {focus: V(12.8, .6, -2.1), half: 3.2, pin: V(12.8, 1.9, -3.9)},
    shop: {focus: V(-9, 1.1, 4.1), half: 2.3, pin: V(-9, 2.85, 4.2)},
    plaza: {focus: V(-1.6, .8, 4.5), half: 2.8, pin: V(-1.6, 2.4, 2.8)},
    board: {focus: V(2.9, .8, 2.0), half: 1.9, pin: V(3.3, 1.95, 1.9)},
    explore: {focus: V(7.4, 1.0, 4.3), half: 2.6, pin: V(7.4, 3.2, 4.3)},
    hotel: {focus: V(12.8, 1.2, 4.6), half: 2.7, pin: V(12.8, 2.95, 4.5)},
    petshop: {focus: V(-14.6, .9, 4.0), half: 2.4, pin: V(-14.6, 2.25, 3.9)},
  };
  const guides = {
    'health-records': ['clinic', V(-10, 1.0, -2.6), 2.4], 'vaccination-papers': ['clinic', V(-10, .9, -2.2), 2.0], emergency: ['clinic', V(-9.2, 1.1, -2.8), 2.4],
    'pet-profile': ['home', V(hx + .65, .45, hz + .6), 1.5], weight: ['home', V(hx + .5, .35, hz + .5), 1.15], nutrition: ['home', V(hx - .55, .35, hz + .95), 1.2],
    reminders: ['home', V(hx + 1.0, 1.3, hz - 1.3), 1.25], milestones: ['home', V(hx - 1.9, 1.3, hz + .5), 1.3], 'care-team': ['home', V(hx + 1.9, .7, hz + 1.1), 1.8],
    pawai: ['pawai', V(5, 1.1, -2.4), 2.4], walks: ['park', V(12.8, .5, -2.0), 3.0], 'pet-id': ['board', V(2.8, .75, 2.05), 1.6],
    community: ['plaza', V(-1.6, .9, 4.3), 2.6], messages: ['plaza', V(-1.3, .7, 5.7), 1.6], pawshop: ['shop', V(-9, 1.1, 4.1), 2.2], nearby: ['explore', V(7.4, 1.2, 4.2), 2.5],
  };
  const extents = [];
  for (const x of [-15.5, 16]) for (const z of [-5.8, 7.0]) for (const y of [0, 2.6]) extents.push(V(x, y, z));
  return {V, home, hx, hz, spark, explorePins, walker, updateWalk, parkLoop, places, guides, extents, ready};
}

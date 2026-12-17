import { drinks, photoFor } from './catalog.js?v=tolgy1';

// Center and radii of the liquid plane, in thousandths of the corresponding photo.
const liquid = {
  ristretto: [476, 461, 143, 89], espresso: [442, 438, 211, 138],
  doppio: [454, 399, 250, 163], lungo: [433, 361, 246, 165],
  americano: [453, 345, 233, 142], 'espresso-macchiato': [453, 433, 175, 116],
  cortado: [490, 318, 221, 130], cappuccino: [430, 329, 269, 171],
  latte: [510, 331, 222, 122], 'latte-macchiato': [501, 177, 198, 89],
  'flat-white': [461, 359, 245, 139], 'espresso-tonik': [502, 248, 194, 101],
  'melange-becsi': [467, 350, 258, 153], 'ir-kave': [499, 173, 194, 92],
  papirpohar: [495, 277, 227, 130], 'papir-teto': [502, 273, 42, 9],
  'hideg-pohar': [498, 266, 228, 123], 'hideg-teto': [500, 217, 196, 74]
};

// The front lip hides part of the liquid in these cups, viewed from above.
const innerLip = {
  ristretto: [476, 385, 171, 130], espresso: [442, 374, 234, 166],
  doppio: [453, 351, 274, 184], lungo: [436, 318, 280, 184],
  americano: [453, 307, 251, 164], 'espresso-macchiato': [451, 387, 191, 140],
  cortado: [490, 267, 248, 144], latte: [510, 307, 234, 124],
  'espresso-tonik': [502, 179, 205, 107],
  papirpohar: [497, 249, 230, 136], 'hideg-pohar': [498, 203, 235, 113]
};
const side = 1000;
const asset = key => 'assets/' + key + '.webp?v=tolgy1';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const surfacePath = (ctx, x, y, rx, ry) => {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2);
};

function clipLiquid(ctx, key) {
  surfacePath(ctx, ...liquid[key]);
  ctx.clip();
  if (innerLip[key]) {
    surfacePath(ctx, ...innerLip[key]);
    ctx.clip();
  }
}

export class DrinkSurface {
  constructor(canvas,order={}) {
    this.surface=canvas;
    this.layer=canvas.getContext('2d',{willReadFrequently:true});
    this.layer?.setTransform(canvas.width/side,0,0,canvas.height/side,0,0);
    this.images=new Map();
    this.order=order;
    this.key=order.drink?photoFor(order):'';
  }
  texture(key) {
    if (!this.images.has(key)) {
      const img = new Image();
      img.onload = () => this.paint();
      this.images.set(key, img);
      img.src = asset(key);
    }
    const image = this.images.get(key);
    return image.complete && image.naturalWidth ? image : null;
  }

  paint() {
    const ctx = this.layer;
    if (!ctx || !this.key) return;
    ctx.clearRect(0, 0, side, side);
    const order = this.order;
    const mixed = order.milk && order.milk !== 'Tej nélkül' && drinks[order.drink]?.milk === 'optional';
    const decorated = order.ice === 'Jéggel' || order.scoop === 'Egy gombóc vanília'
      || order.cream === 'Tejszínhabbal' || ['Fahéj','Kakaó'].includes(order.dust);
    // The stock photos already contain espresso in the paper cup and tonic in the clear cup.
    const transferDrink = this.key === 'papirpohar' && order.drink !== 'espresso' && !mixed;
    this.surface.hidden = !order.drink || this.key === 'papir-teto' || !(mixed || decorated || transferDrink);
    if (this.surface.hidden) return;
    const [x, y, rx, ry] = liquid[this.key];
    ctx.save();
    clipLiquid(ctx, this.key);
    if (transferDrink) {
      const beverage = this.texture(order.drink);
      if (beverage) {
        const [sx, sy, sourceRx, sourceRy] = liquid[order.drink];
        // Sample inside the source rim and extend that texture to the target wall.
        const unit = beverage.naturalWidth / side;
        const sw = sourceRx * .92, sh = sourceRy * .92;
        ctx.drawImage(beverage, (sx-sw)*unit, (sy-sh)*unit, 2*sw*unit, 2*sh*unit, x-rx, y-ry, 2*rx, 2*ry);
      }
    }
    if (mixed) {
      const eddies = this.texture('tej-orveny');
      if (eddies) ctx.drawImage(eddies,x-rx,y-ry,2*rx,2*ry);
    }
    if (order.ice === 'Jéggel') {
      ctx.globalAlpha = this.key === 'hideg-teto' ? .48 : 1;
      this.garnish('jeg', x-rx*.32, y-ry*.19, rx*.78, -.33);
      this.garnish('jeg', x+rx*.31, y+ry*.19, rx*.85, .51);
    }
    if (order.scoop === 'Egy gombóc vanília') this.garnish('vanilia', x-rx*.24, y+ry*.16, rx*.96, -.2);
    if (order.cream === 'Tejszínhabbal') this.garnish('tejszinhab', x+rx*.13, y, rx*1.53, .15);
    if (order.dust === 'Fahéj' || order.dust === 'Kakaó') this.spice(ctx,x,y,rx,ry,order.dust);
    ctx.restore();
  }

  garnish(key, x, y, width, angle) {
    const image = this.texture(key);
    if (!image) return;
    const height = width * image.naturalHeight / image.naturalWidth;
    const ctx = this.layer;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(image, -width/2, -height/2, width, height);
    ctx.restore();
  }

  spice(ctx, x, y, rx, ry, type) {
    let seed = 193;
    const random = () => { seed = (1664525*seed+1013904223) >>> 0; return seed / 4294967296; };
    for (let i=0; i<270; i++) {
      const angle = random()*Math.PI*2;
      const radius = Math.sqrt(random());
      const dx = Math.cos(angle)*rx*.72*radius-rx*.13;
      const dy = Math.sin(angle)*ry*.54*radius+dx*.16;
      const grain = .9+2.7*random();
      ctx.fillStyle = type === 'Fahéj' ? 'rgba(123,57,20,.75)' : 'rgba(60,27,15,.8)';
      ctx.fillRect(x+dx, y+dy, grain, grain*.65);
    }
  }

}

export class Counter extends DrinkSurface {
  constructor() {
    super(document.getElementById('ingredients'));
    this.photo = document.getElementById('drink-photo');
    this.canvas = document.getElementById('motion');
    this.fx = this.canvas.getContext('2d');
    this.camera = this.photo.parentElement;
    this.steam = document.getElementById('coffee-steam');
    for (const ctx of [this.fx]) {
      if (ctx) ctx.setTransform(ctx.canvas.width / side, 0, 0, ctx.canvas.height / side, 0, 0);
    }
    this.frame = 0;
    this.wood = document.getElementById('guest-wood');
    new ResizeObserver(() => this.paintWood()).observe(this.wood);
    this.photo.addEventListener('load', () => {
      this.paintWood();
      this.paint();
    });
    reduced.addEventListener('change', () => this.stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
  }

  // Preserve the cup at the centre. Progressively widen the outer wood grain
  // to fit the phone, with the original scale at both joins.
  paintWood() {
    const w = this.wood.clientWidth, h = this.wood.clientHeight;
    if (!w || !h || !this.photo.complete || !this.photo.naturalWidth) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w * density), height = Math.round(h * density);
    this.wood.width = width;
    this.wood.height = height;
    const ctx = this.wood.getContext('2d');
    if (!ctx) return;
    const size = this.photo.naturalWidth;
    const edge = height * .16, extra = Math.max(0, (width - height) / 2);
    const margin = (width - height) / 2;
    const sourceX = x => {
      const offset = x - width / 2;
      const distance = Math.abs(offset) - (height / 2 - edge);
      if (distance <= 0) return (x - margin) * size / height;
      const mapped = 2 * distance / (1 + Math.sqrt(1 + 4 * extra * distance / (edge * edge)));
      return (.5 + Math.sign(offset) * (.5 - edge / height + mapped / height)) * size;
    };
    for (let x = 0; x < width; x++) {
      const start = sourceX(x);
      ctx.drawImage(this.photo, start, 0, sourceX(x + 1) - start, size, x, 0, 1, height);
    }
  }

  update(order, effect) {
    this.order = order;
    const next = photoFor(order);
    const changed = next !== this.key;
    if (changed) {
      this.stop();
      this.key = next;
      const source = asset(next);
      this.photo.src = source;
    }
    const [x, y] = liquid[next];
    const closed = order.lid === 'Tetővel';
    this.camera.style.setProperty('--align', y / 10 + '%');
    this.camera.style.setProperty('--steam-x', x / 10 + '%');
    this.camera.style.setProperty('--steam-y', y / 10 + '%');
    this.steam.hidden = order.temp === 'Hideg' || order.drink === 'espresso-tonik' || !order.drink;
    this.steam.classList.toggle('low', order.temp === 'Langyos');
    this.steam.classList.toggle('vent', closed);
    this.photo.alt = order.drink ? drinks[order.drink].name + (order.where === 'Elvitelre' ? ' elviteles pohárban' : ' a fa pulton') : 'Espresso a tölgyfa pulton';
    this.paint();
    if (changed && closed && !reduced.matches) {
      this.camera.classList.remove('lid-set');
      void this.camera.offsetWidth;
      this.camera.classList.add('lid-set');
    }
    if (effect) this.play(effect);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.fx?.clearRect(0, 0, side, side);
    this.canvas.hidden = true;
  }

  play(effect) {
    this.stop();
    if (!this.fx || reduced.matches || this.order.lid === 'Tetővel' || document.hidden) return;
    this.canvas.hidden = false;
    const started = performance.now();
    const [x,y,rx,ry] = liquid[this.key];
    const amount = this.order.qty === '2 adag' ? 2 : 1;
    const animate = now => {
      const time = now-started;
      this.fx.clearRect(0,0,side,side);
      if (effect === 'sugar') {
        for (let i=0; i<amount; i++) {
          const t = time - i*365;
          if (t < 0) continue;
          const dx = amount===1 ? 0 : (i ? .24 : -.23)*rx;
          const dy = (i ? .12 : -.07)*ry;
          if (t<405) this.fallingCube(x+dx,y+dy,rx,t/405);
          else this.ripples(x+dx,y+dy,rx,ry,(t-405)/1000);
        }
      } else if (effect === 'milk' || effect === 'honey' || effect === 'syrup') {
        this.pour(x,y,rx,ry,time/1000,effect);
      } else {
        this.ripples(x,y,rx,ry,time/1000);
      }
      if (time<2180) this.frame=requestAnimationFrame(animate);
      else this.stop();
    };
    this.frame=requestAnimationFrame(animate);
  }

  serve() {
    this.stop();
    const wood = this.texture('pult');
    if (!this.fx || reduced.matches || !wood || !this.photo.complete || !this.photo.naturalWidth) return;
    // Move the photographed place setting across a stationary counter, then restore the exact still.
    const tray = document.createElement('canvas');
    tray.width = tray.height = this.canvas.width;
    const plate = tray.getContext('2d');
    if (!plate) return;
    const width = tray.width;
    plate.drawImage(this.photo,0,0,width,width);
    if (!this.surface.hidden) plate.drawImage(this.surface,0,0,width,width);
    const matte = plate.createRadialGradient(width*.5,width*.51,width*.33,width*.5,width*.51,width*.59);
    matte.addColorStop(0,'#000');
    matte.addColorStop(.65,'#000');
    matte.addColorStop(1,'transparent');
    plate.globalCompositeOperation = 'destination-in';
    plate.fillStyle = matte;
    plate.fillRect(0,0,width,width);

    this.canvas.hidden = false;
    const start = performance.now();
    const ctx = this.fx;
    const slide = now => {
      const t = Math.min(1,(now-start)/650);
      const travel = Math.pow(1-t,3);
      ctx.clearRect(0,0,side,side);
      ctx.save();
      ctx.globalAlpha = Math.min(1,(1-t)*5);
      ctx.drawImage(wood,0,0,side,side);
      ctx.translate(side*.5-105*travel, side*.5-235*travel+7*Math.sin(t*Math.PI));
      ctx.rotate(-.07*travel);
      ctx.drawImage(tray,-side/2,-side/2,side,side);
      ctx.restore();
      if (t<1) this.frame=requestAnimationFrame(slide);
      else this.play('ripple');
    };
    this.frame=requestAnimationFrame(slide);
  }

  fallingCube(x, y, rx, t) {
    const ctx = this.fx;
    const width = Math.max(24, Math.min(42,rx*.26));
    const sugar = this.texture(this.order.sweet==='Barna cukor' ? 'barna-cukor' : 'cukor');
    ctx.save();
    ctx.translate(x-61*(1-t), y-210*(1-t*t));
    ctx.rotate(-.64+.96*t);
    if (sugar) {
      ctx.drawImage(sugar,-width/2,-width/2,width,width);
    } else {
      ctx.fillStyle=this.order.sweet==='Barna cukor'?'#bc894e':'#f1e7cd';
      ctx.fillRect(-width/2,-width/2,width,width);
    }
    ctx.restore();
  }

  ripples(x, y, rx, ry, age) {
    if (age<0 || age>1.42) return;
    const ctx = this.fx;
    ctx.save();
    clipLiquid(ctx, this.key);
    for (let i=0; i<3; i++) {
      const t=age-i*.12;
      if (t<=0 || t>=1.2) continue;
      const radius=rx*(.027+.76*t);
      const vertical=radius*(ry/rx);
      ctx.save();
      surfacePath(ctx,x,y,radius+2.3,vertical+2);
      ctx.ellipse(x,y,Math.max(1,radius-2),Math.max(1,vertical-1.6),0,0,Math.PI*2,true);
      ctx.clip('evenodd');
      if (this.photo.complete && this.photo.naturalWidth) {
        ctx.translate(x,y);
        ctx.scale(1.026,1.026);
        ctx.drawImage(this.photo,-x,-y,side,side);
        if (!this.surface.hidden) ctx.drawImage(this.surface,-x,-y,side,side);
      }
      ctx.restore();
      surfacePath(ctx,x,y,radius,vertical);
      ctx.strokeStyle='rgba(248,201,133,'+(.65*(1-t/1.2))+')';
      ctx.lineWidth=2.2*(1-t/1.4);
      ctx.stroke();
    }
    if (age<.35) {
      ctx.fillStyle='#ddaa77';
      for (let i=0;i<8;i++) {
        const angle=i*2.399;
        const dx=Math.cos(angle)*age*rx*.84;
        const dy=Math.sin(angle)*age*ry*.58-106*age+260*age*age;
        ctx.beginPath(); ctx.arc(x+dx,y+dy,2.4*(1-age/.35),0,Math.PI*2); ctx.fill();
      }
    }
    ctx.restore();
  }

  pour(x,y,rx,ry,t,effect) {
    const ctx=this.fx;
    const milk=effect==='milk';
    const syrups = { Vanília: '221,177,98', Karamell: '177,96,39', Mogyoró: '140,78,43' };
    const color = milk ? '244,224,182' : effect === 'syrup' ? syrups[this.order.syrup] || '178,106,38' : '191,123,42';
    const opacity=Math.min(1,t*5)*Math.max(0,1-(t-.48)*3);
    if (opacity>0) {
      ctx.save();
      ctx.lineCap='round';
      ctx.lineWidth=milk?8:4;
      const stream=ctx.createLinearGradient(x-rx*.9,y-ry*1.32,x,y);
      stream.addColorStop(0,'rgba('+color+',0)');
      stream.addColorStop(1,'rgba('+color+','+opacity+')');
      ctx.strokeStyle=stream;
      ctx.beginPath(); ctx.moveTo(x-rx*.9,y-ry*1.32);
      ctx.quadraticCurveTo(x-rx*.24,y-ry*1.02,x,y); ctx.stroke();
      ctx.restore();
    }
    if (t<1.6) {
      ctx.save();
      clipLiquid(ctx, this.key);
      ctx.lineCap='round';
      for (let strand=0;strand<3;strand++) {
        ctx.beginPath();
        const length=Math.min(1,t*2);
        for (let i=0;i<=60;i++) {
          const f=i/60*length;
          const a=f*5.7+t*2+strand*.28;
          const r=f*rx*(.58+t*.11);
          const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*ry/rx;
          if (!i) ctx.moveTo(px,py); else ctx.lineTo(px,py);
        }
        ctx.lineWidth=(milk?5:3)+strand*1.8;
        ctx.strokeStyle='rgba('+color+','+Math.min(.53,t*2)*(1-t/1.6)/(1+.3*strand)+')';
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

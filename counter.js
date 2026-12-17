import { drinks, photoFor } from './catalog.js';

// Center and radii of the visible liquid, measured in thousandths of each photograph.
const liquid = {
  espresso: [497, 458, 179, 184], ristretto: [501, 479, 82, 78],
  doppio: [499, 454, 140, 136], lungo: [499, 449, 177, 166],
  americano: [501, 412, 218, 198], 'espresso-macchiato': [503, 405, 146, 132],
  cortado: [483, 352, 201, 140], cappuccino: [501, 373, 252, 218],
  latte: [500, 198, 180, 95], 'latte-macchiato': [501, 195, 175, 91],
  'flat-white': [489, 311, 233, 165], 'espresso-tonik': [505, 171, 168, 75],
  'melange-becsi': [502, 288, 231, 161], 'ir-kave': [491, 153, 165, 75],
  papirpohar: [497, 417, 190, 144], 'papir-teto': [493, 446, 42, 11],
  'hideg-pohar': [499, 345, 222, 141], 'hideg-teto': [503, 304, 214, 125]
};
const side = 1000;
const asset = key => 'assets/' + key + '.webp';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const surfacePath = (ctx, x, y, rx, ry) => {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2);
};

export class Counter {
  constructor() {
    this.photo = document.getElementById('drink-photo');
    this.surface = document.getElementById('ingredients');
    this.layer = this.surface.getContext('2d', {willReadFrequently:true});
    this.canvas = document.getElementById('motion');
    this.fx = this.canvas.getContext('2d');
    this.camera = this.photo.parentElement;
    this.steam = document.getElementById('coffee-steam');
    for (const ctx of [this.layer, this.fx]) {
      if (ctx) ctx.setTransform(ctx.canvas.width / side, 0, 0, ctx.canvas.height / side, 0, 0);
    }
    this.images = new Map();
    this.order = {};
    this.key = '';
    this.frame = 0;
    this.photo.addEventListener('load', () => this.paint());
    reduced.addEventListener('change', () => this.stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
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

  update(order, effect) {
    this.order = order;
    const next = photoFor(order);
    const changed = next !== this.key;
    if (changed) {
      this.stop();
      this.key = next;
      this.photo.src = asset(next);
    }
    const [x, y] = liquid[next];
    const closed = order.lid === 'Tetővel';
    this.camera.style.setProperty('--align', y / 10 + '%');
    this.camera.style.setProperty('--steam-x', x / 10 + '%');
    this.camera.style.setProperty('--steam-y', y / 10 + '%');
    this.steam.hidden = order.temp === 'Hideg' || order.drink === 'espresso-tonik' || !order.drink;
    this.steam.classList.toggle('low', order.temp === 'Langyos');
    this.steam.classList.toggle('vent', closed);
    this.photo.alt = order.drink ? drinks[order.drink].name + (order.where === 'Elvitelre' ? ' elviteles pohárban' : ' a presszópulton') : 'Espresso a zöld márványpulton';
    this.paint();
    if (changed && closed && !reduced.matches) {
      this.camera.classList.remove('lid-set');
      void this.camera.offsetWidth;
      this.camera.classList.add('lid-set');
    }
    if (effect) this.play(effect);
  }

  paint() {
    const ctx = this.layer;
    if (!ctx || !this.key) return;
    ctx.clearRect(0, 0, side, side);
    const order = this.order;
    const mixed = order.milk && order.milk !== 'Tej nélkül' && drinks[order.drink]?.milk === 'optional';
    const decorated = order.ice === 'Jéggel' || order.scoop === 'Egy gombóc vanília'
      || order.cream === 'Tejszínhabbal' || ['Fahéj','Kakaó'].includes(order.dust);
    this.surface.hidden = !order.drink || order.lid === 'Tetővel' || !(mixed || decorated || order.where === 'Elvitelre');
    if (this.surface.hidden) return;
    const [x, y, rx, ry] = liquid[this.key];
    ctx.save();
    surfacePath(ctx, x, y, rx, ry);
    ctx.clip();
    // In an open takeaway cup the ordered drink keeps its own surface.
    if (order.where === 'Elvitelre') {
      const beverage = this.texture(order.drink);
      if (beverage) {
        const [sx, sy, sw, sh] = liquid[order.drink];
        const unit = beverage.naturalWidth / side;
        ctx.drawImage(beverage, (sx-sw)*unit, (sy-sh)*unit, 2*sw*unit, 2*sh*unit, x-rx, y-ry, 2*rx, 2*ry);
      }
    }
    if (mixed) {
      const eddies = this.texture('tej-orveny');
      if (eddies) ctx.drawImage(eddies,x-rx,y-ry,2*rx,2*ry);
    }
    if (order.ice === 'Jéggel') {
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
    const stone = this.texture('pult');
    if (!this.fx || reduced.matches || !stone || !this.photo.complete || !this.photo.naturalWidth) return;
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
      ctx.drawImage(stone,0,0,side,side);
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
    surfacePath(ctx, ...liquid[this.key]);
    ctx.clip();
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
    const color=milk?'244,224,182':'178,106,38';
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
      surfacePath(ctx,x,y,rx,ry); ctx.clip();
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

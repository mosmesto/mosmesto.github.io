(function (root) {
  'use strict';
  const size = 260;
  const scale = size / 2.24;
  const tilt = Math.atan2(1.66 - 1.326, 8);
  const closed = .08;
  const colors = {
    blue:['#dbf4ff','#c9efff','#52baff'],
    mint:['#d6ffed','#baf8de','#4eeab2'],
    violet:['#f0e2ff','#decaff','#ae78ff'],
    amber:['#fff0c8','#ffe6ab','#ffb74d'],
    rose:['#ffe0e4','#ffc0ca','#fa8298'],
    steel:['#f0f3f5','#dce6ee','#9db5c8']
  };
  const expressions = {
    neutral: {width:1, height:1, mouth:'gentle'},
    happy: {eyes:'arc', width:1.04, height:.84, brow:'soft', mouth:'smile', cheeks:true},
    surprised: {width:1.17, height:1.11, brow:'high', mouth:'round'},
    wink: {eyes:'wink', width:1, height:.92, brow:'raised', mouth:'smile', cheeks:true},
    curious: {width:.88, height:.82, brow:'raised', mouth:'curious'},
    thinking: {width:.9, height:.7, brow:'furrow', mouth:'line'},
    caring: {width:1, height:.76, brow:'soft', mouth:'gentle'},
    sad: {width:1, height:1, mouth:'frown'}
  };

  function project(x, y, z, angle) {
    return [
      size/2 + scale*(Math.cos(angle)*x + Math.sin(angle)*y),
      size/2 - scale*(Math.cos(tilt)*(z-1.326) +
        Math.sin(tilt)*(-Math.sin(angle)*x + Math.cos(angle)*y))
    ];
  }

  function roundedStroke(ctx, path, width) {
    ctx.beginPath();
    path(ctx);
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function mouth(ctx, shape, angle, speech) {
    if (!shape) return;
    const [x,y] = project(0,-.696,1.403,angle);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(Math.max(.22, Math.cos(angle)),1);
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.8;
    if (speech > .14) {
      roundedStroke(ctx, c => c.ellipse(0,0,8-speech*2,1.3+speech*4,0,0,Math.PI*2),2.6);
    } else if (shape === 'round' || shape === 'curious') {
      roundedStroke(ctx, c => c.ellipse(0,0,shape==='round'?6:4,shape==='round'?5:3,0,0,Math.PI*2),2.6);
    } else {
      const curve = shape === 'smile' ? 8 : shape === 'gentle' ? 4 : shape === 'frown' ? -9 : 0;
      roundedStroke(ctx, c => { c.moveTo(-11,-1); c.quadraticCurveTo(0,curve,11,-1); },2.8);
    }
    ctx.restore();
  }

  function draw(canvas, atlas, options) {
    const ctx = canvas.getContext('2d');
    const {index, mood, blink, glance, glanceY = 0, color, speech, blend, previousMood, waveAtlas, waveFrame, outfit} = options;
    const pose = expressions[mood] || expressions.neutral;
    const angle = (index > 24 ? index - 48 : index) * Math.PI / 24;
    ctx.clearRect(0,0,size,size);
    if (outfit) {
      const frame = waveFrame >= 0 ? 48 + waveFrame : index;
      ctx.drawImage(outfit,(frame%8)*size,Math.floor(frame/8)*size,size,size,0,0,size,size);
    } else if (waveFrame >= 0) {
      ctx.drawImage(waveAtlas,(waveFrame%5)*size,Math.floor(waveFrame/5)*size,size,size,0,0,size,size);
    } else {
      ctx.drawImage(atlas,(index%8)*size,Math.floor(index/8)*size,size,size,0,0,size,size);
    }
    if (Math.abs(angle) >= Math.PI/2) return;

    const [fill,stroke,glow] = colors[color] || colors.blue;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.shadowColor = glow;
    ctx.lineCap = 'round';
    if (blend < 1) drawPose(ctx,expressions[previousMood] || expressions.neutral,angle,blink,glance,glanceY,speech,1-blend);
    if (blend > 0) drawPose(ctx,pose,angle,blink,glance,glanceY,speech,blend);
  }

  function drawPose(ctx, pose, angle, blink, glance, glanceY, speech, opacity) {
    const facing = Math.cos(angle);
    const mouthVisibility = Math.min(1, facing*2.7);
    for (const sign of [-1,1]) {
      const near = angle*sign >= 0;
      const limit = near ? 1.51 : 1.01;
      const visibility = Math.min(1, Math.max(0, (limit-Math.abs(angle))/.23));
      if (!visibility) continue;
      const [x,y] = project(sign*.207 + glance,-.687,1.574 - glanceY,angle);
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(Math.max(.22, facing + (near ? .04 : -.08)),1);
      ctx.globalAlpha = visibility*opacity;
      ctx.shadowBlur = 12;
      const openness = Math.max(closed, blink);
      if (pose.eyes === 'arc' || (pose.eyes === 'wink' && sign < 0)) {
        roundedStroke(ctx, c => {
          c.moveTo(-8,2);
          c.quadraticCurveTo(0,-(pose.eyes === 'wink' ? 4 : 12*openness),8,2);
        },3.5);
      } else {
        ctx.beginPath();
        ctx.ellipse(0,0,6.6*pose.width,14*pose.height*openness,0,0,Math.PI*2);
        ctx.fill();
      }
      if (pose.brow) {
        const rise = pose.brow === 'high' ? -23 : pose.brow === 'raised' && sign>0 ? -23 : -17;
        const slant = pose.brow === 'furrow' ? sign*4 : 0;
        ctx.globalAlpha *= .76;
        ctx.shadowBlur = 4;
        roundedStroke(ctx, c => {
          c.moveTo(-7,rise-slant);
          c.quadraticCurveTo(0,rise-4,7,rise+slant);
        },2.2);
      }
      if (pose.cheeks) {
        ctx.globalAlpha = visibility*opacity*.65;
        ctx.shadowBlur = 5;
        roundedStroke(ctx, c => {
          c.moveTo(sign*8-2,12);
          c.lineTo(sign*8+3,12);
        },2.2);
      }
      ctx.restore();
    }
    ctx.globalAlpha = mouthVisibility*opacity;
    mouth(ctx,pose.mouth,angle,speech);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  root.SpaceikFace = {draw};
})(window);

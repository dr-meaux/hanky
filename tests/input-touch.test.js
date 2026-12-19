/* State-machine regression checks. DOM handlers are called with synthetic
   touch IDs, not browser input or a physical phone. */
'use strict';
const assert = require('node:assert/strict');
const target = () => {
  const handlers = {}, classes = new Set();
  return { style: {}, classList: {
    add: c => classes.add(c), remove: c => classes.delete(c),
    contains: c => classes.has(c), toggle(c, on) { on ? classes.add(c) : classes.delete(c); }
  }, addEventListener(ev, fn) { (handlers[ev] ||= []).push(fn); },
  dispatch(ev, data = {}) { for (const fn of handlers[ev] || []) fn({ cancelable: true, preventDefault() {}, ...data }); } };
};
const win = target(), doc = target(), orientation = target();
const ids = Object.fromEntries(['stick','knob','stickZone','lookZone','bJump','bAct1','bAct2'].map(id => [id, target()]));
global.document = Object.assign(doc, { getElementById: id => ids[id], hidden: false });
global.addEventListener = win.addEventListener.bind(win);
global.matchMedia = () => orientation;
const Input = require('../game/input.js');
Input.attach();
const t = (id, x=200, y=400) => ({ identifier:id, clientX:x, clientY:y });
const fire = (el, event, ...changedTouches) => el.dispatch(event, { changedTouches });
const end = (el, event, ...touches) => { fire(el,event,...touches); fire(win,event,...touches); };
const check = (v, msg) => { assert.ok(v,msg); console.log('PASS '+msg); };

fire(ids.bAct1,'touchstart',t(1));
check(Input.state.act1 && Input.takeEdges().act1, 'SHOOT hold and initial edge');
fire(win,'touchmove',t(1,219,388));
const movement=Input.takeLook();
check(movement.dx===19 && movement.dy===-12 && Input.state.act1,'held action steers aim');
Input.releaseTouchHands();
check(!Input.state.act1 && !Input.takeEdges().act1 && !ids.bAct1.classList.contains('on'),'tool tap clears held hand and queued edge');
fire(win,'touchmove',t(1,225,380));
check(Input.takeLook().dx===6 && !Input.state.act1,'old finger can continue aiming without action');
fire(ids.bAct1,'touchstart',t(2));
check(Input.state.act1 && Input.takeEdges().act1,'fresh DIG touch arms the new hand');
end(ids.bAct1,'touchend',t(1));
check(Input.state.act1,'late release of old finger cannot cancel new dig');
end(ids.bAct1,'touchend',t(2));
check(!Input.state.act1,'new finger release stops dig');
fire(ids.bAct2,'touchstart',t(3));
check(Input.state.act2 && Input.takeEdges().act2,'BUILD hold starts independently');
Input.releaseTouchHands();
check(!Input.state.act2 && !Input.takeEdges().act2,'return to FIGHT cancels BUILD edge and hold');
end(ids.bAct2,'touchend',t(3));
fire(ids.stickZone,'touchstart',t(4,40,400));fire(ids.stickZone,'touchmove',t(4,80,360));
fire(ids.bJump,'touchstart',t(5));
fire(ids.bAct1,'touchstart',t(6));fire(win,'touchmove',t(6,230,380));
check(Input.state.jump && Input.state.mx!==0 && Input.state.act1 && ids.stick.classList.contains('on'),'simultaneous movement, jump and attack');
orientation.dispatch('change');
check(!Input.state.act1 && !Input.state.jump && !Input.state.mx && !Input.state.my,'rotation clears state');
check(!Object.values(Input.takeEdges()).some(v=>typeof v==='boolean'&&v) && Input.takeLook().dx===0,'rotation clears queued edges and accumulated aim');
check(!ids.stick.classList.contains('on') && !ids.bJump.classList.contains('on') && !ids.bAct1.classList.contains('on'),'rotation clears drag and button visuals');
fire(win,'touchmove',t(6,290,380));fire(ids.stickZone,'touchmove',t(4,100,310));
check(!Input.state.mx && !Input.takeLook().dx,'late events from pre-rotation touches ignored');
fire(ids.stickZone,'touchstart',t(7,40,400));fire(ids.stickZone,'touchmove',t(7,80,360));
check(Input.state.mx!==0 && Input.state.my!==0,'fresh movement works after rotation');
end(ids.stickZone,'touchcancel',t(7));
check(!Input.state.mx && !Input.state.my,'touch cancel stops stick');
fire(ids.bAct2,'touchstart',t(8));Input.clear();end(ids.bAct2,'touchend',t(8));
check(!Input.state.act2 && !Input.takeEdges().act2,'scene reset clears held and queued actions');
fire(ids.bJump,'touchstart',t(9));doc.hidden=true;doc.dispatch('visibilitychange');
check(!Input.state.jump && !ids.bJump.classList.contains('on'),'background cancellation');

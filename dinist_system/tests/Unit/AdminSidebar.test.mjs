import test from 'node:test';
import assert from 'node:assert/strict';
import {clampSidebarWidth,initializeSidebarResize} from '../../resources/js/admin-sidebar.js';

// Verify pointer interaction, persistence, and the collapsed/mobile boundaries.
function setup({collapsed=false,width=1280,stored=null}={}) {
  const handlers={};const saved=new Map(stored?[['clinic-sidebar-width',stored]]:[]);const properties={};const classes=new Set(collapsed?['is-collapsed']:[]);const attributes={};
  const shell={style:{setProperty:(k,v)=>properties[k]=v},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)}};
  const handle={setAttribute:(k,v)=>attributes[k]=v,setPointerCapture(){},hasPointerCapture:()=>true,releasePointerCapture(){},matches:()=>true,closest:()=>handle};
  const root={querySelector:s=>s==='.admin-shell'?shell:handle,addEventListener:(name,fn)=>handlers[name]=fn};
  const storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const viewport={innerWidth:width,addEventListener(){}};
  const repaint=initializeSidebarResize(root,{storage,viewport});repaint();
  const pointer=(clientX,extra={})=>({target:handle,pointerId:1,button:0,clientX,preventDefault(){},...extra});
  return {handlers,saved,properties,classes,attributes,repaint,pointer,handle};
}
test('sidebar restores and bounds saved widths',()=>{const app=setup({stored:'350'});assert.equal(app.properties['--sidebar'],'350px');assert.equal(clampSidebarWidth(999,1280),420);assert.equal(clampSidebarWidth(100,1280),220);assert.equal(clampSidebarWidth(420,810),410);});
test('drag updates the layout immediately and persists only when finished',()=>{const app=setup();app.handlers.pointerdown(app.pointer(242));app.handlers.pointermove(app.pointer(330));assert.equal(app.properties['--sidebar'],'330px');assert.equal(app.saved.has('clinic-sidebar-width'),false);app.handlers.pointerup(app.pointer(330));assert.equal(app.saved.get('clinic-sidebar-width'),'330');assert.equal(app.classes.has('is-resizing'),false);app.repaint();assert.equal(app.attributes['aria-valuenow'],'330');});
test('collapsed and mobile navigation cannot be resized',()=>{for(const config of [{collapsed:true},{width:700}]){const app=setup(config);app.handlers.pointerdown(app.pointer(242));app.handlers.pointermove(app.pointer(400));assert.equal(app.properties['--sidebar'],'242px');assert.equal(app.classes.has('is-resizing'),false);}});
test('keyboard resizing supports arrows and width limits',()=>{const app=setup();const key=key=>app.handlers.keydown({target:app.handle,key,preventDefault(){},stopPropagation(){}});key('ArrowRight');assert.equal(app.saved.get('clinic-sidebar-width'),'252');key('End');assert.equal(app.attributes['aria-valuenow'],'420');key('Home');assert.equal(app.attributes['aria-valuenow'],'220');});

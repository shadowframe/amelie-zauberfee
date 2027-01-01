import type { InputIntent, Point2 } from '../types';
import { TouchInput } from './TouchInput';
import { KeyboardInput } from './KeyboardInput';
export class InputManager {
 private readonly pointer: TouchInput;
 private readonly keyboard: KeyboardInput;
 private readonly intent: InputIntent = { x:0,z:0,target:null,continuous:false };
 private readonly point: Point2 = { x:0,z:0 };
 private screenX = 0; private screenY = 0;
 private readonly abort = new AbortController();
 constructor(canvas:HTMLCanvasElement, private readonly project:(x:number,y:number,out:Point2)=>boolean, private readonly callbacks:{ action:()=>void;jump:()=>void;menu:()=>void;stop:()=>void;target:(point:Point2)=>void }) {
  this.pointer = new TouchInput(canvas,{ tap:(x,y)=>this.setTarget(x,y,false),hold:(x,y)=>this.setTarget(x,y,true),move:(x,y)=>this.setTarget(x,y,true),stop:()=>this.clearTarget() });
  this.keyboard = new KeyboardInput({ action:callbacks.action,jump:callbacks.jump,menu:callbacks.menu,movement:()=>{if (this.pointer.active || this.intent.target) this.pointer.reset();} });
  window.addEventListener('blur',()=>this.reset(),{signal:this.abort.signal});
 }
 private setTarget(x:number,y:number,continuous:boolean):void {
  this.screenX=x;this.screenY=y;
  if (!this.project(x,y,this.point)) { this.clearTarget(); return; }
  this.intent.target=this.point; this.intent.continuous=continuous; this.callbacks.target(this.point);
 }
 sample():InputIntent {
  this.intent.x=this.keyboard.x; this.intent.z=this.keyboard.z;
  if (this.intent.x || this.intent.z) { this.intent.target=null; this.intent.continuous=false; }
  else if (this.intent.continuous && !this.project(this.screenX,this.screenY,this.point)) this.clearTarget();
  return this.intent;
 }
 clearTarget():void { this.intent.target=null;this.intent.continuous=false;this.callbacks.stop(); }
 setEnabled(enabled:boolean):void { this.pointer.enabled=enabled;this.keyboard.enabled=enabled;if (!enabled) this.reset(); }
 setSensitivity(value:number):void { this.pointer.sensitivity=value; }
 reset():void { this.keyboard.reset();this.pointer.reset();this.clearTarget(); }
 dispose():void { this.abort.abort();this.keyboard.dispose();this.pointer.dispose(); }
}

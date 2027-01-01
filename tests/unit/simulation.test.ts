import { describe,expect,it,vi } from 'vitest';
import { Vector3 } from 'three';
import { Player } from '../../src/entities/Player';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { MovementSystem } from '../../src/systems/MovementSystem';
import { InteractionSystem } from '../../src/systems/InteractionSystem';
import { CONFIG } from '../../src/core/Config';
import type { InputIntent } from '../../src/types';
const direction=(x:number,z:number):InputIntent=>({x,z,target:null,continuous:false});
function simulate(x:number,z:number,hz=60):{distance:number;speed:number} {
 const p=new Player();p.state.position.set(0,0,0);const movement=new MovementSystem(new CollisionSystem([]));
 for(let i=0;i<hz;i++) movement.update(p.state,direction(x,z),1/hz);
 return {distance:p.state.position.length(),speed:movement.speed};
}
describe('Bewegung',()=>{
 it('normalisiert diagonale Eingaben',()=>{expect(simulate(1,1).distance).toBeCloseTo(simulate(1,0).distance,8);expect(simulate(1,1).speed).toBeCloseTo(CONFIG.movement.speed,8);});
 it('beschleunigt und verzögert weich',()=>{const p=new Player(),m=new MovementSystem(new CollisionSystem([]));m.update(p.state,direction(1,0),1/60);expect(m.speed).toBeGreaterThan(0);expect(m.speed).toBeLessThan(4);for(let i=0;i<60;i++)m.update(p.state,direction(1,0),1/60);const fast=m.speed;m.update(p.state,direction(0,0),1/60);expect(m.speed).toBeLessThan(fast);expect(m.speed).toBeGreaterThan(0);for(let i=0;i<60;i++)m.update(p.state,direction(0,0),1/60);expect(m.speed).toBe(0);});
 it('ist zeitbasiert bei 30 und 120 Hz',()=>{expect(Math.abs(simulate(0,-1,30).distance-simulate(0,-1,120).distance)).toBeLessThan(0.06);});
 it('erreicht ein Tap-Ziel und stoppt ohne Überschwingen',()=>{const p=new Player(),m=new MovementSystem(new CollisionSystem([]));p.state.position.set(0,0,0);const input:InputIntent={...direction(0,0),target:{x:1,z:0}};let done=false;for(let i=0;i<180&&!done;i++)done=m.update(p.state,input,1/60);expect(done).toBe(true);expect(p.state.position.x).toBeGreaterThan(0.85);expect(p.state.position.x).toBeLessThanOrEqual(1);expect(m.speed).toBe(0);});
 it('beendet ein blockiertes Tap-Ziel',()=>{const p=new Player(),m=new MovementSystem(new CollisionSystem([{id:'wall',minX:1,maxX:2,minZ:-2,maxZ:2}]));p.state.position.set(0,0,0);let done=false;for(let i=0;i<120&&!done;i++)done=m.update(p.state,{...direction(0,0),target:{x:3,z:0}},1/60);expect(done).toBe(true);expect(p.state.position.x).toBeCloseTo(1-CONFIG.movement.radius);});
});
describe('Kollisionen',()=>{
 const wall={id:'wall',minX:1,maxX:2,minZ:-1,maxZ:1};
 it('verhindert Tunneln auch bei großen Schritten',()=>{const c=new CollisionSystem([wall]);const p=new Vector3(0,0,0);c.move(p,100,0);expect(p.x).toBeCloseTo(1-c.radius);expect(c.isWalkable(p)).toBe(true);});
 it('begrenzt alle Weltkanten',()=>{const c=new CollisionSystem([]);for(const [x,z] of [[100,0],[-100,0],[0,100],[0,-100]]){const p=new Vector3();c.move(p,x!,z!);expect(c.isWalkable(p)).toBe(true);expect(Math.abs(p.x)).toBeLessThanOrEqual(14-c.radius);expect(Math.abs(p.z)).toBeLessThanOrEqual(14-c.radius);}});
 it('gleitet an Hindernissen entlang',()=>{const c=new CollisionSystem([wall]),p=new Vector3();c.move(p,2,0.5);expect(p.x).toBeCloseTo(1-c.radius);expect(p.z).toBe(0.5);});
 it('weist Positionen in Hindernissen ab',()=>{expect(new CollisionSystem([wall]).isWalkable({x:1.5,z:0})).toBe(false);});
});
describe('Interaktion',()=>{
 it('prüft inklusive Radiusgrenze und löst außerhalb nichts aus',()=>{const action=vi.fn(()=> 'Offen');const s=new InteractionSystem([{id:'chest',name:'Kiste',description:'Test',position:new Vector3(),radius:2,action}]);expect(s.execute(new Vector3(2.01,0,0))).toBeNull();expect(action).not.toHaveBeenCalled();expect(s.execute(new Vector3(2,0,0))).toBe('Offen');expect(action).toHaveBeenCalledOnce();});
 it('wählt das nächste Objekt unabhängig von der Reihenfolge',()=>{const s=new InteractionSystem([3,1].map(x=>({id:String(x),name:'Test',description:'',position:new Vector3(x,0,0),radius:5,action:()=>''})));expect(s.update(new Vector3())?.id).toBe('1');});
});

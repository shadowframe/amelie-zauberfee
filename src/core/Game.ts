import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { DEFAULT_SETTINGS } from './Config';
import { GameLoop } from './GameLoop';
import { EventBus } from './EventBus';
import { Renderer } from '../rendering/Renderer';
import { SceneManager } from '../rendering/SceneManager';
import { CameraController } from '../rendering/CameraController';
import { Player } from '../entities/Player';
import { CharacterModel } from '../entities/CharacterModel';
import { ChestModel } from '../entities/ChestModel';
import type { TreeModel } from '../entities/TreeModel';
import type { PlantModel } from '../entities/PlantModel';
import type { HedgeModel } from '../entities/HedgeModel';
import type { RoadModel } from '../entities/RoadModel';
import type { StoneModel } from '../entities/StoneModel';
import type { HouseModel } from '../entities/HouseModel';
import { CharacterAnimator } from '../animation/CharacterAnimator';
import { TestWorld } from '../world/TestWorld';
import { CollisionSystem } from '../systems/CollisionSystem';
import { JumpSystem } from '../systems/JumpSystem';
import { MovementSystem } from '../systems/MovementSystem';
import { InteractionSystem } from '../systems/InteractionSystem';
import { StorageSystem } from '../systems/StorageSystem';
import { InputManager } from '../input/InputManager';
import { HUD } from '../ui/HUD';
import { Menu } from '../ui/Menu';
import type { GameSettings, Point2, SavedGame } from '../types';
import { DEFAULT_LEVEL, LEVEL_OPTIONS, LEVELS, type LevelId } from '../world/levels';
export class Game {
 readonly player = new Player();
 private readonly scene = new SceneManager();
 private readonly camera = new CameraController();
 private readonly animator: CharacterAnimator;
 private readonly world: TestWorld;
 private readonly collision: CollisionSystem;
 private readonly movement: MovementSystem;
 private readonly jump = new JumpSystem();
 private readonly interactions: InteractionSystem;
 private readonly events = new EventBus<{ notice:string }>();
 private readonly storage: StorageSystem;
 private readonly renderer: Renderer;
 private readonly input: InputManager;
 private readonly hud: HUD;
 private readonly menu: Menu;
 private readonly loop: GameLoop;
 private readonly resizeObserver: ResizeObserver;
 private readonly abort = new AbortController();
 private readonly raycaster = new Raycaster();
 private readonly ndc = new Vector2();
 private readonly ground = new Plane(new Vector3(0,1,0),0);
 private readonly hit = new Vector3();
 private settings: GameSettings;
 private level: LevelId;
 private positions: SavedGame['positions'];
 private saveTime = 0;
 private hudTime = 0;
 private contextLost = false;
 private lastSavedX = NaN; private lastSavedZ = NaN;
 private readonly hudData = { x:0,z:0,speed:0,animation:'Idle',interaction:null as string|null,description:null as string|null };
 constructor(private readonly container:HTMLElement, private readonly model:CharacterModel, private readonly chest:ChestModel,
  tree:TreeModel, bush:PlantModel, flowerPatch:PlantModel, hedge:HedgeModel, road:RoadModel, stone:StoneModel, house:HouseModel, houseTeal:HouseModel) {
  this.animator = new CharacterAnimator(model);
  let backend: Storage | null = null;
  try { backend = window.localStorage; } catch (error) { console.warn('Lokale Speicherung ist in diesem Browser nicht verfügbar.',error); }
  this.storage = new StorageSystem(backend);
  const saved = this.storage.load();
  this.settings = saved.settings;
  this.level = saved.level;
  this.positions = saved.positions;
  this.world = new TestWorld(this.scene.scene, chest, tree, bush, flowerPatch, hedge, road, stone, LEVELS[this.level], house, houseTeal);
  this.collision = new CollisionSystem(this.world.obstacles, this.world.bounds);
  this.movement = new MovementSystem(this.collision);
  this.interactions = new InteractionSystem(this.world.interactables);
  this.placePlayer();
  this.renderer = new Renderer(container,this.settings);
  this.renderer.canvas.setAttribute('aria-label','3D-Spielwelt. Tippen zum Laufen, halten zum Steuern.');
  this.renderer.canvas.dataset.testid = 'world';
  this.scene.scene.add(this.model.root);
  this.hud = new HUD(container,{ menu:()=>this.toggleMenu(),action:()=>this.act(),jump:()=>this.startJump(),toggleStatus:()=>this.applySettings({...this.settings,statusCollapsed:!this.settings.statusCollapsed}) });
  this.menu = new Menu(container,this.settings,LEVEL_OPTIONS,{
   resume:()=>this.closeMenu(), reset:()=>this.reset(), settings:s=>this.applySettings(s), selectLevel:id=>this.selectLevel(id),
  });
  this.showLevelName();
  this.events.on('notice',message=>this.hud.notify(message));
  this.input = new InputManager(this.renderer.canvas,(x,y,out)=>this.project(x,y,out),{ action:()=>this.act(),jump:()=>this.startJump(),menu:()=>this.toggleMenu(),stop:()=>{this.movement.stop(this.player.state);this.world.hideTarget();},target:point=>this.world.showTarget(point) });
  this.loop = new GameLoop(dt=>this.update(dt));
  this.applySettings(this.settings);
  this.resizeObserver = new ResizeObserver(()=>this.resize()); this.resizeObserver.observe(container); this.resize();
  this.camera.snap(this.player.state.position);
  const options = {signal:this.abort.signal};
  document.addEventListener('visibilitychange',()=>{
   this.input.reset(); this.save();
   if (document.hidden) this.loop.stop(); else if (!this.contextLost) this.loop.start();
  },options);
  window.addEventListener('pagehide',()=>{this.input.reset();this.save();},options);
  this.renderer.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.contextLost=true;this.input.reset();this.loop.stop();this.events.emit('notice','Grafik pausiert – die Verbindung wird wiederhergestellt.');},options);
  this.renderer.canvas.addEventListener('webglcontextrestored',()=>{this.contextLost=false;this.renderer.applySettings(this.settings);if (!document.hidden) this.loop.start();},options);
  this.update(0); this.loop.start();
 }
 private resize():void { this.renderer.resize();this.camera.resize(this.container.clientWidth,this.container.clientHeight); }
 private project(x:number,y:number,out:Point2):boolean {
  const rect = this.renderer.canvas.getBoundingClientRect();
  this.ndc.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);
  this.camera.camera.updateMatrixWorld();this.raycaster.setFromCamera(this.ndc,this.camera.camera);
  if (!this.raycaster.ray.intersectPlane(this.ground,this.hit)) return false;
  const { bounds, radius } = this.collision;
  out.x=Math.max(bounds.minX+radius,Math.min(bounds.maxX-radius,this.hit.x));
  out.z=Math.max(bounds.minZ+radius,Math.min(bounds.maxZ-radius,this.hit.z));return true;
 }
 private update(dt:number):void {
  if (!this.menu.isOpen) {
   const state=this.player.state;
   if (this.movement.update(state,this.input.sample(),dt,this.jump.height)) this.input.clearTarget();
   if (this.movement.autoJumpTarget !== null) this.jump.jumpTo(this.movement.autoJumpTarget);
   this.jump.update(dt,this.collision.surfaceAt(state.position,this.jump.height));
   this.animator.update(dt,this.movement.speed); state.animation=this.animator.state;
   this.model.root.position.copy(state.position);this.model.root.position.y += this.jump.height;this.model.root.rotation.y=state.heading;
   this.world.update(dt);this.camera.update(state.position,dt);
  }
  this.hudTime+=dt;
  if (this.hudTime>=0.1 || dt===0) { this.hudTime=0;this.updateHud(); }
  this.saveTime+=dt;
  if (this.saveTime>=1) { this.saveTime=0;const p=this.player.state.position;if (p.x!==this.lastSavedX || p.z!==this.lastSavedZ) this.save(); }
  this.renderer.render(this.scene.scene,this.camera.camera);
 }
 private updateHud():void {
  const state=this.player.state,object=this.interactions.update(state.position),data=this.hudData;
  data.x=state.position.x;data.z=state.position.z;data.speed=this.movement.speed;data.animation=state.animation;data.interaction=object?.name??null;data.description=object?.description??null;
  this.hud.update(data);
 }
 private startJump():void {
  if (!this.menu.isOpen && !document.hidden && !this.contextLost) this.jump.jump();
 }
 private act():void {
  if (this.menu.isOpen || document.hidden || !this.animator.triggerAction()) return;
  const message=this.interactions.execute(this.player.state.position);
  if (message) this.events.emit('notice',message);
  this.updateHud();
 }
 private toggleMenu():void { if (this.menu.isOpen) this.closeMenu();else {this.input.setEnabled(false);this.jump.reset();this.model.root.position.y=this.player.state.position.y;this.menu.open();this.save();this.updateHud();} }
 private closeMenu():void {this.menu.close();this.input.setEnabled(true);}
 private applySettings(settings:GameSettings):void {
  this.settings={...settings};this.renderer.applySettings(settings);this.camera.setDistance(settings.cameraDistance);
  this.input.setSensitivity(settings.touchSensitivity);this.hud.applySettings(settings);this.menu.applySettings(settings);this.save();
 }
 private rememberPosition():void {
  const { x, z } = this.player.state.position;
  this.positions[this.level] = { x, z };
  this.lastSavedX=x; this.lastSavedZ=z;
 }
 private save():void {
  this.rememberPosition();
  this.storage.save({ version:2, settings:this.settings, level:this.level, positions:this.positions });
 }
 private placePlayer():void {
  const saved = this.positions[this.level];
  this.player.reset(saved && this.collision.isWalkable(saved) ? saved : LEVELS[this.level].spawn);
  this.model.root.position.copy(this.player.state.position);
  this.model.root.rotation.y=0;
 }
 private showLevelName():void {
  this.hud.setLevelName(LEVELS[this.level].name);
  this.menu.setLevel(this.level);
 }
 private enterLevel(id:LevelId):void {
  this.input.reset();
  this.jump.reset();
  this.animator.reset();
  if (this.level === id) this.world.reset();
  else {
   this.world.loadLevel(LEVELS[id]);
   this.level=id;
  }
  this.placePlayer();
  this.camera.snap(this.player.state.position);
  this.showLevelName();
  this.updateHud();
 }
 private selectLevel(id:LevelId):void {
  if (this.level !== id) {
   this.rememberPosition();
   this.enterLevel(id);
   this.save();
  }
  this.closeMenu();
 }
 private reset():void {
  this.positions={};
  this.enterLevel(DEFAULT_LEVEL);
  this.storage.clear();
  this.applySettings({...DEFAULT_SETTINGS});
  this.closeMenu();
  this.events.emit('notice','Ein neuer Anfang. Willkommen auf der Lichtung.');
 }
 /** Read-only snapshot for diagnostics, browser QA and future network adapters. */
 snapshot():{level:LevelId;x:number;z:number;jumpHeight:number;speed:number;animation:string;menuOpen:boolean;interaction:string|null;settings:GameSettings;chest:{open:boolean;lidAngle:number}} {
  const p=this.player.state;return {level:this.level,x:p.position.x,z:p.position.z,jumpHeight:this.jump.height,speed:this.movement.speed,animation:p.animation,menuOpen:this.menu.isOpen,interaction:this.interactions.current?.id??null,settings:{...this.settings},chest:{open:this.chest.isOpen,lidAngle:this.chest.lid.rotation.x}};
 }
 dispose():void {
  this.save();this.loop.stop();this.abort.abort();this.resizeObserver.disconnect();this.input.dispose();this.hud.dispose();this.menu.dispose();this.events.clear();
  this.animator.dispose();this.scene.scene.remove(this.model.root);this.model.dispose();this.world.dispose();this.scene.dispose();this.renderer.dispose();
 }
}

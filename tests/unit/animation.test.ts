import { describe,expect,it } from 'vitest';
import { loadCharacter } from '../helpers/loadCharacter';
import { CharacterAnimator } from '../../src/animation/CharacterAnimator';
describe('Charakteranimation',()=>{
 it('Chibi wechselt Idle/Walk anhand tatsächlicher Geschwindigkeit und kehrt nach Action zurück',async()=>{const model=await loadCharacter(),a=new CharacterAnimator(model);a.update(1/60,0);expect(a.state).toBe('Idle');for(let i=0;i<30;i++)a.update(1/60,4);expect(a.state).toBe('Walk');expect(model.leftLeg.rotation.x*model.rightLeg.rotation.x).toBeLessThan(0);expect(a.triggerAction()).toBe(true);expect(a.triggerAction()).toBe(false);for(let i=0;i<10;i++)a.update(1/60,4);expect(a.state).toBe('Action');for(let i=0;i<60;i++)a.update(1/60,4);expect(a.state).toBe('Walk');for(let i=0;i<60;i++)a.update(1/60,0);expect(a.state).toBe('Idle');a.reset();model.dispose();});
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, interact, jump, stepGame, windAt, treeDamage } from '../src/simulation';

const advance=(state: ReturnType<typeof createGame>, keys: string[], seconds: number) => { for(let i=0;i<seconds*20;i++) stepGame(state,new Set(keys),.05); };

test('driving, stopping and entering or leaving the vehicle', () => {
  const s=createGame(); advance(s,['w'],2); assert.ok(s.speed>0); assert.ok(s.z<100); assert.equal(interact(s),'moving');
  advance(s,['s'],2); assert.equal(s.speed,0); assert.equal(interact(s),'exit'); assert.equal(s.inVehicle,false);
  s.x+=100; assert.equal(interact(s),'far'); s.x=s.carX+12; s.z=s.carZ; assert.equal(interact(s),'enter'); assert.equal(s.inVehicle,true);
});

test('walking, running, crouching and jumping', () => {
  const walk=createGame(); interact(walk); const run={...walk}, crouch={...walk};
  advance(walk,['w'],1); advance(run,['w','shift'],1); advance(crouch,['w','control'],1);
  assert.ok(run.z<walk.z); assert.ok(walk.z<crouch.z); assert.equal(crouch.crouching,true);
  jump(walk); advance(walk,[],.2); assert.ok(walk.playerHeight>0); advance(walk,[],2); assert.equal(walk.playerHeight,0);
});

test('storm evolves, wind varies by location and exposure causes damage', () => {
  const s=createGame(), firstX=s.stormX, firstIntensity=s.intensity;
  advance(s,[],10); assert.notEqual(s.stormX,firstX); assert.notEqual(s.intensity,firstIntensity);
  assert.ok(windAt(10,0,0,0,1).force>windAt(1000,0,0,0,1).force);
  const car=createGame(); car.x=car.carX=-100; car.z=car.carZ=-680; advance(car,[],2); assert.ok(car.vehicleHealth<100); assert.ok(car.carHeight>0); assert.ok(car.carRoll>0);
  const person=createGame(); person.x=person.carX=-100; person.z=person.carZ=-680; interact(person); advance(person,[],2); assert.ok(person.health<100); assert.ok(person.playerHeight>0);
  assert.equal(treeDamage(0,.2,1),0); assert.ok(treeDamage(0,.9,1)>0); assert.equal(treeDamage(1,.9,1),1);
});

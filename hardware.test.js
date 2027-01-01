import test from 'node:test'
import assert from 'node:assert/strict'
import {allowedRequest,cpuTotals,cpuLoad} from './hardware.js'
import {readings} from './telemetry.js'

test('hardware data requires a local same-origin monitor request',()=>{
  const headers={host:'127.0.0.1:4173','x-apex-monitor':'1','sec-fetch-site':'same-origin'}
  const allow=(extra,method='GET')=>allowedRequest({headers:{...headers,...extra},method})
  assert.ok(allow({}))
  assert.ok(allow({host:'localhost:4173',origin:'http://localhost:4173'}))
  assert.ok(!allow({'x-apex-monitor':undefined}))
  assert.ok(!allow({host:'foreign.example:4173'}))
  assert.ok(!allow({origin:'null'}))
  assert.ok(!allow({origin:'https://foreign.example'}))
  assert.ok(!allow({'sec-fetch-site':'cross-site'}))
  assert.ok(!allow({},'OPTIONS'))
})
test('thermal zones are never presented as component sensors',()=>{
  const panel=Object.fromEntries(readings({zoneMax:44.05}))
  assert.equal(panel['Zone max'],'44 °C')
  assert.equal(panel['CPU temp'],'N/A')
  assert.equal(panel['GPU temp'],'N/A')
})
test('CPU utilization reflects elapsed busy time across logical cores',()=>{
  const core=(user,sys,idle)=>({times:{user,sys,idle,nice:0,irq:0}})
  const before=cpuTotals([core(50,30,20),core(20,0,80)])
  const after=cpuTotals([core(80,40,80),core(30,0,170)])
  assert.equal(cpuLoad(before,after),25)
  assert.equal(cpuLoad(before,before),null)
  assert.equal(cpuLoad(after,before),null)
})
test('hardware panel distinguishes missing sensors, shared memory and zero load',()=>{
  const values=Object.fromEntries(readings({cpu:0,gpu:63.6,coreMax:54,shared:2**31,dedicated:0,capacity:2**27,fan:0}))
  assert.equal(values['Hottest core'],'54 °C')
  assert.equal(values['GPU temp'],'N/A')
  assert.equal(values['GPU fan'],'0 RPM')
  assert.equal(values.Shared,'2.00 GiB')
  assert.equal(values.Dedicated,'0.00 / 0.13 GiB')
  assert.equal(values.CPU,'0%')
  assert.equal(values.GPU,'64%')
})

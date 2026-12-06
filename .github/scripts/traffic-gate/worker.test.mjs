import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

function request(country, {origin='https://pawconnectsocial.com', path='/', method='GET', headers={}}={}) {
  const req = new Request('https://gate.example'+path, {method,headers:{Origin:origin,...headers}});
  Object.defineProperty(req,'cf',{value:{country}});
  return req;
}
test('excluded and unknown regions never enable measurement',async()=>{
  for (const country of 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH GB XX T1'.split(' ').concat([undefined,'' ])) {
    const response = worker.fetch(request(country));
    assert.deepEqual(await response.json(),{collect:false},country);
  }
});
test('allowed requests return only a boolean, without cookies or cacheable location',async()=>{
  for (const country of ['SG','MY','US','AU','CA']) {
    const response = worker.fetch(request(country));
    assert.deepEqual(await response.json(),{collect:true});
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(response.headers.get('Set-Cookie'),null);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://pawconnectsocial.com');
  }
});
test('privacy signals and malformed cross-origin requests fail closed',async()=>{
  for (const options of [{headers:{'Sec-GPC':'1'}},{headers:{DNT:'1'}},{origin:'https://other.example'},{path:'/?country=SG'},{path:'/private'},{method:'POST'}]) {
    const response=worker.fetch(request('SG',options));
    assert.deepEqual(await response.json(),{collect:false});
  }
  const spoofed=request('GB',{headers:{'CF-IPCountry':'SG'}});
  assert.deepEqual(await worker.fetch(spoofed).json(),{collect:false});
});

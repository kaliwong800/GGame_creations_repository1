import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const binary = process.argv[2];
assert.ok(binary, 'Pass the compiled Blood executable path.');

const output = execFileSync(binary, [], { encoding: 'utf8' }).trim();
const match = output.match(/segments=(\d+)\s+indices=(\d+)\s+checksum=(\d+)\s+ns_per_run=(\d+)/);
assert.ok(match, `Unexpected Blood kernel output: ${output}`);

const segments = Number(match[1]);
const bloodCount = Number(match[2]);
const bloodChecksum = BigInt(match[3]);
const bloodNs = BigInt(match[4]);
const active = new Uint8Array(segments * segments);
active.fill(1);

const indices = new Uint32Array(segments * segments * 6);
const fillJavaScript = () => {
  let cursor = 0;
  for (let z = 0; z < segments; z += 1) {
    for (let x = 0; x < segments; x += 1) {
      if (active[z * segments + x] === 0) continue;
      const base = z * (segments + 1) + x;
      const lower = base + segments + 1;
      const right = base + 1;
      const lowerRight = lower + 1;
      indices[cursor++] = base;
      indices[cursor++] = lower;
      indices[cursor++] = right;
      indices[cursor++] = right;
      indices[cursor++] = lower;
      indices[cursor++] = lowerRight;
    }
  }
  return cursor;
};

for (let i = 0; i < 4; i += 1) fillJavaScript();
const t0 = process.hrtime.bigint();
let jsCount = 0;
for (let i = 0; i < 40; i += 1) jsCount = fillJavaScript();
const jsNs = (process.hrtime.bigint() - t0) / 40n;

let checksum = 0n;
for (let i = 0; i < jsCount; i += 1) {
  checksum = (checksum * 16777619n + BigInt(indices[i]) + BigInt(i)) % 4294967291n;
}

assert.equal(bloodCount, jsCount, 'Blood and JavaScript index counts differ.');
assert.equal(bloodChecksum, checksum, 'Blood and JavaScript index buffers differ.');
const speedup = Number(jsNs) / Number(bloodNs);
console.log(`BLOOD/JS PARITY PASS segments=${segments} indices=${jsCount} checksum=${checksum.toString()}`);
console.log(`KERNEL BENCHMARK Blood=${bloodNs}ns JavaScript=${jsNs}ns speedup=${speedup.toFixed(2)}x (isolated kernel only)`);

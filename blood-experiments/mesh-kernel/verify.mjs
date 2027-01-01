import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const binary = process.argv[2];
assert.ok(binary, 'Pass the compiled Blood executable path.');

const output = execFileSync(binary, [], { encoding: 'utf8' }).trim();
const match = output.match(/^BLOOD_MESH_KERNEL_PASS segments=(\d+) indices=(\d+) checksum=(\d+)$/);
assert.ok(match, `Unexpected Blood kernel output: ${output}`);

const segments = Number(match[1]);
const bloodCount = Number(match[2]);
const bloodChecksum = BigInt(match[3]);
const active = new Uint8Array(segments * segments);
active.fill(1);

const indices = [];
for (let z = 0; z < segments; z += 1) {
  for (let x = 0; x < segments; x += 1) {
    if (active[z * segments + x] === 0) continue;
    const base = z * (segments + 1) + x;
    const lower = base + segments + 1;
    const right = base + 1;
    const lowerRight = lower + 1;
    indices.push(base, lower, right, right, lower, lowerRight);
  }
}
let checksum = 0n;
for (let i = 0; i < indices.length; i += 1) {
  checksum = (checksum * 16777619n + BigInt(indices[i]) + BigInt(i)) % 4294967291n;
}
assert.equal(bloodCount, indices.length, 'Blood and JavaScript index counts differ.');
assert.equal(bloodChecksum, checksum, 'Blood and JavaScript index buffers differ.');
console.log(`BLOOD/JS PARITY PASS segments=${segments} indices=${indices.length} checksum=${checksum.toString()}`);

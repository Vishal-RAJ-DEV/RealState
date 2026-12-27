const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
require('ts-node').register({
  transpileOnly: true, compilerOptions: { module: 'CommonJS', moduleResolution: 'Node' },
});
const { registerSchema, loginSchema, profileSchema, canLinkGoogle } = require('../src/lib/account');
const { readPhoto } = require('../src/lib/read-photo');
const { maxPhotoBytes, photoError } = require('../src/lib/photo-policy');

const profile = { name: '  Demo Seller ', phone: '+91 99999 00000' };
const signup = { ...profile, email: ' Test@Example.com ', password: 'local signup only' };
test('new email is canonical, display name trimmed, password untouched', () => {
  const result = registerSchema.parse({ ...signup, password: ' password ' });
  assert.equal(result.name, 'Demo Seller');
  assert.equal(result.email, 'test@example.com');
  assert.equal(result.password, ' password ');
});
test('existing short credential can still reach the login handler', () => {
  assert.ok(loginSchema.safeParse({ ...signup, password: 'legacy' }).success);
  assert.ok(!registerSchema.safeParse({ ...signup, password: 'legacy' }).success);
});
test('registration checks encoded password length and whitespace', () => {
  assert.ok(registerSchema.safeParse({ ...signup, password: 'é'.repeat(36) }).success);
  for (const password of ['é'.repeat(37), ' '.repeat(12)]) {
    assert.ok(!registerSchema.safeParse({ ...signup, password }).success);
  }
});
test('profile permits only name and phone', () => {
  assert.equal(profileSchema.parse(profile).name, 'Demo Seller');
  for (const change of [{ name: ' ' }, { phone: 'unlisted' }, { email: signup.email },
    { id: 'other' }, { password: signup.password }, { role: 'seller' }]) {
    assert.ok(!profileSchema.safeParse({ ...profile, ...change }).success);
  }
});
test('only an unlinked legacy Google-only record can be associated by email', () => {
  assert.ok(canLinkGoogle(false, 0));
  assert.ok(!canLinkGoogle(true, 0));
  assert.ok(!canLinkGoogle(false, 1));
  assert.ok(!canLinkGoogle(true, 1));
});

function upload(...files) {
  const body = new FormData();
  for (const file of files) body.append('file', file);
  return readPhoto(new Request('http://localhost/api/upload', { method: 'POST', body }));
}
const sample = () => sharp({ create: { width: 12, height: 8, channels: 3, background: '#336699' } });
for (const format of ['jpeg', 'png', 'webp', 'gif', 'avif']) {
  test('decodes and re-encodes ' + format, async () => {
    const bytes = await sample().toFormat(format).toBuffer();
    const type = 'image/' + format;
    const result = await upload(new Blob([bytes], { type }));
    assert.ok(result.image?.startsWith('data:' + type + ';base64,'), result.error);
    const clean = Buffer.from(result.image.split(',')[1], 'base64');
    const info = await sharp(clean).metadata();
    assert.equal(info.width, 12);
    assert.equal(info.format, format === 'avif' ? 'heif' : format);
  });
}
test('empty, malformed, non-file and duplicate parts rejected', async () => {
  const part = new Blob([await sample().png().toBuffer()], { type: 'image/png' });
  for (const request of [upload(), upload('string'), upload(part, part),
    upload(new Blob([], { type: 'image/png' })),
    readPhoto(new Request('http://localhost/api/upload', { method: 'POST', body: 'no form' })),
    readPhoto(new Request('http://localhost/api/upload', { method: 'POST', body: 'bad',
      headers: { 'content-type': 'multipart/form-data; boundary=test' } }))]) {
    assert.ok((await request).error);
  }
});
test('wrong MIME and corrupt file rejected before hosting', async () => {
  const bytes = await sample().png().toBuffer();
  assert.ok((await upload(new Blob([bytes], { type: 'image/jpeg' }))).error);
  assert.ok((await upload(new Blob([bytes.subarray(0, 33)], { type: 'image/png' }))).error);
});
test('file size and total request size are bounded', async () => {
  assert.ok(!photoError({ type: 'image/png', size: maxPhotoBytes }));
  assert.ok(photoError({ type: 'image/png', size: maxPhotoBytes + 1 }));
  assert.ok((await upload(new Blob([new Uint8Array(maxPhotoBytes + 65536)], { type: 'image/jpeg' }))).error);
});

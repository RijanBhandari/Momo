const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { encryptField, decryptField } = require('../utils/crypto');

const key = crypto.randomBytes(32);

test('round trip returns the original text', () => {
    const text = 'Today I walked to Sanepa and thought about the week.';
    assert.equal(decryptField(encryptField(text, key), key), text);
});

test('round trip works for Nepali text and emoji', () => {
    const text = 'आज मौसम राम्रो थियो 🙂 और थोड़ा हिंदी भी';
    assert.equal(decryptField(encryptField(text, key), key), text);
});

test('round trip works for an empty string', () => {
    assert.equal(decryptField(encryptField('', key), key), '');
});

test('round trip works for a very long entry', () => {
    const text = 'a'.repeat(200_000);
    assert.equal(decryptField(encryptField(text, key), key), text);
});

test('null and undefined pass through without throwing', () => {
    assert.equal(encryptField(undefined, key), undefined);
    assert.equal(encryptField(null, key), undefined);
    assert.equal(decryptField(undefined, key), undefined);
});

test('ciphertext does not contain the plaintext', () => {
    const text = 'my private secret';
    const enc = encryptField(text, key);
    assert.ok(!enc.ciphertext.includes(Buffer.from(text).toString('hex')));
    assert.ok(!JSON.stringify(enc).includes(text));
});

test('encrypting the same text twice gives a different iv and ciphertext', () => {
    const a = encryptField('same text', key);
    const b = encryptField('same text', key);
    assert.notEqual(a.iv, b.iv);
    assert.notEqual(a.ciphertext, b.ciphertext);
});

test('wrong key cannot decrypt', () => {
    const enc = encryptField('secret', key);
    assert.throws(() => decryptField(enc, crypto.randomBytes(32)));
});

function flip(hex) {
    return (hex[0] === 'a' ? 'b' : 'a') + hex.slice(1);
}

test('tampered ciphertext is rejected', () => {
    const enc = encryptField('secret entry', key);
    assert.throws(() => decryptField({ ...enc, ciphertext: flip(enc.ciphertext) }, key));
});

test('tampered auth tag is rejected', () => {
    const enc = encryptField('secret entry', key);
    assert.throws(() => decryptField({ ...enc, authTag: flip(enc.authTag) }, key));
});

test('tampered iv is rejected', () => {
    const enc = encryptField('secret entry', key);
    assert.throws(() => decryptField({ ...enc, iv: flip(enc.iv) }, key));
});

test('truncated auth tag is rejected', () => {
    const enc = encryptField('secret entry', key);
    assert.throws(() => decryptField({ ...enc, authTag: enc.authTag.slice(0, 8) }, key));
});
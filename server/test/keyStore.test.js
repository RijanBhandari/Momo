const {test} = require('node:test');
const assert = require('node:assert/strict')
const keyStore = require('../utils/keyStore');

test('stores and returns a key', () => {
    const key = Buffer.alloc(32, 7);
    keyStore.set('s1', key);
    assert.deepEqual(keyStore.get('s1'), key);
})

test('unknown sesssion returns null', () => {
    assert.equal(keyStore.get('does-not-exist'), null);
});

test('detele removes the key', () => {
    keyStore.set('s2', Buffer.alloc(32,1));
    keyStore.delete('s2');
    assert.equal(keyStore.get('s2'), null);
});

test('expired session returns null and does not throw', () => {
    keyStore.set('s3', Buffer.alloc(32,2));
    const realNow = Date.now;
    Date.now = () => realNow() + 61 * 60 * 1000; // Jump past 1 hour TTL
    try {
        assert.equal(keyStore.get('s3'), null);
    } finally {
        Date.now = realNow;
    }
    assert.equal(keyStore.get('s3'), null);
});
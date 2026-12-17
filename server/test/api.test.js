const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const h = require('./helpers');

const { request, app, User, Entry, bearer } = h;

describe('API', () => {
    before(h.connect);
    after(h.disconnect);
    beforeEach(h.reset);

    describe('auth', () => {
        test('registration-status reflects ALLOW_REGISTRATION', async () => {
            let res = await request(app).get('/api/auth/registration-status');
            assert.equal(res.body.enabled, true);
            process.env.ALLOW_REGISTRATION = 'false';
            try {
                res = await request(app).get('/api/auth/registration-status');
                assert.equal(res.body.enabled, false);
            } finally {
                process.env.ALLOW_REGISTRATION = 'true';
            }
        });

        test('register is rejected when registration is disabled', async () => {
            process.env.ALLOW_REGISTRATION = 'false';
            try {
                const res = await request(app)
                    .post('/api/auth/register')
                    .send({ username: 'bob', password: 'password123' });
                assert.equal(res.status, 403);
                assert.equal(await User.countDocuments(), 0);
            } finally {
                process.env.ALLOW_REGISTRATION = 'true';
            }
        });

        test('register validates input', async () => {
            await request(app).post('/api/auth/register').send({ username: 'bob' }).expect(400);
            await request(app).post('/api/auth/register').send({ password: 'password123' }).expect(400);
            await request(app).post('/api/auth/register').send({ username: 'bob', password: '123' }).expect(400);
        });

        test('register stores a bcrypt hash and a salt, never the password', async () => {
            await request(app).post('/api/auth/register').send({ username: 'alice', password: 'password123' }).expect(201);
            const user = await User.findOne({ username: 'alice' }).lean();
            assert.notEqual(user.passwordHash, 'password123');
            assert.match(user.passwordHash, /^\$2[aby]\$/);
            assert.equal(user.encryptionSalt.length, 32);
        });

        test('duplicate username is rejected', async () => {
            await h.registerAndLogin('alice');
            await request(app).post('/api/auth/register').send({ username: 'alice', password: 'another-pass-1' }).expect(400);
        });

        test('login fails with the same message for wrong password and unknown user', async () => {
            await h.registerAndLogin('alice');
            const wrong = await request(app).post('/api/auth/login').send({ username: 'alice', password: 'nope-nope' });
            const unknown = await request(app).post('/api/auth/login').send({ username: 'ghost', password: 'nope-nope' });
            assert.equal(wrong.status, 401);
            assert.equal(unknown.status, 401);
            assert.equal(wrong.body.error, unknown.body.error);
        });

        test('login returns a token that opens a protected route', async () => {
            const { token } = await h.registerAndLogin('alice');
            const res = await request(app).get('/api/auth/me').set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.hasEncryptionKey, true);
        });

        test('protected routes reject missing, garbage and wrongly signed tokens', async () => {
            await request(app).get('/api/auth/me').expect(401);
            await request(app).get('/api/entries').expect(401);
            await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);
            const forged = jwt.sign({ userId: 'x', sessionId: 'y' }, 'some-other-secret');
            await request(app).get('/api/auth/me').set('Authorization', bearer(forged)).expect(401);
        });

        test('logout invalidates the session', async () => {
            const { token } = await h.registerAndLogin('alice');
            await request(app).post('/api/auth/logout').set('Authorization', bearer(token)).expect(200);
            await request(app).get('/api/auth/me').set('Authorization', bearer(token)).expect(401);
        });
    });

    describe('entries', () => {
        test('body is required and must be a string', async () => {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, { title: 'no body' }).expect(400);
            await h.postEntry(token, { body: 123 }).expect(400);
        });

        test('entry text is never stored as plaintext', async () => {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, {
                title: 'Secret title xyz',
                excerpt: 'Secret excerpt xyz',
                body: 'Secret body xyz',
            }).expect(201);

            const stored = await Entry.findOne().lean();
            for (const field of ['title', 'excerpt', 'body']) {
                assert.ok(stored[field].ciphertext);
                assert.ok(stored[field].iv);
                assert.ok(stored[field].authTag);
            }
            const raw = JSON.stringify(await Entry.collection.find({}).toArray());
            for (const secret of ['Secret title xyz', 'Secret excerpt xyz', 'Secret body xyz']) {
                assert.ok(!raw.includes(secret), `found plaintext: ${secret}`);
            }
        });

        test('create then read back, including Nepali text and emoji', async () => {
            const { token } = await h.registerAndLogin();
            const text = 'आज मौसम राम्रो थियो 🙂';
            const created = await h.postEntry(token, { title: 'दिन', body: text }).expect(201);
            const res = await request(app)
                .get(`/api/entries/${created.body.entryId}`)
                .set('Authorization', bearer(token))
                .expect(200);
            assert.equal(res.body.body, text);
            assert.equal(res.body.title, 'दिन');
        });

        test('list returns decrypted title and excerpt but not the body', async () => {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, { title: 'T', excerpt: 'E', body: 'long body' }).expect(201);
            const res = await request(app).get('/api/entries').set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.length, 1);
            assert.equal(res.body[0].title, 'T');
            assert.equal(res.body[0].excerpt, 'E');
            assert.equal(res.body[0].body, undefined);
        });

        test('update changes the body', async () => {
            const { token } = await h.registerAndLogin();
            const created = await h.postEntry(token, { body: 'first' }).expect(201);
            const id = created.body.entryId;
            await request(app).put(`/api/entries/${id}`).set('Authorization', bearer(token)).send({ body: 'second' }).expect(200);
            const res = await request(app).get(`/api/entries/${id}`).set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.body, 'second');
        });

        test('an entry can be saved with an empty body, then cleared again', async () => {
            const { token } = await h.registerAndLogin();
            const created = await h.postEntry(token, { body: '' }).expect(201);
            const id = created.body.entryId;
            await request(app).put(`/api/entries/${id}`).set('Authorization', bearer(token)).send({ body: 'some text' }).expect(200);
            await request(app).put(`/api/entries/${id}`).set('Authorization', bearer(token)).send({ body: '' }).expect(200);
            const res = await request(app).get(`/api/entries/${id}`).set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.body, '');
        });

        test('delete removes the entry', async () => {
            const { token } = await h.registerAndLogin();
            const created = await h.postEntry(token, { body: 'bye' }).expect(201);
            const id = created.body.entryId;
            await request(app).delete(`/api/entries/${id}`).set('Authorization', bearer(token)).expect(200);
            await request(app).get(`/api/entries/${id}`).set('Authorization', bearer(token)).expect(404);
        });

        test('entries are still readable after logging out and back in', async () => {
            const { token, username } = await h.registerAndLogin();
            const created = await h.postEntry(token, { body: 'keep me' }).expect(201);
            await request(app).post('/api/auth/logout').set('Authorization', bearer(token)).expect(200);
            const newToken = await h.login(username);
            const res = await request(app)
                .get(`/api/entries/${created.body.entryId}`)
                .set('Authorization', bearer(newToken))
                .expect(200);
            assert.equal(res.body.body, 'keep me');
        });

        test("one user cannot read, change or delete another user's entry", async () => {
            const alice = await h.registerAndLogin('alice');
            const bob = await h.registerAndLogin('bob');
            const created = await h.postEntry(alice.token, { body: 'alice private' }).expect(201);
            const id = created.body.entryId;

            await request(app).get(`/api/entries/${id}`).set('Authorization', bearer(bob.token)).expect(403);
            await request(app).put(`/api/entries/${id}`).set('Authorization', bearer(bob.token)).send({ body: 'hacked' }).expect(403);
            await request(app).delete(`/api/entries/${id}`).set('Authorization', bearer(bob.token)).expect(403);

            const list = await request(app).get('/api/entries').set('Authorization', bearer(bob.token)).expect(200);
            assert.deepEqual(list.body, []);
            const search = await request(app).get('/api/entries/search?q=alice').set('Authorization', bearer(bob.token)).expect(200);
            assert.deepEqual(search.body.matches, []);

            const res = await request(app).get(`/api/entries/${id}`).set('Authorization', bearer(alice.token)).expect(200);
            assert.equal(res.body.body, 'alice private');
        });
    });

    describe('entry dates and ranges', () => {
        async function seed() {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, { body: 'january', date: '2026-01-15T10:00:00.000Z' }).expect(201);
            await h.postEntry(token, { body: 'february', date: '2026-02-10T10:00:00.000Z' }).expect(201);
            return token;
        }

        test('dates lists every entry date', async () => {
            const token = await seed();
            const res = await request(app).get('/api/entries/dates').set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.length, 2);
        });

        test('range by start and end', async () => {
            const token = await seed();
            const res = await request(app)
                .get('/api/entries/range?start=2026-01-01&end=2026-01-31')
                .set('Authorization', bearer(token))
                .expect(200);
            assert.equal(res.body.length, 1);
            assert.equal(res.body[0].body, 'january');
        });

        test('range by explicit date', async () => {
            const token = await seed();
            const res = await request(app)
                .get('/api/entries/range?dates=2026-02-10')
                .set('Authorization', bearer(token))
                .expect(200);
            assert.equal(res.body.length, 1);
            assert.equal(res.body[0].body, 'february');
        });

        test('range rejects bad input', async () => {
            const token = await seed();
            const get = (q) => request(app).get(`/api/entries/range${q}`).set('Authorization', bearer(token));
            await get('').expect(400);
            await get('?start=2026-01-01').expect(400);
            await get('?start=2026-03-01&end=2026-01-01').expect(400);
            await get('?start=not-a-date&end=2026-01-01').expect(400);
        });
    });

    describe('search', () => {
        test('finds text case-insensitively and reports the field', async () => {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, { title: 'Trip', body: 'Hello World from Pokhara' }).expect(201);
            const res = await request(app).get('/api/entries/search?q=hello%20world').set('Authorization', bearer(token)).expect(200);
            assert.equal(res.body.matches.length, 1);
            assert.equal(res.body.matches[0].field, 'body');
        });

        test('special regex characters are treated as plain text', async () => {
            const { token } = await h.registerAndLogin();
            await h.postEntry(token, { body: 'price is 5.5 (approx)' }).expect(201);
            const search = (q) => request(app).get(`/api/entries/search?q=${encodeURIComponent(q)}`).set('Authorization', bearer(token));

            const paren = await search('(approx)').expect(200);
            assert.equal(paren.body.matches.length, 1);
            const wildcard = await search('.*').expect(200);
            assert.equal(wildcard.body.matches.length, 0);
        });

        test('empty query returns no matches', async () => {
            const { token } = await h.registerAndLogin();
            const res = await request(app).get('/api/entries/search?q=').set('Authorization', bearer(token)).expect(200);
            assert.deepEqual(res.body, { matches: [], truncated: false });
        });
    });
});
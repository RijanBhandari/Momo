// Point everything at a throwaway test database before the app loads
const TEST_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/momo_test';
const match = TEST_URI.match(/\/([^/?]+)(?:\?|$)/);
const dbName = match ? match[1] : '';

// Test deletes all users and entries, to never it against the real db
if (!/test/i.test(dbName)) {
    throw new Error(`Refusing to run: database name "${dbName}" must contain "test".`);
}

process.env.MONGO_URI = TEST_URI;
process.env.JWT_SECRET = 'IIcVZTnDbJAiWkBC5G3yPa5HyysuAn8Sgo3eej9Xc96'
process.env.ALLOW_REGISTRATION = 'true';

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Entry = require('../models/Entry');

const PASSWORD = 'correct-password';
const bearer = (token) => `Bearer ${token}`;

async function connect() {
    await mongoose.connect(TEST_URI, {serverSelectionTimeoutMS: 5000 });
}

async function disconnect() {
    await mongoose.disconnect();
}

async function reset() {
    await Promise.all([User.deleteMany({}), Entry.deleteMany({})]);
}


async function login(username, password = PASSWORD) {
    const res = await request(app).post('/api/auth/login').send({ username, password }).expect(200);
    return res.body.token;
}

async function registerAndLogin(username='ram', password=PASSWORD) {
    await request(app).post('/api/auth/register').send({ username, password }).expect(201);
    const token = await login(username, password);
    return {username, password, token };
}

function postEntry(token, payload) {
    return request(app).post('/api/entries').set('Authorization', bearer(token)).send(payload);
}

module.exports = {
    request, app, User, Entry, PASSWORD, bearer, connect, disconnect, reset, login, registerAndLogin, postEntry,
};


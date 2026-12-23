// Tests of the server without facebook or google. They need a mongodb used only for the tests:
// MONGODB_URL=mongodb://127.0.0.1:27099/jarvis_test npm test
const assert = require('assert')
const { describe, it, before, after } = require('node:test')

if (!/test/.test(process.env.MONGODB_URL || '')) throw new Error('Set MONGODB_URL to a test database')
Object.assign(process.env, {
    SESSION_SECRET: 'only for the tests', FACEBOOK_CLIENT_ID: 'x', FACEBOOK_CLIENT_SECRET: 'x',
    FACEBOOK_CALLBACK_URL: 'http://localhost/auth/facebook/callback',
    GOOGLE_PROJECT_ID: 'project', GOOGLE_KEY_FILE: '/none.json', SMART_CALLS_PER_HOUR: '8'
})

const { GoogleAuth } = require('google-auth-library')
GoogleAuth.prototype.getRequestHeaders = async function () { return new Headers({ authorization: 'Bearer fake' }) }

// Fake google, everything else goes to the server under test
const realFetch = global.fetch
let google = {}
let asked = []
global.fetch = async function (url, options) {
    if (!String(url).includes('googleapis.com')) return realFetch(url, options)
    asked.push({ url: String(url), body: options.body && JSON.parse(options.body) })
    return new Response(JSON.stringify(google.body), { status: google.status || 200 })
}

const mongoose = require('../config/db')
const app = require('../app')
const passport = require('passport')

let base, server
const jars = {}

// Logs in with the real callback of authFacebook.js, only the answer of facebook is fake
async function login(id, emails) {
    const strategy = passport._strategies.facebook
    strategy.authenticate = function () {
        const self = this
        strategy._verify('token', 'refresh', { id: id, name: { givenName: 'A', familyName: id }, emails: emails },
            function (err, user) { err ? self.error(err) : self.success(user) })
    }
    const answer = await realFetch(base + '/auth/facebook/callback', { redirect: 'manual' })
    assert.strictEqual(answer.headers.get('location'), '/authenticated')
    jars[id] = answer.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
}

function call(who, method, path, body) {
    const headers = { 'Content-Type': 'application/json' }
    if (who) headers.cookie = jars[who]
    return realFetch(base + path, { method: method, headers: headers, body: body && JSON.stringify(body), redirect: 'manual' })
}

describe('Jarvis', function () {
    before(async function () {
        await mongoose.connection.asPromise()
        await mongoose.connection.dropDatabase()
        server = app.listen(0, '127.0.0.1')
        await new Promise(r => server.once('listening', r))
        base = 'http://127.0.0.1:' + server.address().port
        await login('alice', undefined)
        await login('bob', [{ value: 'bob@example.com' }])
    })
    after(async function () {
        await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
        server.close()
    })

    it('refuses everybody without a login', async function () {
        for (const [m, p] of [['GET', '/api/db'], ['GET', '/api/db/x'], ['POST', '/api/saving'], ['PUT', '/api/db/1'],
            ['DELETE', '/api/db/1'], ['POST', '/smart/translate'], ['POST', '/smart/translate/again'],
            ['POST', '/smart/chatbot'], ['POST', '/smart/geocoding']])
            assert.strictEqual((await call(null, m, p, m === 'GET' ? undefined : { message: 'a' })).status, 401, p)
        assert.strictEqual((await call(null, 'GET', '/authenticated')).headers.get('location'), '/')
        assert.strictEqual(asked.length, 0)
    })

    it('does not save the facebook token', async function () {
        const users = await mongoose.connection.collection('users').find().toArray()
        assert.strictEqual(users.length, 2)
        assert.ok(users.every(u => u.facebook.token === undefined))
    })

    it('keeps one conversation per user', async function () {
        const saved = await (await call('alice', 'POST', '/api/saving', { name: 'traveller', message: 'hello' })).json()
        assert.strictEqual((await (await call('alice', 'GET', '/api/db')).json()).length, 1)
        assert.deepStrictEqual(await (await call('bob', 'GET', '/api/db')).json(), [])
        assert.strictEqual((await (await call('alice', 'GET', '/api/db/traveller')).json()).found.length, 1)
        assert.strictEqual((await (await call('bob', 'GET', '/api/db/traveller')).json()).found, false)
        assert.strictEqual((await call('bob', 'PUT', '/api/db/' + saved._id, { message: 'x' })).status, 404)
        assert.strictEqual((await call('bob', 'DELETE', '/api/db/' + saved._id)).status, 404)
        assert.strictEqual((await call('alice', 'PUT', '/api/db/' + saved._id, { message: 'changed', user: 'bob' })).status, 200)
        const mine = await (await call('alice', 'GET', '/api/db')).json()
        assert.strictEqual(mine[0].message, 'changed')
        assert.strictEqual((await call('alice', 'DELETE', '/api/db/' + saved._id)).status, 200)
        assert.strictEqual((await call('alice', 'DELETE', '/api/db/wrong')).status, 404)
        assert.strictEqual((await call('alice', 'POST', '/api/saving', { name: { $ne: 1 }, message: 'a' })).status, 400)
    })

    it('translates, finds the city and keeps the shape of api.ai', async function () {
        google = { body: { data: { translations: [{ translatedText: "<b>it's</b>" }] } } }
        let answer = await call('alice', 'POST', '/smart/translate', { message: 'x' })
        assert.match(answer.headers.get('content-type'), /^text\/plain/)
        assert.strictEqual(await answer.text(), "<b>it's</b>")
        google = { body: { status: 'OK', results: [{ geometry: { location: { lat: 1, lng: 2 } } }] } }
        assert.deepStrictEqual(await (await call('alice', 'POST', '/smart/geocoding', { city: 'Boston' })).json(), { lat: 1, lng: 2 })
        google = { body: { status: 'ZERO_RESULTS', results: [] } }
        assert.strictEqual((await call('alice', 'POST', '/smart/geocoding', { city: 'zz' })).status, 404)
        google = { body: { queryResult: { fulfillmentText: 'Bars', parameters: { 'geo-city': ['Boston'], TypeOfPlaces: 'bar' } } } }
        assert.deepStrictEqual(await (await call('alice', 'POST', '/smart/chatbot', { message: 'bars in Boston' })).json(),
            { result: { parameters: { 'geo-city': ['Boston'], TypeOfPlaces: 'bar' }, fulfillment: { speech: 'Bars' } } })
        assert.match(asked.at(-1).url, /\/v2\/projects\/project\/agent\/sessions\/[0-9a-f]{24}:detectIntent$/)
        google = { status: 403, body: { error: 'x' } }
        assert.strictEqual((await call('alice', 'POST', '/smart/chatbot', { message: 'a' })).status, 502)
    })

    it('stops the paid calls of one user after the limit, not those of the others', async function () {
        google = { body: { data: { translations: [{ translatedText: 'a' }] } } }
        let last
        for (let i = 0; i < 9; i++) last = await call('alice', 'POST', '/smart/translate', { message: 'x' })
        assert.strictEqual(last.status, 429)
        assert.strictEqual((await call('bob', 'POST', '/smart/translate', { message: 'x' })).status, 200)
    })

    it('hashes a new password with sha512 and still reads the old hash', function () {
        const User = require('../models/UserWithCrypto')
        const user = new User({ username: 'a', name: 'a' })
        user.setPassword('correct horse')
        assert.ok(user.checkPassword('correct horse'))
        assert.ok(!user.checkPassword('wrong'))
        assert.ok(!user.hasOldHash())
        const old = new User({ username: 'b', name: 'b', passwordSalt: 'aa',
            passwordHash: require('crypto').pbkdf2Sync('old one', 'aa', 1000, 64, 'sha1').toString('hex') })
        assert.ok(old.checkPassword('old one') && old.hasOldHash())
        assert.ok(!new User({ username: 'c', name: 'c' }).checkPassword('undefined'))
    })

    it('builds the twitter login, not mounted, without its old package', function () {
        require('../routes/authTwitter')
        assert.ok(passport._strategies.twitter)
    })
})

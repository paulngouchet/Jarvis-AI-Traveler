/*
 For this version we'll add a register method to add a user to the database using proper
 password encryption. It also demonstrates how to add and use a method on a schema.
 Reference: https://www.sitepoint.com/user-authentication-mean-stack
 */
const mongoose = require('../config/db')
const crypto = require('crypto')
//const findOrCreate = require('mongoose-findorcreate')

const Schema = mongoose.Schema

const user = new Schema({
    username    : {
        type    : String,
        required: true,
        unique  : true
    },
    passwordHash: String,
    passwordSalt: String,
    passwordIterations: Number,

    name: {
        type    : String,
        required: true
    },
    twitterID: String
})

//Set up the findOrCreate plugin
//user.plugin(findOrCreate)

/*
 Add a method to the schema that takes a plaintext password and stores the hashed
 value, along with the salt, in the database
 */

// Number of turns of pbkdf2 with sha512, as advised by OWASP
const ITERATIONS = 210000

function makeHash(password, salt, iterations, digest) {
    return crypto.pbkdf2Sync(password, salt, iterations, 64, digest)
}

user.methods.setPassword = function (password) {
    this.passwordSalt = crypto.randomBytes(16).toString('hex')
    this.passwordIterations = ITERATIONS
    this.passwordHash = makeHash(password, this.passwordSalt, ITERATIONS, 'sha512').toString('hex')
}

user.methods.checkPassword = function (password) {
    // No password for the accounts made with twitter
    if (typeof password !== 'string' || !this.passwordHash || !this.passwordSalt) return false
    // Accounts without passwordIterations have the first format, they still work
    let testHash = this.passwordIterations
        ? makeHash(password, this.passwordSalt, this.passwordIterations, 'sha512')
        : makeHash(password, this.passwordSalt, 1000, 'sha1')
    const saved = Buffer.from(this.passwordHash, 'hex')
    return saved.length === testHash.length && crypto.timingSafeEqual(saved, testHash)
}

// True when the password must be hashed again at the next login
user.methods.hasOldHash = function () {
    return this.passwordIterations !== ITERATIONS
}
//The mongo collection will be users in the cs591 database...Mongoose adds an 's'
//to the end of the model name automatically unless the collection ends in a digit
//
const User = mongoose.model('tweets', user)

module.exports = User

//Get a router instance
const express = require('express')
const router = express.Router()

//Grab configs for Twitter
const twitterConfig = require('../config/twitter')

//Connect to user database
//No reason not to use the crypto version of the user model (because crypto)
const User = require('../models/UserWithCrypto')


const passport = require('passport')
// passport-twitter is abandoned, this is the oauth 1 strategy under it
const OAuth1Strategy = require('passport-oauth1')

//Set up an options doc for the strategy.
//
const passportOptions = {
    consumerKey: twitterConfig.CONSUMER_KEY,
    consumerSecret: twitterConfig.CONSUMER_SECRET,
    callbackURL: twitterConfig.CALLBACK_URL,
    requestTokenURL: twitterConfig.REQ_TOKEN_URL || 'https://api.twitter.com/oauth/request_token',
    accessTokenURL: twitterConfig.ACCESS_TOKEN_URL || 'https://api.twitter.com/oauth/access_token',
    userAuthorizationURL: twitterConfig.AUTHORIZE_URL || 'https://api.twitter.com/oauth/authenticate',
    signatureMethod: 'HMAC-SHA1'
}

/*
 Once authenticated, Twitter will pass back oauth tokens and the user's Twitter profile,
 which we will use as a key in the database. Passport uses the Twitter IDfrom the
 profile in its serialize/deserialize methods
 */

const twitter = new OAuth1Strategy(passportOptions,
    function (token, tokenSecret, profile, done) {
        User.findOneAndUpdate({twitterID: profile.id},
            {
                twitterID: profile.id,
                name: profile.displayName,
                username: profile.username
            },
            {upsert: true})
            .then(function () { done(null, profile) })
            .catch(done)
    })
twitter.name = 'twitter'

// Asks twitter who logged in
twitter.userProfile = function (token, tokenSecret, params, done) {
    const url = 'https://api.twitter.com/1.1/account/verify_credentials.json'
    this._oauth.get(url, token, tokenSecret, function (err, body) {
        if (err) return done(new Error('twitter did not give the profile'))
        let user
        try { user = JSON.parse(body) } catch (e) { return done(e) }
        done(null, {provider: 'twitter', id: user.id_str, username: user.screen_name, displayName: user.name})
    })
}
passport.use(twitter)

passport.serializeUser(function (user, done) {
    done(null, user.id)
})

passport.deserializeUser(function (id, done) {
    User.findOne({twitterID: id})
        .then(function (user) { done(null, user || false) })
        .catch(done)
})


router.get('/success', function (req, res, next) {
    res.redirect('/')
})

router.get('/logout', function (req, res, next) {
    // Only the session ends, it was deleting the account
    req.logOut(function (err) {
        if (err) return next(err)
        res.clearCookie('authStatus')
        res.redirect('/')
    })
})

//OAuth Step 1
router.get('/twitter',
    passport.authenticate('twitter'))

//OAuth Step 2
router.get('/callback',
    passport.authenticate('twitter',
        {failureRedirect: '/login',}),
    function (req, res) {
        res.cookie('authStatus', 'true')
        res.redirect('/')
    })

module.exports = router

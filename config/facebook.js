/**
 * Created by paulngouchet on 6/25/17.
 */

// Config file for facebook logging
const facebook = {
    clientID: process.env.FACEBOOK_CLIENT_ID,
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    callbackURL: process.env.FACEBOOK_CALLBACK_URL,
    profileFields: ['id', 'email', 'name'] // without name it was saving undefined undefined

}


module.exports = facebook

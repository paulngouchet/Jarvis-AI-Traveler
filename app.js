/*
Updating the app to use Twitter OAUTH 1.0a authentication. Nothing to change here but one
mount point; everything will be done in authTwitter, which is mounted on /auth
 */
const express = require('express')
const path = require('path')
const favicon = require('serve-favicon')
const logger = require('morgan')
const cookieParser = require('cookie-parser')
const bodyParser = require('body-parser')
const session = require('express-session')
const passport = require('passport')
//flash is used with passport to pop up messages
const flash = require('connect-flash')
//and flash requires session. We'll also want passport-session.
//var routes = require('./routes/index');
const api = require('./routes/api')
const artificial = require('./routes/coreAPI')
const authorized = require('./routes/authCheck')
const { rateLimit } = require('express-rate-limit')
const authFacebook = require('./routes/authFacebook')
const app = express()

// Number of proxies in front of the server (nginx, heroku). Needed for the https cookie and the address of the visitor
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY))

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');
// uncomment after placing your favicon in /public
//app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')));
app.use(logger('dev'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());
//Pass anything other than mounted routes to Angular
app.use(express.static(path.join(__dirname, 'public')));
// The secret signs the session cookies
if (!process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET before starting, see .env.example')
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    // auto: the cookie only travels on https when the login was made on https
    cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto' }
}));
app.use(passport.initialize());
app.use(passport.session());
app.get('/authenticated', function(req, res){
    if (!req.isAuthenticated()) return res.redirect('/')
    res.sendFile('public/home.html', { root: __dirname })
})
// The google maps key comes from the environment, home.html loads this address.
// The browser still sees it, so it must be limited to the site in the google console
app.get('/maps.js', function(req, res){
    res.redirect('https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(process.env.GOOGLE_MAPS_KEY || '') + '&libraries=places')
})
//Back end APIis sered on the /api route
// Only for the users logged in with facebook
app.use('/api', authorized, api);
app.use('/auth', authFacebook)
// These calls are paid (google), so there is also a limit per user.
// One message costs 3 calls plus one per message of the conversation
const paidCalls = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: Number(process.env.SMART_CALLS_PER_HOUR) || 1000,
    keyGenerator: function (req) { return String(req.user.id) },
    standardHeaders: true,
    legacyHeaders: false,
    message: {message: 'Too many messages, try again later'}
})
app.use('/smart', authorized, paidCalls, artificial)
// catch 404 and forward to error handler
app.use(function(req, res, next) {
  const err = new Error('Not Found')
    err.status = 404;
  next(err);
});
// error handlers
// development error handler
// will print stacktrace
// The details of an error are shown only when asked, for development
if (process.env.NODE_ENV === 'development') {
  app.use(function(err, req, res, next) {
    res.status(err.status || 500);
    res.render('error', {
      message: err.message,
      error: err
    });
  });
}
// production error handler
// no stacktraces leaked to user
app.use(function(err, req, res, next) {
  res.status(err.status || 500);
  res.render('error', {
    message: err.message,
    error: {}
  });
});

module.exports = app;

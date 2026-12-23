# Jarvis AI Traveler
Web application built using MEAN stack. MongoDB ExpressJS AngularJS NodeJs. This web app has a chatbot and Google Maps embedded into it, which role is to answer any questions a traveler might have when he goes to another country or city. As an example the traveler might ask Jarvis what are some good restaurants in boston and the AI assistant will display the restaurants on a Google Map.

You can write in English, French or Chinese. The chatbot was built using api.ai, which is now Dialogflow.

## What is in the folder
| Path | What |
|---|---|
| `app.js`, `bin/www` | the server |
| `routes/api.js` | the conversation, saved in MongoDB |
| `routes/coreAPI.js` | position of a city, translation, chatbot |
| `routes/authFacebook.js` | login |
| `public/` | the pages, the code of the chat is in `javascripts/controllers.js` |
| `docs/` | report of the project |
| `test/` | tests with fake Google services |

## Install and run
Node.js 22.12 or newer, and MongoDB.
```
npm install
cp .env.example .env
node --env-file=.env bin/www
```
Then http://localhost:3000. Fill `.env` first:

| Variable | For | Needed |
|---|---|---|
| `SESSION_SECRET` | signs the session, any long random text | yes |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_CALLBACK_URL` | login with Facebook | yes |
| `GOOGLE_PROJECT_ID`, `GOOGLE_KEY_FILE` | translation and Dialogflow, the second one is the path of the key file of a service account | yes |
| `GOOGLE_GEOCODING_KEY` | position of a city | for the map |
| `GOOGLE_MAPS_KEY` | map in the page. Limit it to your site in the Google console | for the map |
| `MONGODB_URL` | `mongodb://localhost/artificialTest` when empty | no |
| `SMART_CALLS_PER_HOUR` | paid Google calls for each user, 1000 when empty | no |
| `TRUST_PROXY` | number of proxies in front of the server | no |

The Dialogflow agent must exist in your Google project, it is not in this repository. The server and its tests were run with fake services. The real Facebook, Google and Twitter were not tried.

## Tests
They empty the database, so give them one that is used only for this:
```
MONGODB_URL=mongodb://localhost:27017/jarvis_test npm test
```

## How it works
1. The message is translated in English and saved.
2. The chatbot answers. If it finds a city and a type of place, the page asks the position of the city and Google Maps shows the places around it.
3. The conversation is translated in the language of the user.

Each user sees only his conversation.

## Known limits
- The sessions are in memory, a restart logs everybody out.
- AngularJS is not maintained anymore, 1.8.3 is the last version.
- The Twitter login and the login with a password are written but not connected to the server.

## State
Course project of 2017, not in use.

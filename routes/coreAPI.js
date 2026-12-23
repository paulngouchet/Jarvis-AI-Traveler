/**
 * Created by paulngouchet on 6/23/17.
 */

// Google services of the chat: position of a city, translation and chatbot (Dialogflow)
const apiConfig = require('../config/apiCredentials')
const express = require('express')
const router = express.Router()
const { GoogleAuth } = require('google-auth-library')

// The account of the server (GOOGLE_KEY_FILE) signs the calls to the translation and to Dialogflow
const auth = new GoogleAuth({
    keyFilename: apiConfig.keyFilename,
    scopes: ['https://www.googleapis.com/auth/cloud-translation', 'https://www.googleapis.com/auth/dialogflow']
})

// A question of Dialogflow can not be longer than 256 characters, the translation is paid by character
const MAX_MESSAGE = 1000

// Calls one google api and returns the json. The key stays in the header, it is never in an error
async function askGoogle(url, data) {
    const headers = new Headers(await auth.getRequestHeaders(url))
    headers.set('Content-Type', 'application/json')
    headers.set('x-goog-user-project', apiConfig.googleProjectId)
    const answer = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15000)
    })
    if (!answer.ok) throw new Error('google answered ' + answer.status)
    return answer.json()
}

async function translate(text, target) {
    const data = await askGoogle('https://translation.googleapis.com/language/translate/v2', {
        q: text,
        target: target,
        format: 'text' // with html, an apostrophe comes back as &#39;
    })
    return data.data.translations[0].translatedText
}

router.post('/geocoding', async function(req, res, next){
    // Geocoding
    let city = req.body.city
    if (typeof city !== 'string' || city === '' || city.length > MAX_MESSAGE)
        return res.status(400).send({message: 'Enter a city'})

    try {
        const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
        url.searchParams.set('address', city)
        url.searchParams.set('key', apiConfig.geocodingKey || '') // google wants a key for this api
        const answer = await fetch(url, {signal: AbortSignal.timeout(15000)})
        const data = await answer.json()
        // No result when google refuses the call or does not know the city, it was stopping the server
        if (!data.results || !data.results[0]) {
            console.error('Geocoding:', data.status)
            return res.status(404).send({message: 'City not found'})
        }
        res.send(data.results[0].geometry.location)  // prints a Json Object of latitude and longitude
    } catch (err) {
        console.error('Geocoding:', err.name)
        res.status(502).send({message: 'Geocoding not available'})
    }
})

router.post('/translate', async function (req, res, next) {
    let text = req.body.message
    let target = 'en'
    if (typeof text !== 'string' || text === '' || text.length > MAX_MESSAGE)
        return res.status(400).send({message: 'Enter a message of 1000 characters or less'})
    // Translates some text into English
    try {
        const translation = await translate(text, target)
        // As text and not html, the page shows it as it was written
        res.type('text/plain').send(translation)
    } catch (err) {
        console.error('Translation:', err.message)
        res.status(502).send({message: 'Translation not available'})
    }
})

router.post('/translate/again', async function (req, res, next) {
    let text = req.body.message
    let target = req.body.language
    if (typeof text !== 'string' || text === '' || typeof target !== 'string')
        return res.status(400).send({message: 'Enter a message and a language'})
    // Translates some text into the targeted language
    try {
        const translation = await translate(text, target)
        res.type('text/plain').send(translation)
    } catch (err) {
        console.error('Translation:', err.message)
        res.status(502).send({message: 'Translation not available'})
    }
})

router.post('/chatbot', async function (req, res, next) {
    if (typeof req.body.message !== 'string' || req.body.message === '')
        return res.status(400).send({message: 'Enter a message'})
    // One conversation per user, with the same session for all the chatbot mixes them
    const url = 'https://dialogflow.googleapis.com/v2/projects/' + encodeURIComponent(apiConfig.googleProjectId) +
        '/agent/sessions/' + encodeURIComponent(req.user.id) + ':detectIntent'
    try {
        const data = await askGoogle(url, {
            queryInput: {text: {text: req.body.message.slice(0, 256), languageCode: 'en'}}
        })
        // Same shape as the old api.ai, the page reads it
        const result = data.queryResult || {}
        res.send({result: {
            parameters: result.parameters || {},
            fulfillment: {speech: result.fulfillmentText || ''}
        }})
    } catch (err) {
        console.error('Chatbot:', err.message)
        res.status(502).send({message: 'Chatbot not available'})
    }
})

module.exports = router ;

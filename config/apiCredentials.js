// Config file for all the apis used in CoreAPI


// The values come from the environment, see .env.example
const coreApi = {

    googleProjectId: process.env.GOOGLE_PROJECT_ID,
    keyFilename: process.env.GOOGLE_KEY_FILE,
    geocodingKey: process.env.GOOGLE_GEOCODING_KEY

}

// The chatbot and the translation can not work without these two
if (!coreApi.googleProjectId || !coreApi.keyFilename)
    throw new Error('Set GOOGLE_PROJECT_ID and GOOGLE_KEY_FILE before starting, see .env.example')

module.exports  = coreApi

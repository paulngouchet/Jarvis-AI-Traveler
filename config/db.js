// Address of mongodb, used by all the models
const mongoose = require('mongoose')

// Values of a search are only values, an object like {"$ne": null} is not an operator
mongoose.set('sanitizeFilter', true)

const url = process.env.MONGODB_URL || 'mongodb://localhost/artificialTest'
mongoose.connect(url).catch(function (err) {
    // The requests answer 500 until mongodb is back
    console.error('Can not connect to mongodb:', err.message)
})

module.exports = mongoose

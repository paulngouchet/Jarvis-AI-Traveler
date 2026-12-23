const mongoose = require('../config/db')

const Schema = mongoose.Schema
const user = new Schema({
    username:   String,
    password:   String,
    firstName:  String
})

//The mongo collection will be users in the cs591 database...Mongoose adds an 's'
//to the end of the model name automatically
//
const User = mongoose.model('user', user)

module.exports = User
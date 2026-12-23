const express = require('express')
const router = express.Router()

// The login is checked in app.js before this file, so req.user is always there

const mongoose = require('../config/db')

const Schema = mongoose.Schema
const personSchema = new Schema({
    // Owner of the message. A message without an owner is not shown
    user      : { type: String, required: true, index: true },
    name      : String,
    message      : String
})
const dialog = mongoose.model('dialog', personSchema)

// A wrong id gives 404, not a database error
router.param('_id', function (req, res, next, id) {
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({message: 'Not found'})
    next()
})

// POST Save a message in the conversation of the user
router.post('/saving', async function (req, res, next) {
    if (typeof req.body.name !== 'string' || typeof req.body.message !== 'string')
        return res.status(400).json({message: 'Enter a name and a message'})
    try {
        // let is needed: as a global, two requests at the same time received the same message
        let aDialog = await dialog.create({
            user : req.user.id,
            name : req.body.name,
            message : req.body.message
        })
        //send back the new message
        res.send(aDialog)
    } catch (err) {
        next(err)
    }
})

//GET Fetch the conversation of the user
router.get('/db', async function (req, res, next) {
    try {
        res.json(await dialog.find({user: req.user.id}).sort({_id: 1}))
    } catch (err) {
        next(err)
    }
})

//GET Fetch the messages of one name (traveller or chatbot)
router.get('/db/:name', async function (req, res, next) {
    try {
        const results = await dialog.find({user: req.user.id, name: req.params.name}).sort({_id: 1})
        res.json({found: results.length > 0 ? results : false})
    } catch (err) {
        next(err)
    }
})

//PUT Update one message, only when it belongs to the user
router.put('/db/:_id', async function (req, res, next) {
    // Only these two fields, req.body could hold any mongodb operator
    let values = {}
    if (typeof req.body.name === 'string') values.name = req.body.name
    if (typeof req.body.message === 'string') values.message = req.body.message
    try {
        const result = await dialog.findOneAndUpdate({_id: req.params._id, user: req.user.id}, {$set: values})
        if (!result) return res.status(404).json({message: 'Not found'})
        res.json({message: 'success'})
    } catch (err) {
        next(err)
    }
})

//DELETE Delete one message, only when it belongs to the user
router.delete('/db/:_id', async function (req, res, next) {
    try {
        const result = await dialog.findOneAndDelete({_id: req.params._id, user: req.user.id})
        if (!result) return res.status(404).json({message: 'Not found'})
        res.json({message: 'success'})
    } catch (err) {
        next(err)
    }
})

module.exports = router

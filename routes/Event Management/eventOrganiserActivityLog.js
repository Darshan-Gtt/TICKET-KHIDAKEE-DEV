const express = require('express');
const router = express.Router();
const eventOrganiserActivityLog = require('../../Services/Event Management/eventOrganiserActivityLog');

router
    .post('/get', eventOrganiserActivityLog.get)
    .post('/create', eventOrganiserActivityLog.create)
    .put('/update', eventOrganiserActivityLog.update)


module.exports = router;
const express = require('express');
const router = express.Router();
const eventOrganiserMapping = require('../../Services/Event Management/eventOrganiserMapping');

router
    .post('/get', eventOrganiserMapping.get)
    .post('/create', eventOrganiserMapping.create)
    .put('/update', eventOrganiserMapping.update)
    .post('/mapOrganiser', eventOrganiserMapping.mapOrganiser)
    .post('/unmapOrganiser', eventOrganiserMapping.unmapOrganiser)
    .post('/getUnmappedOrganiser', eventOrganiserMapping.getUnmappedOrganiser)
    .post('/getMappedOrganiser', eventOrganiserMapping.getMappedOrganiser)


module.exports = router;
const express = require('express');
const router = express.Router();
const notificationService = require('../Services/notification');

router
    .post('/get', notificationService.get)
    .post('/create', notificationService.validate(), notificationService.create)
    .put('/update', notificationService.validate(), notificationService.update)

module.exports = router;
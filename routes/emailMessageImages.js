const express = require('express');
const router = express.Router();
const emailmessageimagesService = require('../Services/emailMessageImages');

router
.post('/get',emailmessageimagesService.get)
.post('/create',emailmessageimagesService.validate(),emailmessageimagesService.create)
.put('/update',emailmessageimagesService.validate(),emailmessageimagesService.update)


module.exports = router;
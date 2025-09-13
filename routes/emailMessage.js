const express = require('express');
const router = express.Router();
const emailmessageService = require('../Services/emailMessage');

router
.post('/get',emailmessageService.get)
.post('/create',emailmessageService.validate(),emailmessageService.create)
.put('/update',emailmessageService.validate(),emailmessageService.update)


module.exports = router;
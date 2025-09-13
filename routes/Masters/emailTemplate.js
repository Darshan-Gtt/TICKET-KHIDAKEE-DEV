const express = require('express');
const router = express.Router();
const emailTemplateService = require('../../Services/Masters/emailTemplate');
const asyncHandler = require("../../utilities/asyncHandler");


router
.post('/get',asyncHandler(emailTemplateService.get))
.post('/create',emailTemplateService.validate(),asyncHandler(emailTemplateService.create))
.put('/update',emailTemplateService.validate(),asyncHandler(emailTemplateService.update))


module.exports = router;
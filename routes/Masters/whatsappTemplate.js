const express = require('express');
const router = express.Router();
const whatsAppTemplateService = require('../../Services/Masters/whatsappTemplate');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(whatsAppTemplateService.get))
.post('/create',whatsAppTemplateService.validate(),asyncHandler(whatsAppTemplateService.create))
.put('/update',whatsAppTemplateService.validate(),asyncHandler(whatsAppTemplateService.update))


module.exports = router;
const express = require('express');
const router = express.Router();
const eventVenueDateChangesService = require('../../Services/Event Management/eventVenueDateChange');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(eventVenueDateChangesService.get))
.post('/create',eventVenueDateChangesService.validate(),asyncHandler(eventVenueDateChangesService.create))
.put('/update',eventVenueDateChangesService.validate(),asyncHandler(eventVenueDateChangesService.update))


module.exports = router;
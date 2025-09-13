const express = require('express');
const router = express.Router();
const eventMetaInfoService = require('../../Services/Event Management/eventExtraInfo');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(eventMetaInfoService.get))
    .post('/create', asyncHandler(eventMetaInfoService.create))
    .put('/update', asyncHandler(eventMetaInfoService.update))

module.exports = router;
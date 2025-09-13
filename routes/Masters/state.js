const express = require('express');
const router = express.Router();
const stateService = require('../../Services/Masters/state');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(stateService.get))
    .post('/create', stateService.validate(), asyncHandler(stateService.create))
    .put('/update', stateService.validate(), asyncHandler(stateService.update))


module.exports = router;
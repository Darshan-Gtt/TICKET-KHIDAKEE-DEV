const express = require('express');
const router = express.Router();
const extraService = require('../../Services/Masters/extra');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(extraService.get))
    .post('/create', extraService.validate(), asyncHandler(extraService.create))
    .put('/update', extraService.validate(), asyncHandler(extraService.update))

module.exports = router;
const express = require('express');
const router = express.Router();
const districtService = require('../../Services/Masters/district');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(districtService.get))
    .post('/create', districtService.validate(), asyncHandler(districtService.create))
    .put('/update', districtService.validate(), asyncHandler(districtService.update))


module.exports = router;
const express = require('express');
const router = express.Router();
const advertisementService = require('../../Services/Website Management/advertise');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(advertisementService.get))
.post('/create',advertisementService.validate(),asyncHandler(advertisementService.create))
.put('/update',advertisementService.validate(),asyncHandler(advertisementService.update))


module.exports = router;
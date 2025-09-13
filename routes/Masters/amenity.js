const express = require('express');
const router = express.Router();
const amenityMasterService = require('../../Services/Masters/amenity');
const asyncHandler = require("../../utilities/asyncHandler");


router
.post('/get',asyncHandler(amenityMasterService.get))
.post('/create',amenityMasterService.validate(),asyncHandler(amenityMasterService.create))
.put('/update',amenityMasterService.validate(),asyncHandler(amenityMasterService.update))


module.exports = router;
const express = require('express');
const router = express.Router();
const couponEventMappingService = require('../../Services/CouponModule/couponEventMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(couponEventMappingService.get))
    .post('/create', couponEventMappingService.validate(), asyncHandler(couponEventMappingService.create))
    .put('/update', couponEventMappingService.validate(), asyncHandler(couponEventMappingService.update))

module.exports = router;
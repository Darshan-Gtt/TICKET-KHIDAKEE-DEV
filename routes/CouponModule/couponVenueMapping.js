const express = require('express');
const router = express.Router();
const couponVenueMappingService = require('../../Services/CouponModule/couponVenueMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(couponVenueMappingService.get))
.post('/create',couponVenueMappingService.validate(),asyncHandler(couponVenueMappingService.create))
.put('/update',couponVenueMappingService.validate(),asyncHandler(couponVenueMappingService.update))


module.exports = router;
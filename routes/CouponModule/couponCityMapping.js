const express = require('express');
const router = express.Router();
const couponCityMappingService = require('../../Services/CouponModule/couponCityMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(couponCityMappingService.get))
.post('/create',couponCityMappingService.validate(),asyncHandler(couponCityMappingService.create))
.put('/update',couponCityMappingService.validate(),asyncHandler(couponCityMappingService.update))


module.exports = router;
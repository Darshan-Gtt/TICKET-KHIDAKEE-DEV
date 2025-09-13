const express = require('express');
const router = express.Router();
const couponScopeMappingService = require('../../Services/CouponModule/couponScopeMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(couponScopeMappingService.get))
    .post('/create', couponScopeMappingService.validate(), asyncHandler(couponScopeMappingService.create))
    .put('/update', couponScopeMappingService.validate(), asyncHandler(couponScopeMappingService.update))
    .post('/mapScope', asyncHandler(couponScopeMappingService.mapScope))
    .post('/unMapScope', asyncHandler(couponScopeMappingService.unMapScope))
    .post('/getUnmappedCities', asyncHandler(couponScopeMappingService.getUnmappedCities))
    .post('/getUnmappedVenues', asyncHandler(couponScopeMappingService.getUnmappedVenues))
    .post('/getUnmappedEvents', asyncHandler(couponScopeMappingService.getUnmappedEvents))
    .post('/getUnmappedCategories', asyncHandler(couponScopeMappingService.getUnmappedCategories))
	.post('/getManagedEventsTOCoupon', asyncHandler(couponScopeMappingService.getManagedEventsTOCoupon))
	.post('/getUnmappedMembership', asyncHandler(couponScopeMappingService.getUnmappedMembership))
	
module.exports = router;
const express = require('express');
const router = express.Router();
const subscriptionScopeMappingService = require('../../Services/Subscription/subscriptionScopeMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(subscriptionScopeMappingService.get))
    .post('/create', subscriptionScopeMappingService.validate(), asyncHandler(subscriptionScopeMappingService.create))
    .put('/update', subscriptionScopeMappingService.validate(), asyncHandler(subscriptionScopeMappingService.update))
    .post('/mapScope', asyncHandler(subscriptionScopeMappingService.mapScope))
    .post('/unMapScope', asyncHandler(subscriptionScopeMappingService.unMapScope))
    .post('/getUnmappedCities', asyncHandler(subscriptionScopeMappingService.getUnmappedCities))
    .post('/getUnmappedVenues', asyncHandler(subscriptionScopeMappingService.getUnmappedVenues))
    .post('/getUnmappedEvents', asyncHandler(subscriptionScopeMappingService.getUnmappedEvents))
    .post('/getUnmappedCategories', asyncHandler(subscriptionScopeMappingService.getUnmappedCategories))
    .post('/getUnmappedOrganiser', asyncHandler(subscriptionScopeMappingService.getUnmappedOrganiser))



module.exports = router;
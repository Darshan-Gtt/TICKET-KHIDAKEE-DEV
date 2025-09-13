const express = require('express');
const router = express.Router();
const subscriptionPlansService = require('../../Services/Subscription/subscriptionPlans');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(subscriptionPlansService.get))
    .post('/create', subscriptionPlansService.validate(), asyncHandler(subscriptionPlansService.create))
    .put('/update', subscriptionPlansService.validate(), asyncHandler(subscriptionPlansService.update))
	.post('/getReservedCountPlan', asyncHandler(subscriptionPlansService.getReservedCountPlan))

module.exports = router;
const express = require('express');
const router = express.Router();
const scheduledEventSubscriptionPlanService = require('../../Services/Event Management/scheduledEventSubscriptionPlan');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(scheduledEventSubscriptionPlanService.get))
    .post('/create', asyncHandler(scheduledEventSubscriptionPlanService.create))
    .put('/update', asyncHandler(scheduledEventSubscriptionPlanService.update))
    .post('/addPlansToEvent', asyncHandler(scheduledEventSubscriptionPlanService.addPlansToEvent))

module.exports = router;


const express = require('express');
const router = express.Router();
const subscriptionDiscountRulesService = require('../../Services/Subscription/subscriptionDiscountRules');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(subscriptionDiscountRulesService.get))
    .post('/create', subscriptionDiscountRulesService.validate(), asyncHandler(subscriptionDiscountRulesService.create))
    .put('/update', subscriptionDiscountRulesService.validate(), asyncHandler(subscriptionDiscountRulesService.update))


module.exports = router;
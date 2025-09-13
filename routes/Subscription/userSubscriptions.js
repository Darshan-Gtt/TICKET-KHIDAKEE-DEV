const express = require('express');
const router = express.Router();
const userSubscriptionsService = require('../../Services/Subscription/userSubscriptions');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(userSubscriptionsService.get))
    .post('/create', userSubscriptionsService.validate(), asyncHandler(userSubscriptionsService.create))
    .put('/update', userSubscriptionsService.validate(), asyncHandler(userSubscriptionsService.update))
    .post('/subscribePlan', userSubscriptionsService.validate(), asyncHandler(userSubscriptionsService.subscribePlan))
    .post('/getUserSubscriptionsDetails', userSubscriptionsService.validate(), asyncHandler(userSubscriptionsService.getUserSubscriptionsDetails))
    .post('/calculateUserSubscriptionUsage', userSubscriptionsService.validate(), asyncHandler(userSubscriptionsService.calculateUserSubscriptionUsage))
    .post('/checkEarlyAccess', asyncHandler(userSubscriptionsService.checkEarlyAccess))
    .post('/calculateUserSubscriptionUsageWithoutBenefits', asyncHandler(userSubscriptionsService.calculateUserSubscriptionUsageWithoutBenefits))
    .post('/removeBefits', asyncHandler(userSubscriptionsService.removeBefits))
    .post('/getMembershipSummary', asyncHandler(userSubscriptionsService.getMembershipSummary))
    .post('/getusedEventwithPlan', asyncHandler(userSubscriptionsService.getusedEventwithPlan))
    .post('/getPlanTransactionsdata', asyncHandler(userSubscriptionsService.getPlanTransactionsdata))
	.post('/membershipCartMaster', asyncHandler(userSubscriptionsService.membershipCartMaster))
 .post('/membershipPaymentTransactions', asyncHandler(userSubscriptionsService.membershipPaymentTransactions))

module.exports = router;
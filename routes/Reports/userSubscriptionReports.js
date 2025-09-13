const express = require('express');
const router = express.Router();
const userReportsService = require('../../Services/Reports/userSubscriptionReports');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/getUserwiseSummaryReport', asyncHandler(userReportsService.getUserwiseSummaryReport))
    .post('/getMembershipDetailedReport', asyncHandler(userReportsService.getMembershipDetailedReport))
    .post('/getMembershipSummaryReport', asyncHandler(userReportsService.getMembershipSummaryReport));
    
module.exports = router;
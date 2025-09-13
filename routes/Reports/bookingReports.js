const express = require('express');
const router = express.Router();
const bookingReportssService = require('../../Services/Reports/bookingReports');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/getBookingSummeryReport', asyncHandler(bookingReportssService.getBookingSummeryReport))
    .post('/getCartDetailsReport', asyncHandler(bookingReportssService.getCartDetailsReport))
	.post('/getBookingReport', asyncHandler(bookingReportssService.getBookingReport))
    .post('/whatsappMessageHistory', asyncHandler(bookingReportssService.whatsappMessageHistory))
	.post('/emailMessageHistory', asyncHandler(bookingReportssService.emailMessageHistory))
	
module.exports = router;
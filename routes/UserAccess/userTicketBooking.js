const express = require('express');
const router = express.Router();
const userTicketBookingService = require('../../Services/UserAccess/userTicketBooking');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(userTicketBookingService.get))
    .post('/create', asyncHandler(userTicketBookingService.create))
    .put('/update', asyncHandler(userTicketBookingService.update))
   .post('/memberGetBookings', asyncHandler(userTicketBookingService.memberGetBookings))
   .post('/resentTicket', asyncHandler(userTicketBookingService.resentTicket))
   .post('/emailChangedVenue', asyncHandler(userTicketBookingService.emailChangedVenue))
   .post('/getBookingByCode', asyncHandler(userTicketBookingService.getBookingByCode))
   .put('/updateCheckInByBookingCode', asyncHandler(userTicketBookingService.updateCheckInByBookingCode))
   .post('/getPaymentDetails', asyncHandler(userTicketBookingService.getPaymentDetails))
	.post('/getUserPaymentsDetails', asyncHandler(userTicketBookingService.getUserPaymentsDetails))
    .post('/addTORefundRequest', asyncHandler(userTicketBookingService.addTORefundRequest))
	.post('/getDetails', asyncHandler(userTicketBookingService.getDetails))
   .post('/refundBaseAmount', asyncHandler(userTicketBookingService.refundBaseAmount))
   .post('/refundFullAmount', asyncHandler(userTicketBookingService.refundFullAmount))
   .post('/bulkRefundFullAmount', asyncHandler(userTicketBookingService.bulkRefundFullAmount))
   .post('/bulkRefundBaseAmount', asyncHandler(userTicketBookingService.bulkRefundBaseAmount))
	
module.exports = router;
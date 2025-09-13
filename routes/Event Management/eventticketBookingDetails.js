const express = require('express');
const router = express.Router();
const eventticketBookingDetailsService = require('../../Services/Event Management/eventticketBookingDetails');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(eventticketBookingDetailsService.get))
    .post('/create', asyncHandler(eventticketBookingDetailsService.create))
    .put('/update', asyncHandler(eventticketBookingDetailsService.update))
    .post('/addTicketBookingDetails', asyncHandler(eventticketBookingDetailsService.addTicketBookingDetails))
    .post('/getPayable', asyncHandler(eventticketBookingDetailsService.getPayable))
    .post('/addTicketBookingDetailsAdmin', asyncHandler(eventticketBookingDetailsService.addTicketBookingDetailsAdmin))
    .post('/changeChartedSeats', asyncHandler(eventticketBookingDetailsService.changeChartedSeats))
	.post('/reissueTicket', asyncHandler(eventticketBookingDetailsService.reissueTicket))

module.exports = router;
const express = require('express');
const router = express.Router();
const eventTicketBooking = require('../../Services/Event Management/eventTicketBooking');
const asyncHandler = require("../../utilities/asyncHandler");


router
	.post('/get', asyncHandler(eventTicketBooking.get))
	.post('/create', asyncHandler(eventTicketBooking.create))
	.put('/update', asyncHandler(eventTicketBooking.update))
	.post('/publishEvent', asyncHandler(eventTicketBooking.publishEvent))
	.post('/publishBulkEvent', asyncHandler(eventTicketBooking.publishBulkEvent))
	.post('/getScheduledEvents', asyncHandler(eventTicketBooking.getScheduledEvents))
	.post('/getManagedEventsTOSubscription', asyncHandler(eventTicketBooking.getManagedEventsTOSubscription))
	.post('/getAdminSchedules', asyncHandler(eventTicketBooking.getAdminSchedules))
	.post('/getGroupedByVenue', asyncHandler(eventTicketBooking.getGroupedByVenue))
	.post('/getEventWiseReport', asyncHandler(eventTicketBooking.getEventWiseReport))
	.post('/getRevenueReport', asyncHandler(eventTicketBooking.getRevenueReport))
	.post('/getTicketBookings', asyncHandler(eventTicketBooking.getTicketBookings))
	.post('/getCancelledEvents', asyncHandler(eventTicketBooking.getCancelledEvents))
	.post('/BulkPublishEvent', asyncHandler(eventTicketBooking.BulkPublishEvent))
	.post('/updatepublishedEvents', asyncHandler(eventTicketBooking.updatepublishedEvents))
	.post('/BulkUpdate', asyncHandler(eventTicketBooking.BulkUpdate))
	.post('/getSectionWiseReport', asyncHandler(eventTicketBooking.getSectionWiseReport))


module.exports = router;
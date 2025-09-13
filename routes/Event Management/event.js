const express = require('express');
const router = express.Router();
const venueService = require('../../Services/Event Management/event');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueService.get))
    .post('/create', asyncHandler(venueService.create))
    .put('/update', asyncHandler(venueService.update))
    .post('/addEvent', asyncHandler(venueService.addEvent))
    .post('/updateEvent', asyncHandler(venueService.updateEvent))
    .post('/getEventCount', asyncHandler(venueService.getEventCount))
	 //.post('/getEvent', venueService.getEvent2)
	 .post('/getScheduledEvents', asyncHandler(venueService.getScheduledEvents))
	 .post('/copyEvent', asyncHandler(venueService.copyEvent))
	 .post('/getNewEvents', asyncHandler(venueService.getNewEvents))
	.post('/getMappedEventsList', asyncHandler(venueService.getMappedEventsList))
	    .post('/updateEventStatus', venueService.updateEventStatus)
    .post('/getStatusWiseCount', venueService.getStatusWiseCount)

module.exports = router;